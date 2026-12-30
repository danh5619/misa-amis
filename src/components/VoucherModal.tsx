import React, { useEffect, useMemo, useState } from 'react';
import { X, Plus, Trash2, Calculator, Printer, FileText, Sparkles, Lock, Paperclip, BellRing, Lightbulb, AlertTriangle } from 'lucide-react';
import type {
  AttachedDocument,
  DocumentKind,
  InvoiceMeta,
  JournalLine,
  UrgentTaskDefinition,
  Voucher,
  VoucherType,
} from '../types/accounting';
import { useAccounting } from '../context/AccountingContext';
import {
  computeInventorySummary,
  computePartnerDebt,
  computeTrialBalance,
  computeVoucherNetImpact,
} from '../engine/accountingEngine';
import {
  DOCUMENT_KIND_LABELS,
  formatDateVN,
  formatVND,
  generateId,
  getNextVoucherNo,
  parseSafeNonNegativeNumber,
  todayISO,
  VOUCHER_META,
} from '../utils/format';

interface VoucherModalProps {
  initialVoucher?: Voucher | null;
  defaultType?: VoucherType;
  prefillLines?: JournalLine[];
  prefillDescription?: string;
  urgentTask?: UrgentTaskDefinition | null;
  onSavedVoucher?: (v: Voucher) => void;
  onClose: () => void;
}

export const VoucherModal: React.FC<VoucherModalProps> = ({
  initialVoucher,
  defaultType = 'GENERAL',
  prefillLines,
  prefillDescription,
  urgentTask,
  onSavedVoucher,
  onClose,
}) => {
  const { company, accounts, partners, bankAccounts, inventoryItems, vouchers, saveVoucher, notify } =
    useAccounting();
  const [showUrgentHint, setShowUrgentHint] = useState(false);

  const isEditing = Boolean(initialVoucher);
  const isLocked = Boolean(
    initialVoucher && company?.lockedUntil && initialVoucher.postedDate <= company.lockedUntil
  );
  const defaultSeries = `1C${String(company?.fiscalYear ?? 2026).slice(-2)}TMA`;

  const [voucherType, setVoucherType] = useState<VoucherType>(
    initialVoucher?.voucherType ?? defaultType
  );
  const [voucherNo, setVoucherNo] = useState<string>(
    initialVoucher?.voucherNo ??
      getNextVoucherNo(
        defaultType,
        vouchers.map((v) => v.voucherNo)
      )
  );
  const [date, setDate] = useState<string>(
    initialVoucher?.date ?? urgentTask?.workDate ?? todayISO()
  );
  const [postedDate, setPostedDate] = useState<string>(
    initialVoucher?.postedDate ?? urgentTask?.workDate ?? todayISO()
  );
  const [partnerId, setPartnerId] = useState<string>(
    initialVoucher?.partnerId ?? urgentTask?.partnerId ?? ''
  );
  const [bankAccountId, setBankAccountId] = useState<string>(
    initialVoucher?.bankAccountId ?? bankAccounts[0]?.id ?? ''
  );
  const [description, setDescription] = useState<string>(
    initialVoucher?.description ?? prefillDescription ?? (urgentTask ? `[${urgentTask.code}] ${urgentTask.title}` : '')
  );
  const [status, setStatus] = useState<'POSTED' | 'DRAFT'>(initialVoucher?.status ?? 'POSTED');

  const getDefaultPair = (t: VoucherType): { d: string; c: string } => {
    switch (t) {
      case 'CASH_RECEIPT':
        return { d: '1111', c: '131' };
      case 'CASH_PAYMENT':
        return { d: '6427', c: '1111' };
      case 'BANK_RECEIPT':
        return { d: '1121', c: '131' };
      case 'BANK_PAYMENT':
        return { d: '331', c: '1121' };
      case 'PURCHASE':
        return { d: '1561', c: '331' };
      case 'SALE':
        return { d: '131', c: '5111' };
      case 'INVENTORY_IN':
        return { d: '1561', c: '331' };
      case 'INVENTORY_OUT':
        return { d: '632', c: '1561' };
      default:
        return { d: '6428', c: '1111' };
    }
  };

  const [lines, setLines] = useState<JournalLine[]>(() => {
    if (initialVoucher?.lines?.length) return initialVoucher.lines;
    if (prefillLines?.length) return prefillLines;
    const pair = getDefaultPair(defaultType);
    return [
      {
        id: generateId('ln'),
        description: '',
        debitAccount: pair.d,
        creditAccount: pair.c,
        amount: 0,
      },
    ];
  });

  // Invoice metadata (for VAT report integration)
  const [hasInvoice, setHasInvoice] = useState<boolean>(
    Boolean(initialVoucher?.invoice) || voucherType === 'PURCHASE' || voucherType === 'SALE'
  );
  const [invoiceNo, setInvoiceNo] = useState<string>(initialVoucher?.invoice?.invoiceNo ?? '');
  const [invoiceSeries, setInvoiceSeries] = useState<string>(
    initialVoucher?.invoice?.invoiceSeries ?? defaultSeries
  );
  const [invoiceDate, setInvoiceDate] = useState<string>(
    initialVoucher?.invoice?.invoiceDate ??
      initialVoucher?.date ??
      urgentTask?.workDate ??
      todayISO()
  );
  const [invoiceVatRate, setInvoiceVatRate] = useState<number>(
    initialVoucher?.invoice?.vatRate ?? 10
  );
  const [invoiceDirection, setInvoiceDirection] = useState<'IN' | 'OUT'>(
    initialVoucher?.invoice?.direction ?? (voucherType === 'SALE' ? 'OUT' : 'IN')
  );

  // Accompanying documents / invoices / bills / delivery notes (multi-attachment)
  const [attachments, setAttachments] = useState<AttachedDocument[]>(
    initialVoucher?.attachments ?? []
  );

  // Quick Trade Assistant (for Mua hàng / Bán hàng / Nhập-Xuất kho)
  const [quickItemId, setQuickItemId] = useState<string>(inventoryItems[0]?.id ?? '');
  const [quickQty, setQuickQty] = useState<number>(1);
  const [quickUnitPrice, setQuickUnitPrice] = useState<number>(
    voucherType === 'SALE'
      ? inventoryItems[0]?.salePrice ?? 0
      : inventoryItems[0]?.purchasePrice ?? 0
  );
  const [quickVatRate, setQuickVatRate] = useState<number>(inventoryItems[0]?.vatRate ?? 10);
  const [quickPaymentAcc, setQuickPaymentAcc] = useState<string>(
    voucherType === 'SALE' ? '131' : '331'
  );

  const detailAccounts = useMemo(
    () =>
      accounts.filter(
        (a) => !accounts.some((o) => o.code !== a.code && o.code.startsWith(a.code))
      ),
    [accounts]
  );

  const inventorySummary = useMemo(
    () =>
      computeInventorySummary(
        inventoryItems,
        vouchers.filter((v) => v.id !== initialVoucher?.id),
        company?.costingMethod ?? 'BQGQ'
      ),
    [inventoryItems, vouchers, initialVoucher?.id, company?.costingMethod]
  );

  // Real-time workflow & sequence guardrails (negative stock, negative cash, out-of-order payments)
  const workflowWarnings = useMemo(() => {
    const warns: { level: 'ERROR' | 'WARNING'; text: string }[] = [];
    const otherVouchers = vouchers.filter((v) => v.id !== initialVoucher?.id);
    const validLines = lines.filter((l) => Number.isFinite(l.amount) && l.amount > 0);
    if (validLines.length === 0) return warns;

    // 1. Check negative stock (xuất bán khi chưa nhập kho / vượt tồn kho)
    const outQtyByItem = new Map<string, number>();
    for (const l of validLines) {
      if (!l.inventoryItemId || !l.quantity || l.quantity <= 0) continue;
      const isOut =
        l.inventoryDirection === 'OUT' ||
        (!l.inventoryDirection &&
          (voucherType === 'SALE' ||
            voucherType === 'INVENTORY_OUT' ||
            l.creditAccount.startsWith('15')));
      if (isOut) {
        outQtyByItem.set(l.inventoryItemId, (outQtyByItem.get(l.inventoryItemId) ?? 0) + l.quantity);
      }
    }
    for (const [itemId, qty] of outQtyByItem.entries()) {
      const row = inventorySummary.find((r) => r.item.id === itemId);
      if (row && qty > row.closingQty) {
        warns.push({
          level: 'ERROR',
          text: `Cảnh báo ÂM KHO: Hàng "${row.item.code} - ${row.item.name}" hiện chỉ còn tồn ${row.closingQty} ${row.item.unit}, nhưng bạn đang xuất ${qty}. Theo quy trình đúng, cần lập Phiếu nhập kho trước khi xuất bán để tránh âm kho và sai giá vốn!`,
        });
      }
    }

    // 2. Check negative cash fund (chi vượt tồn quỹ tiền mặt 1111)
    const cashOut = validLines
      .filter((l) => l.creditAccount.startsWith('111'))
      .reduce((s, l) => s + l.amount, 0);
    const cashIn = validLines
      .filter((l) => l.debitAccount.startsWith('111'))
      .reduce((s, l) => s + l.amount, 0);
    if (cashOut > cashIn) {
      const tbOther = computeTrialBalance(accounts, otherVouchers);
      const r111 = tbOther.rows.find((r) => r.code === '111');
      const availCash = (r111?.closingDebit ?? 0) - (r111?.closingCredit ?? 0);
      if (availCash + cashIn - cashOut < 0) {
        warns.push({
          level: 'ERROR',
          text: `Cảnh báo ÂM QUỸ TIỀN MẶT (TK 111): Tồn quỹ hiện tại ${formatVND(availCash)} đ, sau chứng từ này sẽ âm ${formatVND(Math.abs(availCash + cashIn - cashOut))} đ. Cần Rút tiền gửi NH hoặc Thu tiền trước khi chi!`,
        });
      }
    }

    // 3. Check out-of-order supplier payment before purchase invoice (chi tiền NCC khi chưa có công nợ 331)
    if (partnerId) {
      const pay331 = validLines
        .filter((l) => l.debitAccount.startsWith('331'))
        .reduce((s, l) => s + l.amount, 0);
      if (pay331 > 0 && (voucherType === 'CASH_PAYMENT' || voucherType === 'BANK_PAYMENT')) {
        const debt331 = computePartnerDebt(partners, otherVouchers, '331').find(
          (d) => d.partnerId === partnerId
        );
        const currentPayable = Math.max(0, debt331?.closingBalance ?? 0);
        if (pay331 > currentPayable) {
          warns.push({
            level: 'WARNING',
            text: `Lưu ý quy trình Mua hàng: NCC này hiện có dư Có TK 331 là ${formatVND(currentPayable)} đ (nhỏ hơn số chi ${formatVND(pay331)} đ). Hãy kiểm tra xem đã nhập Hóa đơn mua hàng trước chưa — nếu là đặt cọc/ứng trước cho NCC (331 dư Nợ) thì có thể tiếp tục ghi sổ.`,
          });
        }
      }

      const collect131 = validLines
        .filter((l) => l.creditAccount.startsWith('131'))
        .reduce((s, l) => s + l.amount, 0);
      if (collect131 > 0 && (voucherType === 'CASH_RECEIPT' || voucherType === 'BANK_RECEIPT')) {
        const debt131 = computePartnerDebt(partners, otherVouchers, '131').find(
          (d) => d.partnerId === partnerId
        );
        const currentReceivable = Math.max(0, debt131?.closingBalance ?? 0);
        if (collect131 > currentReceivable) {
          warns.push({
            level: 'WARNING',
            text: `Lưu ý quy trình Bán hàng: Khách hàng này hiện có dư Nợ TK 131 là ${formatVND(currentReceivable)} đ (nhỏ hơn số thu ${formatVND(collect131)} đ). Nếu khách ứng trước theo hợp đồng (131 dư Có) thì tiếp tục, ngược lại hãy lập Hóa đơn bán hàng trước.`,
          });
        }
      }
    }

    return warns;
  }, [lines, voucherType, partnerId, accounts, partners, vouchers, initialVoucher?.id, inventorySummary]);

  // Keyboard shortcuts: Esc to close, Ctrl+S to save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!isLocked) void handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleTypeChange = (next: VoucherType) => {
    setVoucherType(next);
    if (!isEditing) {
      setVoucherNo(
        getNextVoucherNo(
          next,
          vouchers.map((v) => v.voucherNo)
        )
      );
    }
    if (next === 'PURCHASE' || next === 'SALE') {
      setHasInvoice(true);
      setInvoiceDirection(next === 'SALE' ? 'OUT' : 'IN');
      setQuickPaymentAcc(next === 'SALE' ? '131' : '331');
      const item = inventoryItems.find((i) => i.id === quickItemId) ?? inventoryItems[0];
      if (item) {
        setQuickUnitPrice(next === 'SALE' ? item.salePrice : item.purchasePrice);
      }
    } else if (!initialVoucher?.invoice) {
      setHasInvoice(false);
    }
  };

  const handleQuickItemChange = (itemId: string) => {
    setQuickItemId(itemId);
    const item = inventoryItems.find((i) => i.id === itemId);
    if (item) {
      setQuickUnitPrice(voucherType === 'SALE' ? item.salePrice : item.purchasePrice);
      setQuickVatRate(item.vatRate);
    }
  };

  const handleGenerateTradeLines = () => {
    const item = inventoryItems.find((i) => i.id === quickItemId);
    if (!item || quickQty <= 0 || quickUnitPrice <= 0) {
      notify('Vui lòng chọn hàng hóa, số lượng > 0 và đơn giá > 0.', 'error');
      return;
    }

    const invRow = inventorySummary.find((r) => r.item.id === item.id);
    const liveUnitCost =
      invRow?.nextOutUnitCost ?? item.purchasePrice ?? Math.round(quickUnitPrice * 0.72);

    if (
      (voucherType === 'SALE' || voucherType === 'INVENTORY_OUT') &&
      item.category !== 'SERVICE' &&
      invRow &&
      quickQty > invRow.closingQty
    ) {
      notify(
        `Lưu ý: Tồn kho hiện tại của ${item.code} là ${invRow.closingQty} ${item.unit} (nhỏ hơn SL xuất ${quickQty}).`,
        'info'
      );
    }

    const goodsAmount = Math.round(quickQty * quickUnitPrice);
    const vatAmount = Math.round((goodsAmount * quickVatRate) / 100);
    const generated: JournalLine[] = [];

    if (voucherType === 'PURCHASE' || voucherType === 'INVENTORY_IN') {
      generated.push({
        id: generateId('ln'),
        description: `Nhập kho ${quickQty} ${item.unit} ${item.name}`,
        debitAccount: item.accountCode || '1561',
        creditAccount: quickPaymentAcc,
        amount: goodsAmount,
        partnerId: partnerId || undefined,
        inventoryItemId: item.id,
        quantity: quickQty,
        unitPrice: quickUnitPrice,
        warehouseCode: item.warehouseCode,
        inventoryDirection: 'IN',
      });
      if (vatAmount > 0) {
        generated.push({
          id: generateId('ln'),
          description: `Thuế GTGT đầu vào ${quickVatRate}% - ${item.name}`,
          debitAccount: '1331',
          creditAccount: quickPaymentAcc,
          amount: vatAmount,
          partnerId: partnerId || undefined,
        });
      }
      if (!description) setDescription(`Mua ${quickQty} ${item.unit} ${item.name}`);
      setInvoiceVatRate(quickVatRate);
      setInvoiceDirection('IN');
    } else if (voucherType === 'SALE') {
      generated.push({
        id: generateId('ln'),
        description: `Doanh thu bán ${quickQty} ${item.unit} ${item.name}`,
        debitAccount: quickPaymentAcc,
        creditAccount: item.revenueAccount || '5111',
        amount: goodsAmount,
        partnerId: partnerId || undefined,
      });
      if (vatAmount > 0) {
        generated.push({
          id: generateId('ln'),
          description: `Thuế GTGT đầu ra ${quickVatRate}% - ${item.name}`,
          debitAccount: quickPaymentAcc,
          creditAccount: '33311',
          amount: vatAmount,
          partnerId: partnerId || undefined,
        });
      }
      if (item.category !== 'SERVICE') {
        generated.push({
          id: generateId('ln'),
          description: `Giá vốn xuất kho ${quickQty} ${item.unit} ${item.name} (${company?.costingMethod ?? 'BQGQ'}: ${formatVND(liveUnitCost)}/đv)`,
          debitAccount: item.cogsAccount || '632',
          creditAccount: item.accountCode || '1561',
          amount: Math.round(quickQty * liveUnitCost),
          inventoryItemId: item.id,
          quantity: quickQty,
          unitPrice: liveUnitCost,
          warehouseCode: item.warehouseCode,
          inventoryDirection: 'OUT',
        });
      }
      if (!description) setDescription(`Bán ${quickQty} ${item.unit} ${item.name}`);
      setInvoiceVatRate(quickVatRate);
      setInvoiceDirection('OUT');
    } else if (voucherType === 'INVENTORY_OUT') {
      generated.push({
        id: generateId('ln'),
        description: `Xuất kho ${quickQty} ${item.unit} ${item.name} (${company?.costingMethod ?? 'BQGQ'})`,
        debitAccount: '632',
        creditAccount: item.accountCode || '1561',
        amount: Math.round(quickQty * liveUnitCost),
        inventoryItemId: item.id,
        quantity: quickQty,
        unitPrice: liveUnitCost,
        warehouseCode: item.warehouseCode,
        inventoryDirection: 'OUT',
      });
      if (!description) setDescription(`Xuất kho ${quickQty} ${item.unit} ${item.name}`);
    }

    setLines((prev) => {
      const nonEmpty = prev.filter((l) => l.amount > 0);
      return [...nonEmpty, ...generated];
    });
    notify('Đã tự động sinh các dòng định khoản theo Thông tư 99!');
  };

  const updateLine = (id: string, patch: Partial<JournalLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const addLine = () => {
    const pair = getDefaultPair(voucherType);
    setLines((prev) => [
      ...prev,
      {
        id: generateId('ln'),
        description: '',
        debitAccount: pair.d,
        creditAccount: pair.c,
        amount: 0,
      },
    ]);
  };

  const removeLine = (id: string) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const totalAmount = lines.reduce((s, l) => s + (Number.isFinite(l.amount) ? l.amount : 0), 0);
  const netImpacts = useMemo(() => computeVoucherNetImpact(lines), [lines]);
  const totalNetAfterOffset = netImpacts.reduce((s, i) => s + i.netDebit, 0);
  const cancelledAccounts = netImpacts.filter((i) => i.isCancelledOut);

  const addAttachment = () => {
    const partner = partners.find((p) => p.id === partnerId);
    setAttachments((prev) => [
      ...prev,
      {
        id: generateId('att'),
        kind: 'VAT_INVOICE',
        docSeries: defaultSeries,
        docNo: '',
        docDate: date,
        vendorName: partner?.name ?? '',
        vendorTaxCode: partner?.taxCode ?? '',
        direction: voucherType === 'SALE' ? 'OUT' : 'IN',
        netAmount: 0,
        vatRate: 8,
        vatAmount: 0,
        totalAmount: 0,
        note: '',
      },
    ]);
  };

  const updateAttachment = (id: string, patch: Partial<AttachedDocument>) => {
    setAttachments((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const next = { ...a, ...patch };
        const vat =
          next.kind === 'VAT_INVOICE' ? Math.round((next.netAmount * next.vatRate) / 100) : 0;
        return { ...next, vatAmount: vat, totalAmount: Math.round(next.netAmount) + vat };
      })
    );
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const generateLinesFromAttachments = () => {
    const valid = attachments.filter((a) => a.netAmount > 0);
    if (valid.length === 0) {
      notify('Vui lòng nhập ít nhất 1 hóa đơn/bill đính kèm có tiền > 0.', 'error');
      return;
    }
    const pair = getDefaultPair(voucherType);
    const generated: JournalLine[] = [];
    for (const a of valid) {
      generated.push({
        id: generateId('ln'),
        description: `${a.note || DOCUMENT_KIND_LABELS[a.kind]} số ${a.docNo || '?'} (${a.vendorName || 'NCC'})`,
        debitAccount: a.expenseAccount || pair.d,
        creditAccount: pair.c,
        amount: Math.round(a.netAmount),
        partnerId: partnerId || undefined,
      });
      if (a.vatAmount > 0) {
        generated.push({
          id: generateId('ln'),
          description: `Thuế GTGT ${a.vatRate}% (HĐ ${a.docNo || '?'})`,
          debitAccount: a.direction === 'IN' ? '1331' : pair.d,
          creditAccount: a.direction === 'IN' ? pair.c : '33311',
          amount: a.vatAmount,
          partnerId: partnerId || undefined,
        });
      }
    }
    setLines((prev) => [...prev.filter((l) => l.amount > 0), ...generated]);
    notify(`Đã sinh ${generated.length} dòng định khoản từ chứng từ/hóa đơn đính kèm.`);
  };

  const handlePrintSingleVoucher = () => {
    document.body.classList.add('printing-voucher');
    const cleanup = () => {
      document.body.classList.remove('printing-voucher');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1500);
  };

  const handleSave = async () => {
    if (isLocked) {
      notify(`Chứng từ thuộc kỳ đã khóa sổ đến ${company?.lockedUntil}.`, 'error');
      return;
    }

    const validLines = lines.filter((l) => Number.isFinite(l.amount) && l.amount > 0);
    if (!voucherNo.trim()) {
      notify('Vui lòng nhập Số chứng từ.', 'error');
      return;
    }
    if (validLines.length === 0) {
      notify('Chứng từ phải có ít nhất 1 dòng hạch toán với số tiền > 0.', 'error');
      return;
    }
    for (const l of validLines) {
      if (!l.debitAccount || !l.creditAccount) {
        notify('Vui lòng chọn đầy đủ TK Nợ và TK Có cho mọi dòng hạch toán.', 'error');
        return;
      }
    }

    if (hasInvoice && !invoiceNo.trim()) {
      notify('Bạn đã tích "Kèm Hóa đơn GTGT" nhưng chưa nhập Số hóa đơn (hoặc bỏ tích nếu không có HĐ).', 'error');
      return;
    }

    const blockingWarnings = workflowWarnings.filter((w) => w.level === 'ERROR');
    if (status === 'POSTED' && blockingWarnings.length > 0) {
      const ok = window.confirm(
        `Phát hiện cảnh báo quy trình kế toán:\n- ${blockingWarnings.map((w) => w.text).join('\n- ')}\n\nBạn có chắc chắn vẫn muốn ghi sổ chứng từ này? (Nên chọn Hủy để kiểm tra lại thứ tự nghiệp vụ)`
      );
      if (!ok) return;
    }

    const partner = partners.find((p) => p.id === partnerId);

    // Derive invoice goods & VAT amounts accurately (excluding 133/3331/632, subtracting 521)
    let invoice: InvoiceMeta | undefined;
    if (hasInvoice && invoiceNo.trim()) {
      const vatLines = validLines.filter(
        (l) =>
          l.debitAccount.startsWith('133') ||
          l.creditAccount.startsWith('3331') ||
          l.debitAccount.startsWith('3331')
      );
      const vatAmt = vatLines.reduce(
        (s, l) => s + (l.debitAccount.startsWith('3331') ? -l.amount : l.amount),
        0
      );
      const goodsAmt = validLines.reduce((s, l) => {
        if (
          l.debitAccount.startsWith('133') ||
          l.creditAccount.startsWith('3331') ||
          l.debitAccount.startsWith('3331') ||
          l.debitAccount.startsWith('632')
        ) {
          return s;
        }
        if (l.debitAccount.startsWith('521')) return s - l.amount;
        return s + l.amount;
      }, 0);

      invoice = {
        invoiceNo: invoiceNo.trim(),
        invoiceSeries: invoiceSeries.trim() || defaultSeries,
        invoiceDate: invoiceDate || date,
        taxCode: partner?.taxCode ?? '',
        partnerName: partner?.name ?? description,
        vatRate: invoiceVatRate,
        goodsAmount: Math.max(0, Math.round(goodsAmt)),
        vatAmount: Math.max(0, Math.round(vatAmt)),
        direction: invoiceDirection,
      };
    }

    const voucher: Voucher = {
      id: initialVoucher?.id ?? generateId('v'),
      voucherNo: voucherNo.trim(),
      voucherType,
      date,
      postedDate,
      description: description.trim() || validLines[0].description || VOUCHER_META[voucherType].label,
      partnerId: partnerId || undefined,
      partnerName: partner?.name,
      bankAccountId:
        voucherType === 'BANK_RECEIPT' || voucherType === 'BANK_PAYMENT'
          ? bankAccountId || undefined
          : undefined,
      status,
      // Synchronize header partnerId cleanly so editing/clearing partner never desyncs partner debt
      lines: validLines.map((l) => ({
        ...l,
        partnerId: partnerId || undefined,
        amount: Math.round(l.amount),
      })),
      invoice,
      attachments: attachments.filter((a) => a.docNo.trim() || a.netAmount > 0),
      advanceSettlement: initialVoucher?.advanceSettlement,
      createdAt: initialVoucher?.createdAt ?? new Date().toISOString(),
    };

    const ok = await saveVoucher(voucher);
    if (ok) {
      onSavedVoucher?.(voucher);
      onClose();
    }
  };

  const isTradeType =
    voucherType === 'PURCHASE' ||
    voucherType === 'SALE' ||
    voucherType === 'INVENTORY_IN' ||
    voucherType === 'INVENTORY_OUT';

  const currentPartner = partners.find((p) => p.id === partnerId);

  return (
    <>
      {/* Dedicated Vietnamese Printable Voucher Slip */}
      <div className="print-only-voucher p-6 text-black">
        <div className="flex justify-between text-[11px]">
          <div>
            <div className="font-bold uppercase">{company?.name}</div>
            <div>{company?.address}</div>
            <div>MST: {company?.taxCode}</div>
          </div>
          <div className="text-right">
            <div className="font-bold">Chứng từ kế toán</div>
            <div className="italic">(Theo Thông tư 99/2025/TT-BTC)</div>
            <div>Số: <strong>{voucherNo}</strong></div>
          </div>
        </div>
        <div className="my-4 text-center">
          <h2 className="text-[16px] font-bold uppercase">{VOUCHER_META[voucherType].label}</h2>
          <div className="text-[11.5px]">Ngày {formatDateVN(date)} (Ngày HT: {formatDateVN(postedDate)})</div>
        </div>
        <div className="mb-3 space-y-1 text-[12px]">
          <div><strong>Đối tượng:</strong> {currentPartner?.name || '—'} {currentPartner?.taxCode ? `(MST: ${currentPartner.taxCode})` : ''}</div>
          <div><strong>Diễn giải:</strong> {description}</div>
        </div>
        <table className="w-full border-collapse border border-gray-400 text-[11.5px]">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-400 px-2 py-1.5 text-center">STT</th>
              <th className="border border-gray-400 px-2 py-1.5 text-left">Nội dung hạch toán</th>
              <th className="border border-gray-400 px-2 py-1.5 text-center">TK Nợ</th>
              <th className="border border-gray-400 px-2 py-1.5 text-center">TK Có</th>
              <th className="border border-gray-400 px-2 py-1.5 text-right">Số tiền (VNĐ)</th>
            </tr>
          </thead>
          <tbody>
            {lines.filter((l) => l.amount > 0).map((l, idx) => (
              <tr key={l.id}>
                <td className="border border-gray-400 px-2 py-1 text-center">{idx + 1}</td>
                <td className="border border-gray-400 px-2 py-1">{l.description || description}</td>
                <td className="border border-gray-400 px-2 py-1 text-center font-mono">{l.debitAccount}</td>
                <td className="border border-gray-400 px-2 py-1 text-center font-mono">{l.creditAccount}</td>
                <td className="border border-gray-400 px-2 py-1 text-right num">{formatVND(l.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td colSpan={4} className="border border-gray-400 px-2 py-1.5 text-right">Tổng cộng:</td>
              <td className="border border-gray-400 px-2 py-1.5 text-right num">{formatVND(totalAmount)}</td>
            </tr>
          </tfoot>
        </table>
        <div className="print-signatures mt-8 grid grid-cols-3 gap-4 text-center text-[11.5px]">
          <div>
            <div className="font-bold">Người lập biểu</div>
            <div className="italic text-gray-600">(Ký, họ tên)</div>
            <div className="mt-12 font-semibold">{company?.preparer || '................'}</div>
          </div>
          <div>
            <div className="font-bold">Kế toán trưởng</div>
            <div className="italic text-gray-600">(Ký, họ tên)</div>
            <div className="mt-12 font-semibold">{company?.chiefAccountant || '................'}</div>
          </div>
          <div>
            <div className="font-bold">Giám đốc</div>
            <div className="italic text-gray-600">(Ký, họ tên, đóng dấu)</div>
            <div className="mt-12 font-semibold">{company?.director || '................'}</div>
          </div>
        </div>
      </div>

      {/* Modal Overlay */}
      <div className="voucher-modal-chrome fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[1px]">
        <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-200 bg-[#f8f9fb] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-[#2ca01c]" />
              <div>
                <h2 className="text-[15px] font-bold text-gray-900">
                  {isEditing ? `Chi tiết chứng từ ${voucherNo}` : 'Lập chứng từ kế toán mới'}
                </h2>
                <p className="text-[11.5px] text-gray-500">
                  Hạch toán ghi sổ kép chuẩn Thông tư 99/2025/TT-BTC • Phím tắt: Ctrl+S (Lưu), Esc (Đóng)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrintSingleVoucher}
                className="flex items-center gap-1 rounded border border-gray-300 bg-white px-2.5 py-1.5 text-[12px] font-medium text-gray-700 hover:bg-gray-50"
              >
                <Printer className="h-3.5 w-3.5" /> In phiếu
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {isLocked && (
            <div className="flex items-center gap-2 border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-[12.5px] font-semibold text-rose-800">
              <Lock className="h-4 w-4 shrink-0" />
              Chứng từ thuộc kỳ đã khóa sổ đến hết ngày {company?.lockedUntil}. Mở khóa tại phân hệ Tổng hợp nếu cần chỉnh sửa.
            </div>
          )}

          {urgentTask && (
            <div className="border-b border-amber-200 bg-amber-50/90 px-5 py-3 text-[12.5px] text-amber-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-amber-900">
                  <BellRing className="h-4 w-4 text-amber-600" />
                  Ngày {urgentTask.dayNumber} • Việc #{urgentTask.stepOrder} ({urgentTask.virtualTime}) •{' '}
                  {urgentTask.code} — {urgentTask.sender} ({urgentTask.senderRole}):
                </div>
                <button
                  type="button"
                  onClick={() => setShowUrgentHint((s) => !s)}
                  className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {showUrgentHint ? 'Ẩn gợi ý' : 'Xem gợi ý định khoản'}
                </button>
              </div>
              <p className="mt-1 text-[12.5px] text-gray-800">“{urgentTask.message}”</p>
              {showUrgentHint && (
                <div className="mt-1.5 rounded bg-white/90 px-2.5 py-1.5 text-[12px] text-amber-900">
                  <strong>💡 Gợi ý:</strong> {urgentTask.hint}
                </div>
              )}
            </div>
          )}

          {/* Body */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {/* Row 1: General Info */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-gray-700">Loại chứng từ</label>
                <select
                  disabled={isLocked}
                  value={voucherType}
                  onChange={(e) => handleTypeChange(e.target.value as VoucherType)}
                  className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[13px] disabled:bg-gray-100"
                >
                  {Object.entries(VOUCHER_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label} ({v.prefix})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-gray-700">Số chứng từ *</label>
                <input
                  disabled={isLocked}
                  value={voucherNo}
                  onChange={(e) => setVoucherNo(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 font-mono text-[13px] font-semibold disabled:bg-gray-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-gray-700">Ngày chứng từ</label>
                <input
                  disabled={isLocked}
                  type="date"
                  value={date}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    if (!isEditing && postedDate === date) setPostedDate(nextDate);
                    if (!isEditing && invoiceDate === date) setInvoiceDate(nextDate);
                    setDate(nextDate);
                  }}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[13px] disabled:bg-gray-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-gray-700">Ngày hạch toán</label>
                <input
                  disabled={isLocked}
                  type="date"
                  value={postedDate}
                  onChange={(e) => setPostedDate(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[13px] disabled:bg-gray-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-gray-700">
                  Đối tượng (KH / NCC / Nhân viên)
                </label>
                <select
                  disabled={isLocked}
                  value={partnerId}
                  onChange={(e) => setPartnerId(e.target.value)}
                  className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[13px] disabled:bg-gray-100"
                >
                  <option value="">-- Không chọn đối tượng --</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.code}] {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {(voucherType === 'BANK_RECEIPT' || voucherType === 'BANK_PAYMENT') && (
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-gray-700">
                    Tài khoản ngân hàng (TK 112)
                  </label>
                  <select
                    disabled={isLocked}
                    value={bankAccountId}
                    onChange={(e) => setBankAccountId(e.target.value)}
                    className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[13px] disabled:bg-gray-100"
                  >
                    {bankAccounts.length === 0 && (
                      <option value="">(Chưa khai báo TK ngân hàng trong Danh mục)</option>
                    )}
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.accountNumber} — {b.bankName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div
                className={
                  voucherType === 'BANK_RECEIPT' || voucherType === 'BANK_PAYMENT'
                    ? ''
                    : 'lg:col-span-2'
                }
              >
                <label className="mb-1 block text-[12px] font-semibold text-gray-700">Diễn giải chung</label>
                <input
                  disabled={isLocked}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="VD: Thu tiền bán hàng, Chi thanh toán điện nước..."
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[13px] disabled:bg-gray-100"
                />
              </div>
            </div>

            {/* Quick Trade Generator */}
            {!isLocked && isTradeType && inventoryItems.length > 0 && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-bold text-emerald-800">
                  <Sparkles className="h-4 w-4 text-[#2ca01c]" />
                  Trợ lý sinh bút toán tự động ({VOUCHER_META[voucherType].label} — tự tính giá vốn{' '}
                  {company?.costingMethod === 'FIFO' ? 'FIFO' : 'Bình quân GQ'} & tách VAT)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
                  <div className="sm:col-span-2">
                    <label className="mb-0.5 block text-[11px] font-medium text-gray-600">
                      Hàng hóa / Dịch vụ
                    </label>
                    <select
                      value={quickItemId}
                      onChange={(e) => handleQuickItemChange(e.target.value)}
                      className="w-full rounded border border-emerald-300 bg-white px-2 py-1.5 text-[12.5px]"
                    >
                      {inventoryItems.map((it) => {
                        const s = inventorySummary.find((r) => r.item.id === it.id);
                        return (
                          <option key={it.id} value={it.id}>
                            [{it.code}] {it.name}
                            {s ? ` (Tồn: ${s.closingQty})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Số lượng</label>
                    <input
                      type="number"
                      min={1}
                      value={quickQty}
                      onChange={(e) => setQuickQty(parseSafeNonNegativeNumber(e.target.value, 1))}
                      className="w-full rounded border border-emerald-300 bg-white px-2 py-1.5 text-right text-[12.5px] num"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-gray-600">
                      Đơn giá (chưa VAT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={100000}
                      value={quickUnitPrice}
                      onChange={(e) => setQuickUnitPrice(parseSafeNonNegativeNumber(e.target.value, 0))}
                      className="w-full rounded border border-emerald-300 bg-white px-2 py-1.5 text-right text-[12.5px] num"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-gray-600">
                      VAT % / Thanh toán
                    </label>
                    <div className="flex gap-1">
                      <select
                        value={quickVatRate}
                        onChange={(e) => setQuickVatRate(Number(e.target.value))}
                        className="w-1/2 rounded border border-emerald-300 bg-white px-1.5 py-1.5 text-[12px]"
                      >
                        <option value={0}>0%</option>
                        <option value={5}>5%</option>
                        <option value={8}>8%</option>
                        <option value={10}>10%</option>
                      </select>
                      <select
                        value={quickPaymentAcc}
                        onChange={(e) => setQuickPaymentAcc(e.target.value)}
                        className="w-1/2 rounded border border-emerald-300 bg-white px-1 py-1.5 text-[12px]"
                      >
                        {voucherType === 'SALE' ? (
                          <>
                            <option value="131">Chưa thu (131)</option>
                            <option value="1121">CK (1121)</option>
                            <option value="1111">TM (1111)</option>
                          </>
                        ) : (
                          <>
                            <option value="331">Chưa trả (331)</option>
                            <option value="1121">CK (1121)</option>
                            <option value="1111">TM (1111)</option>
                          </>
                        )}
                      </select>
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleGenerateTradeLines}
                      className="flex w-full items-center justify-center gap-1 rounded bg-[#2ca01c] px-2.5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#248a16]"
                    >
                      <Calculator className="h-3.5 w-3.5" /> Sinh định khoản
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Live Workflow & Sequence Guardrail Banner */}
            {workflowWarnings.length > 0 && (
              <div className="space-y-1.5">
                {workflowWarnings.map((w, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[12px] ${
                      w.level === 'ERROR'
                        ? 'border-rose-300 bg-rose-50 text-rose-900'
                        : 'border-amber-300 bg-amber-50 text-amber-950'
                    }`}
                  >
                    <AlertTriangle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        w.level === 'ERROR' ? 'text-rose-600' : 'text-amber-600'
                      }`}
                    />
                    <span>{w.text}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Accounting Lines Grid */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[13px] font-bold text-gray-800">Chi tiết hạch toán Nợ / Có</h3>
                {!isLocked && (
                  <button
                    type="button"
                    onClick={addLine}
                    className="flex items-center gap-1 rounded border border-[#2ca01c] px-2.5 py-1 text-[12px] font-semibold text-[#2ca01c] hover:bg-emerald-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm dòng
                  </button>
                )}
              </div>
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead className="bg-gray-100 text-[11.5px] font-semibold uppercase text-gray-600">
                    <tr>
                      <th className="w-8 px-2 py-2 text-center">#</th>
                      <th className="px-2.5 py-2">Diễn giải chi tiết</th>
                      <th className="w-48 px-2.5 py-2">TK Nợ</th>
                      <th className="w-48 px-2.5 py-2">TK Có</th>
                      <th className="w-40 px-2.5 py-2 text-right">Số tiền (VNĐ)</th>
                      <th className="w-10 px-2 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {lines.map((line, idx) => (
                      <tr key={line.id} className="hover:bg-gray-50">
                        <td className="px-2 py-1.5 text-center text-gray-400">{idx + 1}</td>
                        <td className="px-2 py-1.5">
                          <input
                            disabled={isLocked}
                            value={line.description}
                            onChange={(e) => updateLine(line.id, { description: e.target.value })}
                            placeholder="Nội dung định khoản..."
                            className="w-full rounded border border-gray-200 px-2 py-1 text-[12.5px] disabled:bg-gray-100"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            disabled={isLocked}
                            value={line.debitAccount}
                            onChange={(e) => updateLine(line.id, { debitAccount: e.target.value })}
                            className="w-full rounded border border-gray-200 bg-white px-2 py-1 font-mono text-[12px] disabled:bg-gray-100"
                          >
                            {detailAccounts.map((a) => (
                              <option key={a.code} value={a.code}>
                                {a.code} - {a.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            disabled={isLocked}
                            value={line.creditAccount}
                            onChange={(e) => updateLine(line.id, { creditAccount: e.target.value })}
                            className="w-full rounded border border-gray-200 bg-white px-2 py-1 font-mono text-[12px] disabled:bg-gray-100"
                          >
                            {detailAccounts.map((a) => (
                              <option key={a.code} value={a.code}>
                                {a.code} - {a.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            disabled={isLocked}
                            type="number"
                            min={0}
                            value={line.amount || ''}
                            onChange={(e) =>
                              updateLine(line.id, {
                                amount: parseSafeNonNegativeNumber(e.target.value, 0),
                              })
                            }
                            className="w-full rounded border border-gray-200 px-2 py-1 text-right font-semibold text-gray-900 num disabled:bg-gray-100"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => removeLine(line.id)}
                              disabled={lines.length <= 1}
                              className="rounded p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50 font-bold text-gray-900">
                    <tr>
                      <td colSpan={4} className="px-3 py-2 text-right">
                        Tổng phát sinh dòng {totalNetAfterOffset !== totalAmount ? `(Ròng sau triệt tiêu: ${formatVND(totalNetAfterOffset)} ₫)` : ''}:
                      </td>
                      <td className="px-2.5 py-2 text-right text-[14px] text-[#2ca01c] num">
                        {formatVND(totalAmount)} ₫
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Account Net Impact & Auto-Offset Summary */}
              {netImpacts.length > 0 && (
                <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11.5px] font-semibold text-slate-700">
                    <span>Tác động tài khoản & Triệt tiêu Nợ – Có trong chứng từ:</span>
                    {cancelledAccounts.length > 0 && (
                      <span className="text-emerald-700">
                        ✓ Đã triệt tiêu hoàn toàn {cancelledAccounts.map((a) => `TK ${a.accountCode}`).join(', ')} (= 0 ₫)
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                    {netImpacts.map((imp) => (
                      <span
                        key={imp.accountCode}
                        className={`rounded-full px-2 py-0.5 font-mono font-semibold ${
                          imp.isCancelledOut
                            ? 'bg-emerald-100 text-emerald-800'
                            : imp.netDebit > 0
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-orange-100 text-orange-800'
                        }`}
                      >
                        TK {imp.accountCode}:{' '}
                        {imp.isCancelledOut
                          ? `0 (Nợ ${formatVND(imp.debitTotal)} − Có ${formatVND(imp.creditTotal)} = Triệt tiêu)`
                          : imp.netDebit > 0
                            ? `Nợ ròng ${formatVND(imp.netDebit)}`
                            : `Có ròng ${formatVND(imp.netCredit)}`}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Accompanying Invoices / Bills / Receipts Table */}
            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-gray-800">
                  <Paperclip className="h-4 w-4 text-[#0075c0]" />
                  Chứng từ & Hóa đơn / Bill đính kèm ({attachments.length})
                </div>
                {!isLocked && (
                  <div className="flex items-center gap-1.5">
                    {attachments.length > 0 && (
                      <button
                        type="button"
                        onClick={generateLinesFromAttachments}
                        className="rounded border border-blue-300 bg-blue-50 px-2.5 py-1 text-[11.5px] font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        Sinh định khoản từ HĐ/Bill
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={addAttachment}
                      className="flex items-center gap-1 rounded border border-[#2ca01c] px-2.5 py-1 text-[11.5px] font-semibold text-[#2ca01c] hover:bg-emerald-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> Thêm HĐ / Bill / Biên bản
                    </button>
                  </div>
                )}
              </div>

              {attachments.length > 0 && (
                <div className="mt-2.5 overflow-x-auto rounded border border-gray-200">
                  <table className="w-full border-collapse text-left text-[11.5px]">
                    <thead className="bg-gray-100 text-[10.5px] font-semibold uppercase text-gray-600">
                      <tr>
                        <th className="px-2 py-1.5">Loại chứng từ</th>
                        <th className="w-24 px-2 py-1.5">Ký hiệu</th>
                        <th className="w-24 px-2 py-1.5">Số HĐ/Bill</th>
                        <th className="w-28 px-2 py-1.5">Ngày</th>
                        <th className="px-2 py-1.5">Đơn vị phát hành / Ghi chú</th>
                        <th className="w-28 px-2 py-1.5 text-right">Tiền chưa VAT</th>
                        <th className="w-16 px-2 py-1.5 text-center">VAT</th>
                        <th className="w-24 px-2 py-1.5 text-right">Tiền VAT</th>
                        <th className="w-7 px-1 py-1.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {attachments.map((att) => (
                        <tr key={att.id}>
                          <td className="px-1.5 py-1">
                            <select
                              disabled={isLocked}
                              value={att.kind}
                              onChange={(e) =>
                                updateAttachment(att.id, { kind: e.target.value as DocumentKind })
                              }
                              className="w-full rounded border border-gray-300 bg-white px-1 py-1 text-[11px]"
                            >
                              {Object.entries(DOCUMENT_KIND_LABELS).map(([k, lbl]) => (
                                <option key={k} value={k}>
                                  {lbl}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-1.5 py-1">
                            <input
                              disabled={isLocked}
                              value={att.docSeries ?? ''}
                              onChange={(e) => updateAttachment(att.id, { docSeries: e.target.value })}
                              placeholder="1C26..."
                              className="w-full rounded border border-gray-300 px-1.5 py-1 font-mono text-[11px]"
                            />
                          </td>
                          <td className="px-1.5 py-1">
                            <input
                              disabled={isLocked}
                              value={att.docNo}
                              onChange={(e) => updateAttachment(att.id, { docNo: e.target.value })}
                              placeholder="000123"
                              className="w-full rounded border border-gray-300 px-1.5 py-1 font-mono text-[11px]"
                            />
                          </td>
                          <td className="px-1.5 py-1">
                            <input
                              disabled={isLocked}
                              type="date"
                              value={att.docDate}
                              onChange={(e) => updateAttachment(att.id, { docDate: e.target.value })}
                              className="w-full rounded border border-gray-300 px-1 py-1 text-[11px]"
                            />
                          </td>
                          <td className="space-y-0.5 px-1.5 py-1">
                            <input
                              disabled={isLocked}
                              value={att.vendorName}
                              onChange={(e) => updateAttachment(att.id, { vendorName: e.target.value })}
                              placeholder="Đơn vị phát hành..."
                              className="w-full rounded border border-gray-300 px-1.5 py-0.5 text-[11px]"
                            />
                            <input
                              disabled={isLocked}
                              value={att.note ?? ''}
                              onChange={(e) => updateAttachment(att.id, { note: e.target.value })}
                              placeholder="Nội dung hóa đơn / bill..."
                              className="w-full rounded border border-gray-200 px-1.5 py-0.5 text-[10.5px] text-gray-600"
                            />
                          </td>
                          <td className="px-1.5 py-1">
                            <input
                              disabled={isLocked}
                              type="number"
                              min={0}
                              value={att.netAmount || ''}
                              onChange={(e) =>
                                updateAttachment(att.id, {
                                  netAmount: parseSafeNonNegativeNumber(e.target.value, 0),
                                })
                              }
                              className="w-full rounded border border-gray-300 px-1.5 py-1 text-right font-semibold num"
                            />
                          </td>
                          <td className="px-1.5 py-1">
                            <select
                              disabled={isLocked || att.kind !== 'VAT_INVOICE'}
                              value={att.kind === 'VAT_INVOICE' ? att.vatRate : 0}
                              onChange={(e) =>
                                updateAttachment(att.id, { vatRate: Number(e.target.value) })
                              }
                              className="w-full rounded border border-gray-300 bg-white px-1 py-1 text-[11px] disabled:bg-gray-100"
                            >
                              <option value={0}>0%</option>
                              <option value={5}>5%</option>
                              <option value={8}>8%</option>
                              <option value={10}>10%</option>
                            </select>
                          </td>
                          <td className="px-1.5 py-1 text-right font-medium text-blue-700 num">
                            {formatVND(att.vatAmount)}
                          </td>
                          <td className="px-1 py-1 text-center">
                            {!isLocked && (
                              <button
                                type="button"
                                onClick={() => removeAttachment(att.id)}
                                className="rounded p-0.5 text-gray-400 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Optional VAT Invoice Metadata */}
            <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
              <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-gray-800">
                <input
                  disabled={isLocked}
                  type="checkbox"
                  checked={hasInvoice}
                  onChange={(e) => setHasInvoice(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#2ca01c]"
                />
                Kèm Hóa đơn GTGT (tự động lên Bảng kê thuế GTGT & Tờ khai 01/GTGT)
              </label>
              {hasInvoice && (
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Loại bảng kê</label>
                    <select
                      disabled={isLocked}
                      value={invoiceDirection}
                      onChange={(e) => setInvoiceDirection(e.target.value as 'IN' | 'OUT')}
                      className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-[12.5px]"
                    >
                      <option value="IN">Hóa đơn mua vào</option>
                      <option value="OUT">Hóa đơn bán ra</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Ký hiệu HĐ</label>
                    <input
                      disabled={isLocked}
                      value={invoiceSeries}
                      onChange={(e) => setInvoiceSeries(e.target.value)}
                      placeholder={defaultSeries}
                      className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Số hóa đơn *</label>
                    <input
                      disabled={isLocked}
                      value={invoiceNo}
                      onChange={(e) => setInvoiceNo(e.target.value)}
                      placeholder="00000123"
                      className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 font-mono text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Ngày hóa đơn</label>
                    <input
                      disabled={isLocked}
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Thuế suất GTGT</label>
                    <select
                      disabled={isLocked}
                      value={invoiceVatRate}
                      onChange={(e) => setInvoiceVatRate(Number(e.target.value))}
                      className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-[12.5px]"
                    >
                      <option value={0}>0%</option>
                      <option value={5}>5%</option>
                      <option value={8}>8%</option>
                      <option value={10}>10%</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 bg-[#f8f9fb] px-5 py-3">
            <div className="flex items-center gap-3 text-[12.5px]">
              <span className="font-medium text-gray-600">Trạng thái:</span>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  disabled={isLocked}
                  type="radio"
                  checked={status === 'POSTED'}
                  onChange={() => setStatus('POSTED')}
                  className="accent-[#2ca01c]"
                />
                <span className="font-medium text-emerald-700">Ghi sổ ngay</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  disabled={isLocked}
                  type="radio"
                  checked={status === 'DRAFT'}
                  onChange={() => setStatus('DRAFT')}
                  className="accent-amber-600"
                />
                <span className="text-gray-600">Lưu nháp (Chưa ghi sổ)</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-gray-300 bg-white px-4 py-1.5 text-[13px] font-medium text-gray-700 hover:bg-gray-50"
              >
                Đóng
              </button>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  className="rounded-md bg-[#2ca01c] px-5 py-1.5 text-[13px] font-semibold text-white shadow-xs hover:bg-[#248a16]"
                >
                  Cất & Ghi sổ
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
