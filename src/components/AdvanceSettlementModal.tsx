import React, { useMemo, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  FileCheck2,
  ArrowRight,
  Lightbulb,
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import {
  computeEmployeeAdvances,
  computeVoucherNetImpact,
} from '../engine/accountingEngine';
import {
  formatVND,
  generateId,
  getNextVoucherNo,
  parseSafeNonNegativeNumber,
  todayISO,
} from '../utils/format';
import type {
  AttachedDocument,
  DocumentKind,
  JournalLine,
  SettlementPeriodMode,
  UrgentTaskDefinition,
  Voucher,
} from '../types/accounting';

interface AdvanceSettlementModalProps {
  initialEmployeeId?: string;
  urgentTask?: UrgentTaskDefinition | null;
  onSavedVoucher?: (v: Voucher) => void;
  onClose: () => void;
}

interface ExpenseDocRow {
  id: string;
  kind: DocumentKind;
  docSeries: string;
  docNo: string;
  docDate: string;
  vendorName: string;
  vendorTaxCode: string;
  expenseAccount: string;
  netAmount: number;
  vatRate: number;
  note: string;
}

const PERIOD_MODES: {
  id: SettlementPeriodMode;
  title: string;
  subtitle: string;
  badge: string;
}[] = [
  {
    id: 'SAME_PERIOD',
    title: 'Hạch toán CÙNG KỲ',
    subtitle: 'Chi phí phát sinh và Hóa đơn/Bill về trong cùng kỳ → Nợ 641/642, Nợ 1331 / Có 141 + Hoàn ứng',
    badge: 'Phổ biến nhất',
  },
  {
    id: 'CROSS_PERIOD_ACCRUAL',
    title: 'KHÁC KỲ — Bước 1 (Trích trước cuối kỳ N)',
    subtitle: 'Đi công tác cuối kỳ N, có Bill/Bảng kê tạm tính nhưng chưa có HĐ GTGT → Nợ 641/642 / Có 335',
    badge: 'Kỳ N',
  },
  {
    id: 'CROSS_PERIOD_INVOICE',
    title: 'KHÁC KỲ — Bước 2 (Kỳ N+1 có HĐ về & Quyết toán)',
    subtitle: 'Nhận HĐ GTGT kỳ N+1 → Nợ 335 (bù trừ trích trước), Nợ 1331 / Có 141 + Xử lý chênh lệch & Hoàn ứng',
    badge: 'Kỳ N+1',
  },
];

export const AdvanceSettlementModal: React.FC<AdvanceSettlementModalProps> = ({
  initialEmployeeId,
  urgentTask,
  onSavedVoucher,
  onClose,
}) => {
  const { company, partners, vouchers, saveVoucher, notify } = useAccounting();
  const employees = useMemo(
    () => partners.filter((p) => p.type === 'EMPLOYEE'),
    [partners]
  );

  const empAdvances = useMemo(
    () => computeEmployeeAdvances(partners, vouchers),
    [partners, vouchers]
  );

  const defaultEmp =
    initialEmployeeId ??
    empAdvances.find((e) => e.remainingAdvance > 0)?.employeeId ??
    employees[0]?.id ??
    '';

  const [employeeId, setEmployeeId] = useState<string>(defaultEmp);
  const [periodMode, setPeriodMode] = useState<SettlementPeriodMode>('SAME_PERIOD');
  const [voucherNo, setVoucherNo] = useState<string>(() =>
    getNextVoucherNo(
      'ADVANCE_SETTLEMENT',
      vouchers.map((v) => v.voucherNo)
    )
  );
  const [date, setDate] = useState<string>(urgentTask?.workDate ?? todayISO());
  const [postedDate, setPostedDate] = useState<string>(urgentTask?.workDate ?? todayISO());
  const [description, setDescription] = useState<string>(
    urgentTask ? `[${urgentTask.code}] ${urgentTask.title}` : ''
  );
  const [showUrgentHint, setShowUrgentHint] = useState<boolean>(false);
  const [includeCashSettlement, setIncludeCashSettlement] = useState<boolean>(true);
  const [settlementCashAcc, setSettlementCashAcc] = useState<'1111' | '1121'>('1111');

  const currentEmpAdvance = empAdvances.find((e) => e.employeeId === employeeId);
  const [accruedPriorInput, setAccruedPriorInput] = useState<number>(
    currentEmpAdvance?.accruedUnsettled335 ?? 0
  );

  const defaultSeries = `1C${String(company?.fiscalYear ?? 2026).slice(-2)}TVN`;

  const [rows, setRows] = useState<ExpenseDocRow[]>([
    {
      id: generateId('doc'),
      kind: 'VAT_INVOICE',
      docSeries: defaultSeries,
      docNo: '',
      docDate: urgentTask?.workDate ?? todayISO(),
      vendorName: 'Vietnam Airlines / Khách sạn Mường Thanh',
      vendorTaxCode: '',
      expenseAccount: '6417',
      netAmount: 0,
      vatRate: 8,
      note: 'Chi phí vé máy bay / lưu trú công tác',
    },
  ]);

  const handleEmployeeChange = (nextEmpId: string) => {
    setEmployeeId(nextEmpId);
    const info = empAdvances.find((e) => e.employeeId === nextEmpId);
    setAccruedPriorInput(info?.accruedUnsettled335 ?? 0);
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: generateId('doc'),
        kind: 'BILL_RECEIPT',
        docSeries: '',
        docNo: '',
        docDate: date,
        vendorName: '',
        vendorTaxCode: '',
        expenseAccount: '6417',
        netAmount: 0,
        vatRate: 0,
        note: 'Bill taxi / ăn uống công tác',
      },
    ]);
  };

  const updateRow = (id: string, patch: Partial<ExpenseDocRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const calcVat = (r: ExpenseDocRow) =>
    r.kind === 'VAT_INVOICE' ? Math.round((r.netAmount * r.vatRate) / 100) : 0;

  const totalNet = rows.reduce((s, r) => s + (Number.isFinite(r.netAmount) ? r.netAmount : 0), 0);
  const totalVat = rows.reduce((s, r) => s + calcVat(r), 0);
  const totalExpenseWithVat = totalNet + totalVat;

  const currentAdvanceBal = Math.max(0, currentEmpAdvance?.remainingAdvance ?? 0);
  const refundAmount =
    periodMode === 'CROSS_PERIOD_ACCRUAL'
      ? 0
      : Math.max(0, currentAdvanceBal - totalExpenseWithVat);
  const additionalPayAmount =
    periodMode === 'CROSS_PERIOD_ACCRUAL'
      ? 0
      : Math.max(0, totalExpenseWithVat - currentAdvanceBal);

  const missingDocRows = rows.filter((r) => r.netAmount > 0 && !r.docNo.trim());

  // Live preview of double-entry lines
  const previewLines = useMemo<JournalLine[]>(() => {
    const valid = rows.filter((r) => r.netAmount > 0);
    if (valid.length === 0) return [];
    const lines: JournalLine[] = [];

    if (periodMode === 'SAME_PERIOD') {
      for (const r of valid) {
        const vat = calcVat(r);
        lines.push({
          id: generateId('qt'),
          description: `${r.note || 'Chi phí công tác'} (Số ${r.docNo || 'chưa nhập'} - ${r.vendorName || 'NCC'})`,
          debitAccount: r.expenseAccount,
          creditAccount: '141',
          amount: Math.round(r.netAmount),
          partnerId: employeeId || undefined,
        });
        if (vat > 0) {
          lines.push({
            id: generateId('qt'),
            description: `Thuế GTGT đầu vào ${r.vatRate}% (HĐ ${r.docNo || '?'})`,
            debitAccount: '1331',
            creditAccount: '141',
            amount: vat,
            partnerId: employeeId || undefined,
          });
        }
      }
    } else if (periodMode === 'CROSS_PERIOD_ACCRUAL') {
      for (const r of valid) {
        lines.push({
          id: generateId('qt'),
          description: `[Trích trước khác kỳ] ${r.note || 'Chi phí công tác'} (Bill ${r.docNo || '?'})`,
          debitAccount: r.expenseAccount,
          creditAccount: '335',
          amount: Math.round(r.netAmount),
          partnerId: employeeId || undefined,
        });
      }
    } else {
      // CROSS_PERIOD_INVOICE: settle against TK 335 accrued in prior period + adjust delta + VAT 1331
      const prior335 = Math.max(0, Math.round(accruedPriorInput));
      const matched335 = Math.min(prior335, totalNet);
      const primaryExpAcc = valid[0]?.expenseAccount || '6417';

      if (matched335 > 0) {
        lines.push({
          id: generateId('qt'),
          description: 'Quyết toán chi phí công tác đã trích trước kỳ trước (bù trừ TK 335)',
          debitAccount: '335',
          creditAccount: '141',
          amount: matched335,
          partnerId: employeeId || undefined,
        });
      }
      if (totalNet > prior335) {
        lines.push({
          id: generateId('qt'),
          description: 'Chênh lệch chi phí công tác thực tế cao hơn trích trước kỳ trước',
          debitAccount: primaryExpAcc,
          creditAccount: '141',
          amount: Math.round(totalNet - prior335),
          partnerId: employeeId || undefined,
        });
      } else if (prior335 > totalNet) {
        lines.push({
          id: generateId('qt'),
          description: 'Hoàn nhập chi phí trích trước thừa kỳ trước (triệt tiêu TK 335)',
          debitAccount: '335',
          creditAccount: primaryExpAcc,
          amount: Math.round(prior335 - totalNet),
          partnerId: employeeId || undefined,
        });
      }
      for (const r of valid) {
        const vat = calcVat(r);
        if (vat > 0) {
          lines.push({
            id: generateId('qt'),
            description: `Thuế GTGT đầu vào ${r.vatRate}% nhận kỳ này (HĐ ${r.docNo || '?'})`,
            debitAccount: '1331',
            creditAccount: '141',
            amount: vat,
            partnerId: employeeId || undefined,
          });
        }
      }
    }

    // Optional cash/bank refund or additional payout for employee settlement
    if (periodMode !== 'CROSS_PERIOD_ACCRUAL' && includeCashSettlement) {
      if (refundAmount > 0) {
        lines.push({
          id: generateId('qt'),
          description: `Nhân viên hoàn ứng tiền thừa bằng ${settlementCashAcc === '1111' ? 'tiền mặt' : 'chuyển khoản'}`,
          debitAccount: settlementCashAcc,
          creditAccount: '141',
          amount: refundAmount,
          partnerId: employeeId || undefined,
        });
      } else if (additionalPayAmount > 0) {
        lines.push({
          id: generateId('qt'),
          description: `Chi bổ sung tiền công tác vượt tạm ứng bằng ${settlementCashAcc === '1111' ? 'tiền mặt' : 'chuyển khoản'}`,
          debitAccount: '141',
          creditAccount: settlementCashAcc,
          amount: additionalPayAmount,
          partnerId: employeeId || undefined,
        });
      }
    }

    return lines;
  }, [
    rows,
    periodMode,
    accruedPriorInput,
    totalNet,
    includeCashSettlement,
    refundAmount,
    additionalPayAmount,
    settlementCashAcc,
    employeeId,
  ]);

  const netImpacts = useMemo(() => computeVoucherNetImpact(previewLines), [previewLines]);

  const handleSave = async (targetStatus: 'POSTED' | 'DRAFT') => {
    if (!employeeId) {
      notify('Vui lòng chọn nhân viên quyết toán tạm ứng.', 'error');
      return;
    }
    const validRows = rows.filter((r) => r.netAmount > 0);
    if (validRows.length === 0) {
      notify('Vui lòng nhập ít nhất 1 khoản chi phí công tác (> 0 VNĐ).', 'error');
      return;
    }
    if (missingDocRows.length > 0) {
      notify(
        `Có ${missingDocRows.length} khoản chi phí chưa điền Số Hóa đơn / Bill đính kèm. Chi phí công tác bắt buộc phải có Hóa đơn hoặc Bill hợp lệ để hạch toán!`,
        'error'
      );
      return;
    }

    const emp = employees.find((e) => e.id === employeeId);
    const attachments: AttachedDocument[] = validRows.map((r) => {
      const vat = calcVat(r);
      return {
        id: r.id,
        kind: r.kind,
        docSeries: r.docSeries.trim() || undefined,
        docNo: r.docNo.trim(),
        docDate: r.docDate || date,
        vendorName: r.vendorName.trim() || 'Đơn vị cung cấp dịch vụ',
        vendorTaxCode: r.vendorTaxCode.trim() || undefined,
        direction: 'IN',
        netAmount: Math.round(r.netAmount),
        vatRate: r.kind === 'VAT_INVOICE' ? r.vatRate : 0,
        vatAmount: vat,
        totalAmount: Math.round(r.netAmount) + vat,
        expenseAccount: r.expenseAccount,
        note: r.note.trim() || undefined,
      };
    });

    const modeTag =
      periodMode === 'SAME_PERIOD'
        ? '[Cùng kỳ]'
        : periodMode === 'CROSS_PERIOD_ACCRUAL'
          ? '[Khác kỳ - Trích trước 335]'
          : '[Khác kỳ - Quyết toán HĐ về]';

    const voucher: Voucher = {
      id: generateId('vqttu'),
      voucherNo: voucherNo.trim(),
      voucherType: 'ADVANCE_SETTLEMENT',
      date,
      postedDate,
      description:
        description.trim() ||
        `${modeTag} Quyết toán tạm ứng công tác — ${emp?.name ?? ''}`,
      partnerId: employeeId,
      partnerName: emp?.name,
      status: targetStatus,
      lines: previewLines,
      attachments,
      advanceSettlement: {
        employeeId,
        employeeName: emp?.name ?? '',
        periodMode,
        advanceAmount: currentAdvanceBal,
        settledExpenseTotal: totalExpenseWithVat,
        accruedPriorAmount: periodMode === 'CROSS_PERIOD_INVOICE' ? accruedPriorInput : undefined,
        refundAmount: includeCashSettlement ? refundAmount : 0,
        additionalPayAmount: includeCashSettlement ? additionalPayAmount : 0,
        settlementMethodAccount: settlementCashAcc,
      },
      createdAt: new Date().toISOString(),
    };

    const ok = await saveVoucher(voucher);
    if (ok) {
      onSavedVoucher?.(voucher);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[1px]">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 bg-[#f8f9fb] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-emerald-100 p-2 text-[#2ca01c]">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[15.5px] font-bold text-gray-900">
                Quyết toán tạm ứng & Chi phí công tác (Chuẩn MISA AMIS — TK 141 / 335)
              </h2>
              <p className="text-[12px] text-gray-500">
                Bắt buộc có Hóa đơn GTGT / Bill đi kèm • Hỗ trợ hạch toán Cùng kỳ & Khác kỳ • Tự động hoàn ứng & ghi sổ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {urgentTask && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-[12.5px] text-amber-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-amber-900">
                  🔔 Ngày {urgentTask.dayNumber} • Bước {urgentTask.stepOrder}/5 ({urgentTask.virtualTime}) •{' '}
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
              <p className="mt-1 text-gray-800">“{urgentTask.message}”</p>
              {showUrgentHint && (
                <div className="mt-1.5 rounded bg-white/90 px-2.5 py-1.5 text-[12px] text-amber-900">
                  <strong>💡 Gợi ý:</strong> {urgentTask.hint}
                </div>
              )}
            </div>
          )}
          {/* Row 1: Period Mode Selector */}
          <div>
            <div className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-gray-600">
              1. Chọn phương thức hạch toán chi phí công tác
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {PERIOD_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPeriodMode(m.id)}
                  className={`rounded-lg border p-3 text-left transition ${
                    periodMode === m.id
                      ? 'border-[#2ca01c] bg-emerald-50/70 ring-1 ring-[#2ca01c]'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-gray-900">{m.title}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      {m.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-snug text-gray-600">{m.subtitle}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Row 2: Employee & Dates */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">
                Nhân viên đi công tác / tạm ứng *
              </label>
              <select
                value={employeeId}
                onChange={(e) => handleEmployeeChange(e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[13px]"
              >
                {employees.map((e) => {
                  const adv = empAdvances.find((a) => a.employeeId === e.id);
                  return (
                    <option key={e.id} value={e.id}>
                      [{e.code}] {e.name} — Đang tạm ứng: {formatVND(adv?.remainingAdvance ?? 0)} ₫
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Số chứng từ *</label>
              <input
                value={voucherNo}
                onChange={(e) => setVoucherNo(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 font-mono text-[13px] font-semibold"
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
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[13px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Ngày hạch toán</label>
              <input
                type="date"
                value={postedDate}
                onChange={(e) => setPostedDate(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[13px]"
              />
            </div>
          </div>

          {/* Employee Advance Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-[12.5px]">
            <div className="flex flex-wrap items-center gap-4">
              <span>
                Số dư đang tạm ứng (Dư Nợ TK 141):{' '}
                <strong className="text-blue-800 num">{formatVND(currentAdvanceBal)} ₫</strong>
              </span>
              <span>
                Đã trích trước chờ HĐ (Dư Có TK 335):{' '}
                <strong className="text-purple-800 num">
                  {formatVND(currentEmpAdvance?.accruedUnsettled335 ?? 0)} ₫
                </strong>
              </span>
            </div>
            {periodMode === 'CROSS_PERIOD_INVOICE' && (
              <div className="flex items-center gap-2">
                <label className="font-semibold text-purple-900">Số đã trích trước TK 335 kỳ trước:</label>
                <input
                  type="number"
                  min={0}
                  value={accruedPriorInput || ''}
                  onChange={(e) =>
                    setAccruedPriorInput(parseSafeNonNegativeNumber(e.target.value, 0))
                  }
                  className="w-36 rounded border border-purple-300 bg-white px-2 py-1 text-right font-semibold num"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-gray-700">Diễn giải chung</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="VD: Quyết toán tạm ứng chuyến công tác TP.HCM gặp KH Hoàng Gia (có đủ HĐ vé máy bay, KS, taxi)..."
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-[13px]"
            />
          </div>

          {/* Row 3: Required Invoices & Bills Table */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[#2ca01c]" />
                <span className="text-[13px] font-bold text-gray-800">
                  2. Danh sách Hóa đơn GTGT & Bill công tác đính kèm (bắt buộc nhập Số HĐ/Bill)
                </span>
              </div>
              <button
                type="button"
                onClick={addRow}
                className="flex items-center gap-1 rounded border border-[#2ca01c] px-2.5 py-1 text-[12px] font-semibold text-[#2ca01c] hover:bg-emerald-50"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm Hóa đơn / Bill
              </button>
            </div>

            {missingDocRows.length > 0 && (
              <div className="mb-2 flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-800">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                Có {missingDocRows.length} dòng chưa có Số Hóa đơn/Bill — chi phí đi công tác phải có Hóa đơn hoặc Bill hợp lệ mới đủ điều kiện hạch toán!
              </div>
            )}

            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead className="bg-gray-100 text-[11px] font-semibold uppercase text-gray-600">
                  <tr>
                    <th className="px-2 py-2">Loại chứng từ</th>
                    <th className="w-24 px-2 py-2">Ký hiệu</th>
                    <th className="w-28 px-2 py-2">Số HĐ/Bill *</th>
                    <th className="w-32 px-2 py-2">Ngày HĐ/Bill</th>
                    <th className="px-2 py-2">Đơn vị phát hành & Nội dung</th>
                    <th className="w-28 px-2 py-2">TK Chi phí</th>
                    <th className="w-32 px-2 py-2 text-right">Tiền chưa VAT</th>
                    <th className="w-20 px-2 py-2 text-center">VAT %</th>
                    <th className="w-28 px-2 py-2 text-right">Tiền VAT</th>
                    <th className="w-8 px-1 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {rows.map((r) => {
                    const vatAmt = calcVat(r);
                    return (
                      <tr key={r.id} className="hover:bg-gray-50">
                        <td className="px-2 py-1.5">
                          <select
                            value={r.kind}
                            onChange={(e) => {
                              const nextKind = e.target.value as DocumentKind;
                              updateRow(r.id, {
                                kind: nextKind,
                                vatRate: nextKind === 'VAT_INVOICE' ? 8 : 0,
                              });
                            }}
                            className="w-full rounded border border-gray-300 bg-white px-1.5 py-1 text-[11.5px]"
                          >
                            <option value="VAT_INVOICE">Hóa đơn GTGT</option>
                            <option value="SALES_INVOICE">Hóa đơn bán hàng</option>
                            <option value="BILL_RECEIPT">Bill / Vé / Biên lai</option>
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={r.docSeries}
                            onChange={(e) => updateRow(r.id, { docSeries: e.target.value })}
                            placeholder="1C26..."
                            className="w-full rounded border border-gray-300 px-1.5 py-1 font-mono text-[11.5px]"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={r.docNo}
                            onChange={(e) => updateRow(r.id, { docNo: e.target.value })}
                            placeholder="00012345"
                            className={`w-full rounded border px-1.5 py-1 font-mono text-[11.5px] ${
                              r.netAmount > 0 && !r.docNo.trim()
                                ? 'border-rose-400 bg-rose-50'
                                : 'border-gray-300'
                            }`}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="date"
                            value={r.docDate}
                            onChange={(e) => updateRow(r.id, { docDate: e.target.value })}
                            className="w-full rounded border border-gray-300 px-1.5 py-1 text-[11.5px]"
                          />
                        </td>
                        <td className="space-y-1 px-2 py-1.5">
                          <input
                            value={r.vendorName}
                            onChange={(e) => updateRow(r.id, { vendorName: e.target.value })}
                            placeholder="Tên NCC (Vietnam Airlines, KS...)"
                            className="w-full rounded border border-gray-300 px-1.5 py-1 text-[11.5px]"
                          />
                          <input
                            value={r.note}
                            onChange={(e) => updateRow(r.id, { note: e.target.value })}
                            placeholder="Nội dung chi phí..."
                            className="w-full rounded border border-gray-200 px-1.5 py-0.5 text-[11px] text-gray-600"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={r.expenseAccount}
                            onChange={(e) => updateRow(r.id, { expenseAccount: e.target.value })}
                            className="w-full rounded border border-gray-300 bg-white px-1.5 py-1 font-mono text-[11.5px]"
                          >
                            <option value="6417">6417 - DV mua ngoài BH</option>
                            <option value="6418">6418 - CP khác bán hàng</option>
                            <option value="6427">6427 - DV mua ngoài QL</option>
                            <option value="6428">6428 - CP khác QLDN</option>
                            <option value="154">154 - CP triển khai DV</option>
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={0}
                            value={r.netAmount || ''}
                            onChange={(e) =>
                              updateRow(r.id, {
                                netAmount: parseSafeNonNegativeNumber(e.target.value, 0),
                              })
                            }
                            className="w-full rounded border border-gray-300 px-2 py-1 text-right font-semibold num"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            disabled={r.kind !== 'VAT_INVOICE'}
                            value={r.kind === 'VAT_INVOICE' ? r.vatRate : 0}
                            onChange={(e) => updateRow(r.id, { vatRate: Number(e.target.value) })}
                            className="w-full rounded border border-gray-300 bg-white px-1 py-1 text-center text-[11.5px] disabled:bg-gray-100"
                          >
                            <option value={0}>0%</option>
                            <option value={5}>5%</option>
                            <option value={8}>8%</option>
                            <option value={10}>10%</option>
                          </select>
                        </td>
                        <td className="px-2 py-1.5 text-right font-medium text-blue-700 num">
                          {formatVND(vatAmt)}
                        </td>
                        <td className="px-1 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeRow(r.id)}
                            disabled={rows.length <= 1}
                            className="rounded p-1 text-gray-400 hover:text-rose-600 disabled:opacity-30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-gray-50 font-bold">
                  <tr>
                    <td colSpan={6} className="px-3 py-2 text-right">
                      Tổng chi phí quyết toán (Chưa VAT + VAT):
                    </td>
                    <td className="px-2 py-2 text-right num">{formatVND(totalNet)}</td>
                    <td></td>
                    <td className="px-2 py-2 text-right text-blue-700 num">{formatVND(totalVat)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Row 4: Refund / Additional Pay Settlement Controls */}
          {periodMode !== 'CROSS_PERIOD_ACCRUAL' && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-bold text-emerald-950">
                    3. Đối chiếu Hoàn ứng / Chi bổ sung (giống MISA AMIS)
                  </div>
                  <div className="mt-1 flex flex-wrap gap-4 text-[12.5px]">
                    <span>
                      Đã tạm ứng: <strong className="num">{formatVND(currentAdvanceBal)} ₫</strong>
                    </span>
                    <span>
                      Quyết toán: <strong className="num">{formatVND(totalExpenseWithVat)} ₫</strong>
                    </span>
                    {refundAmount > 0 && (
                      <span className="font-bold text-[#2ca01c]">
                        → Nhân viên hoàn ứng tiền thừa: {formatVND(refundAmount)} ₫
                      </span>
                    )}
                    {additionalPayAmount > 0 && (
                      <span className="font-bold text-orange-700">
                        → Công ty chi bổ sung: {formatVND(additionalPayAmount)} ₫
                      </span>
                    )}
                    {refundAmount === 0 && additionalPayAmount === 0 && totalExpenseWithVat > 0 && (
                      <span className="font-bold text-emerald-700">
                        → Khớp đúng số đã tạm ứng (TK 141 triệt tiêu về 0)
                      </span>
                    )}
                  </div>
                </div>

                {(refundAmount > 0 || additionalPayAmount > 0) && (
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-1.5 text-[12.5px] font-semibold text-gray-800">
                      <input
                        type="checkbox"
                        checked={includeCashSettlement}
                        onChange={(e) => setIncludeCashSettlement(e.target.checked)}
                        className="h-4 w-4 accent-[#2ca01c]"
                      />
                      {refundAmount > 0 ? 'Ghi sổ hoàn ứng ngay' : 'Ghi sổ chi bổ sung ngay'}
                    </label>
                    {includeCashSettlement && (
                      <select
                        value={settlementCashAcc}
                        onChange={(e) => setSettlementCashAcc(e.target.value as '1111' | '1121')}
                        className="rounded border border-emerald-300 bg-white px-2.5 py-1 text-[12.5px] font-semibold"
                      >
                        <option value="1111">Tiền mặt (TK 1111)</option>
                        <option value="1121">Chuyển khoản (TK 1121)</option>
                      </select>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Row 5: Preview Double-Entry Lines + Net Account Cancellation Summary */}
          {previewLines.length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-slate-50/70 p-3.5">
              <div className="mb-2 text-[12.5px] font-bold text-gray-800">
                Xem trước bút toán ghi sổ ({previewLines.length} dòng) & Triệt tiêu Nợ / Có:
              </div>
              <div className="space-y-1">
                {previewLines.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded bg-white px-3 py-1.5 text-[12px]"
                  >
                    <span className="text-gray-700">{l.description}</span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-700">
                        Nợ {l.debitAccount}
                      </span>
                      <ArrowRight className="h-3 w-3 text-gray-400" />
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700">
                        Có {l.creditAccount}
                      </span>
                      <span className="min-w-[100px] text-right font-sans font-bold text-gray-900 num">
                        {formatVND(l.amount)} ₫
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2 border-t border-gray-200 pt-2.5 text-[11.5px]">
                {netImpacts.map((imp) => (
                  <span
                    key={imp.accountCode}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono font-semibold ${
                      imp.isCancelledOut
                        ? 'bg-emerald-100 text-emerald-800'
                        : imp.netDebit > 0
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-orange-100 text-orange-800'
                    }`}
                  >
                    TK {imp.accountCode}:{' '}
                    {imp.isCancelledOut
                      ? '0 (Triệt tiêu Nợ = Có)'
                      : imp.netDebit > 0
                        ? `Nợ ròng ${formatVND(imp.netDebit)}`
                        : `Có ròng ${formatVND(imp.netCredit)}`}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer with MISA-style Draft & Post buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 bg-[#f8f9fb] px-5 py-3">
          <div className="text-[12px] text-gray-500">
            Hóa đơn GTGT đính kèm sẽ tự động tổng hợp lên <strong>Phân hệ Thuế GTGT (01/GTGT)</strong> khi ghi sổ.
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
              onClick={() => void handleSave('DRAFT')}
              className="rounded-md border border-amber-400 bg-amber-50 px-4 py-1.5 text-[13px] font-semibold text-amber-800 hover:bg-amber-100"
            >
              Cất (Chưa ghi sổ)
            </button>
            <button
              type="button"
              onClick={() => void handleSave('POSTED')}
              className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-5 py-1.5 text-[13px] font-semibold text-white shadow-xs hover:bg-[#248a16]"
            >
              <CheckCircle2 className="h-4 w-4" /> Cất & Ghi sổ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
