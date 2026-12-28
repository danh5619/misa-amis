import React, { useMemo, useState } from 'react';
import { X, Plus, Trash2, Calculator, Printer, FileText, Sparkles } from 'lucide-react';
import type { InvoiceMeta, JournalLine, Voucher, VoucherType } from '../types/accounting';
import { useAccounting } from '../context/AccountingContext';
import { formatVND, generateId, getNextVoucherNo, todayISO, VOUCHER_META } from '../utils/format';

interface VoucherModalProps {
  initialVoucher?: Voucher | null;
  defaultType?: VoucherType;
  prefillLines?: JournalLine[];
  prefillDescription?: string;
  onClose: () => void;
}

export const VoucherModal: React.FC<VoucherModalProps> = ({
  initialVoucher,
  defaultType = 'GENERAL',
  prefillLines,
  prefillDescription,
  onClose,
}) => {
  const { accounts, partners, bankAccounts, inventoryItems, vouchers, saveVoucher, notify } =
    useAccounting();

  const isEditing = Boolean(initialVoucher);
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
  const [date, setDate] = useState<string>(initialVoucher?.date ?? todayISO());
  const [postedDate, setPostedDate] = useState<string>(initialVoucher?.postedDate ?? todayISO());
  const [partnerId, setPartnerId] = useState<string>(initialVoucher?.partnerId ?? '');
  const [bankAccountId, setBankAccountId] = useState<string>(
    initialVoucher?.bankAccountId ?? bankAccounts[0]?.id ?? ''
  );
  const [description, setDescription] = useState<string>(
    initialVoucher?.description ?? prefillDescription ?? ''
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
    initialVoucher?.invoice?.invoiceSeries ?? '1C26TMA'
  );
  const [invoiceDate, setInvoiceDate] = useState<string>(
    initialVoucher?.invoice?.invoiceDate ?? todayISO()
  );
  const [invoiceVatRate, setInvoiceVatRate] = useState<number>(
    initialVoucher?.invoice?.vatRate ?? 10
  );
  const [invoiceDirection, setInvoiceDirection] = useState<'IN' | 'OUT'>(
    initialVoucher?.invoice?.direction ?? (voucherType === 'SALE' ? 'OUT' : 'IN')
  );

  // Quick Trade Assistant (for Mua hàng / Bán hàng / Nhập-Xuất kho)
  const [quickItemId, setQuickItemId] = useState<string>(inventoryItems[0]?.id ?? '');
  const [quickQty, setQuickQty] = useState<number>(1);
  const [quickUnitPrice, setQuickUnitPrice] = useState<number>(
    voucherType === 'SALE'
      ? inventoryItems[0]?.salePrice ?? 0
      : inventoryItems[0]?.purchasePrice ?? 0
  );
  const [quickVatRate, setQuickVatRate] = useState<number>(10);
  const [quickPaymentAcc, setQuickPaymentAcc] = useState<string>(
    voucherType === 'SALE' ? '131' : '331'
  );

  const detailAccounts = useMemo(
    () => accounts.filter((a) => a.isDetail || !accounts.some((o) => o.parentCode === a.code)),
    [accounts]
  );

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
        const cogsUnit = item.purchasePrice || Math.round(quickUnitPrice * 0.72);
        generated.push({
          id: generateId('ln'),
          description: `Giá vốn xuất kho ${quickQty} ${item.unit} ${item.name}`,
          debitAccount: item.cogsAccount || '632',
          creditAccount: item.accountCode || '1561',
          amount: Math.round(quickQty * cogsUnit),
          inventoryItemId: item.id,
          quantity: quickQty,
          unitPrice: cogsUnit,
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
        description: `Xuất kho ${quickQty} ${item.unit} ${item.name}`,
        debitAccount: '632',
        creditAccount: item.accountCode || '1561',
        amount: Math.round(quickQty * (item.purchasePrice || quickUnitPrice)),
        inventoryItemId: item.id,
        quantity: quickQty,
        unitPrice: item.purchasePrice || quickUnitPrice,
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

  const totalAmount = lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);

  const handleSave = async () => {
    const validLines = lines.filter((l) => l.amount > 0);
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
      if (l.debitAccount === l.creditAccount) {
        notify(`Dòng "${l.description || 'hạch toán'}" có TK Nợ trùng TK Có (${l.debitAccount}).`, 'error');
        return;
      }
    }

    const partner = partners.find((p) => p.id === partnerId);

    // Derive invoice goods & VAT amounts cleanly
    let invoice: InvoiceMeta | undefined;
    if (hasInvoice && invoiceNo.trim()) {
      const vatLines = validLines.filter(
        (l) => l.debitAccount.startsWith('133') || l.creditAccount.startsWith('3331')
      );
      const vatAmt = vatLines.reduce((s, l) => s + l.amount, 0);
      const goodsLines = validLines.filter(
        (l) =>
          !l.debitAccount.startsWith('133') &&
          !l.creditAccount.startsWith('3331') &&
          !l.debitAccount.startsWith('632')
      );
      const goodsAmt = goodsLines.reduce((s, l) => s + l.amount, 0);

      invoice = {
        invoiceNo: invoiceNo.trim(),
        invoiceSeries: invoiceSeries.trim() || '1C26TMA',
        invoiceDate: invoiceDate || date,
        taxCode: partner?.taxCode ?? '',
        partnerName: partner?.name ?? description,
        vatRate: invoiceVatRate,
        goodsAmount: goodsAmt,
        vatAmount: vatAmt,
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
      lines: validLines.map((l) => ({
        ...l,
        partnerId: l.partnerId || partnerId || undefined,
        amount: Math.round(Number(l.amount) || 0),
      })),
      invoice,
      createdAt: initialVoucher?.createdAt ?? new Date().toISOString(),
    };

    await saveVoucher(voucher);
    onClose();
  };

  const isTradeType =
    voucherType === 'PURCHASE' ||
    voucherType === 'SALE' ||
    voucherType === 'INVENTORY_IN' ||
    voucherType === 'INVENTORY_OUT';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[1px]">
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
                Hạch toán ghi sổ kép chuẩn Thông tư 99/2025/TT-BTC
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isEditing && (
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1 rounded border border-gray-300 bg-white px-2.5 py-1.5 text-[12px] font-medium text-gray-700 hover:bg-gray-50"
              >
                <Printer className="h-3.5 w-3.5" /> In chứng từ
              </button>
            )}
            <button onClick={onClose} className="rounded-md p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Row 1: General Info */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Loại chứng từ</label>
              <select
                value={voucherType}
                onChange={(e) => handleTypeChange(e.target.value as VoucherType)}
                className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[13px] focus:border-[#2ca01c] focus:outline-none"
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
                value={voucherNo}
                onChange={(e) => setVoucherNo(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 font-mono text-[13px] font-semibold focus:border-[#2ca01c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Ngày chứng từ</label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setPostedDate(e.target.value);
                }}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[13px] focus:border-[#2ca01c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Ngày hạch toán</label>
              <input
                type="date"
                value={postedDate}
                onChange={(e) => setPostedDate(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[13px] focus:border-[#2ca01c] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">
                Đối tượng (KH / NCC / Nhân viên)
              </label>
              <select
                value={partnerId}
                onChange={(e) => setPartnerId(e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[13px] focus:border-[#2ca01c] focus:outline-none"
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
                  value={bankAccountId}
                  onChange={(e) => setBankAccountId(e.target.value)}
                  className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[13px] focus:border-[#2ca01c] focus:outline-none"
                >
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.accountNumber} — {b.bankName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={voucherType === 'BANK_RECEIPT' || voucherType === 'BANK_PAYMENT' ? '' : 'lg:col-span-2'}>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Diễn giải chung</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="VD: Thu tiền bán hàng, Chi thanh toán điện nước..."
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[13px] focus:border-[#2ca01c] focus:outline-none"
              />
            </div>
          </div>

          {/* Quick Trade Generator for Purchase / Sale / Inventory */}
          {isTradeType && inventoryItems.length > 0 && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-bold text-emerald-800">
                <Sparkles className="h-4 w-4 text-[#2ca01c]" />
                Trợ lý sinh bút toán tự động ({VOUCHER_META[voucherType].label} — tự tách VAT & Giá vốn 632/1561)
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
                <div className="sm:col-span-2">
                  <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Hàng hóa / Dịch vụ</label>
                  <select
                    value={quickItemId}
                    onChange={(e) => handleQuickItemChange(e.target.value)}
                    className="w-full rounded border border-emerald-300 bg-white px-2 py-1.5 text-[12.5px]"
                  >
                    {inventoryItems.map((it) => (
                      <option key={it.id} value={it.id}>
                        [{it.code}] {it.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Số lượng</label>
                  <input
                    type="number"
                    min={1}
                    value={quickQty}
                    onChange={(e) => setQuickQty(Number(e.target.value))}
                    className="w-full rounded border border-emerald-300 bg-white px-2 py-1.5 text-right text-[12.5px] num"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Đơn giá (chưa VAT)</label>
                  <input
                    type="number"
                    min={0}
                    step={100000}
                    value={quickUnitPrice}
                    onChange={(e) => setQuickUnitPrice(Number(e.target.value))}
                    className="w-full rounded border border-emerald-300 bg-white px-2 py-1.5 text-right text-[12.5px] num"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-gray-600">VAT % / Thanh toán</label>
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

          {/* Accounting Lines Grid */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[13px] font-bold text-gray-800">Chi tiết hạch toán Nợ / Có</h3>
              <button
                type="button"
                onClick={addLine}
                className="flex items-center gap-1 rounded border border-[#2ca01c] px-2.5 py-1 text-[12px] font-semibold text-[#2ca01c] hover:bg-emerald-50"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm dòng
              </button>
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
                          value={line.description}
                          onChange={(e) => updateLine(line.id, { description: e.target.value })}
                          placeholder="Nội dung định khoản..."
                          className="w-full rounded border border-gray-200 px-2 py-1 text-[12.5px] focus:border-[#2ca01c] focus:outline-none"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <select
                          value={line.debitAccount}
                          onChange={(e) => updateLine(line.id, { debitAccount: e.target.value })}
                          className="w-full rounded border border-gray-200 bg-white px-2 py-1 font-mono text-[12px] focus:border-[#2ca01c] focus:outline-none"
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
                          value={line.creditAccount}
                          onChange={(e) => updateLine(line.id, { creditAccount: e.target.value })}
                          className="w-full rounded border border-gray-200 bg-white px-2 py-1 font-mono text-[12px] focus:border-[#2ca01c] focus:outline-none"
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
                          type="number"
                          min={0}
                          value={line.amount || ''}
                          onChange={(e) => updateLine(line.id, { amount: Number(e.target.value) })}
                          className="w-full rounded border border-gray-200 px-2 py-1 text-right font-semibold text-gray-900 num focus:border-[#2ca01c] focus:outline-none"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => removeLine(line.id)}
                          disabled={lines.length <= 1}
                          className="rounded p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50 font-bold text-gray-900">
                  <tr>
                    <td colSpan={4} className="px-3 py-2 text-right">
                      Tổng cộng phát sinh:
                    </td>
                    <td className="px-2.5 py-2 text-right text-[14px] text-[#2ca01c] num">
                      {formatVND(totalAmount)} ₫
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Optional VAT Invoice Metadata */}
          <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-gray-800">
              <input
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
                    value={invoiceSeries}
                    onChange={(e) => setInvoiceSeries(e.target.value)}
                    placeholder="1C26TMA"
                    className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-[12.5px]"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Số hóa đơn</label>
                  <input
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    placeholder="00000123"
                    className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 font-mono text-[12.5px]"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Ngày hóa đơn</label>
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-[12.5px]"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-medium text-gray-600">Thuế suất GTGT</label>
                  <select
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
                type="radio"
                checked={status === 'POSTED'}
                onChange={() => setStatus('POSTED')}
                className="accent-[#2ca01c]"
              />
              <span className="font-medium text-emerald-700">Ghi sổ ngay</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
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
              Hủy
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-md bg-[#2ca01c] px-5 py-1.5 text-[13px] font-semibold text-white shadow-xs hover:bg-[#248a16]"
            >
              Cất & Ghi sổ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
