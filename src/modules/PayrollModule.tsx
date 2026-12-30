import React, { useEffect, useState } from 'react';
import { Users, Plus, CheckCircle2, Send, Trash2 } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { buildPayrollRow } from '../engine/accountingEngine';
import { ModuleBlueprintBar } from '../components/ModuleBlueprintBar';
import { formatVND, parseSafeNonNegativeNumber } from '../utils/format';
import type { ModuleKey, VoucherType } from '../types/accounting';

interface PayrollModuleProps {
  onNavigate?: (m: ModuleKey) => void;
  onCreateVoucher?: (type: VoucherType) => void;
}

export const PayrollModule: React.FC<PayrollModuleProps> = ({
  onNavigate,
  onCreateVoucher,
}) => {
  const {
    partners,
    payrollSheets,
    generatePayrollSheet,
    updatePayrollSheetRows,
    postPayrollSheet,
    deletePayrollSheet,
  } = useAccounting();
  const [newMonth, setNewMonth] = useState('2026-02');
  const [selectedId, setSelectedId] = useState<string>(payrollSheets[0]?.id ?? '');
  const [payImmediately, setPayImmediately] = useState(true);

  useEffect(() => {
    if (!payrollSheets.some((s) => s.id === selectedId)) {
      setSelectedId(payrollSheets[0]?.id ?? '');
    }
  }, [payrollSheets, selectedId]);

  const activeSheet =
    payrollSheets.find((s) => s.id === selectedId) ?? payrollSheets[0] ?? null;

  const handleCreate = async () => {
    const created = await generatePayrollSheet(newMonth);
    if (created) setSelectedId(created.id);
  };

  const handleWorkDaysChange = async (employeeId: string, nextDays: number) => {
    if (!activeSheet || activeSheet.posted) return;
    const emp = partners.find((p) => p.id === employeeId);
    if (!emp) return;
    const nextRows = activeSheet.rows.map((r) =>
      r.employeeId === employeeId ? buildPayrollRow(emp, nextDays, r.standardDays) : r
    );
    await updatePayrollSheetRows({ ...activeSheet, rows: nextRows });
  };

  const totals = activeSheet
    ? activeSheet.rows.reduce(
        (acc, r) => ({
          gross: acc.gross + r.grossSalary,
          empIns: acc.empIns + r.bhxhEmp + r.bhytEmp + r.bhtnEmp,
          coIns: acc.coIns + r.bhxhCo + r.bhytCo + r.bhtnCo + r.kpcdCo,
          pit: acc.pit + r.pitTax,
          net: acc.net + r.netSalary,
        }),
        { gross: 0, empIns: 0, coIns: 0, pit: 0, net: 0 }
      )
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-fuchsia-100 p-2 text-fuchsia-700">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              Phân hệ Tiền lương, Bảo hiểm (BHXH/BHYT/BHTN) & Thuế TNCN
            </h2>
            <p className="text-[12px] text-gray-500">
              Tự động áp trần đóng BHXH (46,8tr), phân bổ chi phí BH theo bộ phận (6411/6421), chỉnh ngày công trực tiếp & tính thuế TNCN 7 bậc
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={newMonth}
            onChange={(e) => setNewMonth(e.target.value)}
            className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[12.5px] font-semibold"
          />
          <button
            onClick={() => void handleCreate()}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16]"
          >
            <Plus className="h-4 w-4" /> Lập bảng lương tháng
          </button>
        </div>
      </div>

      <ModuleBlueprintBar
        stepBadge="PHÂN HỆ 6/8 • TIỀN LƯƠNG"
        sourceDocs="Bảng chấm công tháng, Hợp đồng lao động, Bảng tính thuế TNCN"
        accountsTouched="334, 338 (3382/3383/3384/3386), 3335, 6411, 6421"
        targetReport="Bảng lương chi tiết nhân viên & Chi phí nhân sự Sổ cái"
        flowTitle="Dòng nghiệp vụ Tiền lương"
        onNavigate={onNavigate}
        flowSteps={[
          { label: 'Chấm công tháng', sublabel: 'Chỉnh ngày công', module: 'payroll', active: true },
          { label: 'Tính lương & Trích BH/TNCN', sublabel: '6411/6421 → 334, 338', module: 'payroll', active: true },
          { label: 'Chi trả lương nhân viên', sublabel: 'Quỹ / NH (334/1121)', module: 'bank', onClick: () => onCreateVoucher?.('BANK_PAYMENT') },
          { label: 'Nộp BHXH & Thuế TNCN', sublabel: '338, 3335 / 1121', module: 'bank', onClick: () => onCreateVoucher?.('BANK_PAYMENT') },
        ]}
      />

      {/* Sheet selector tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {payrollSheets.map((s) => (
          <button
            key={s.id}
            onClick={() => setSelectedId(s.id)}
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[12.5px] font-semibold transition ${
              activeSheet?.id === s.id
                ? 'border-[#2ca01c] bg-emerald-50 text-[#2ca01c]'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <span>Tháng {s.month}</span>
            {s.posted ? (
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-700">
                Đã hạch toán
              </span>
            ) : (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-700">
                Chưa hạch toán
              </span>
            )}
          </button>
        ))}
      </div>

      {activeSheet && totals && (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-[11px] text-gray-500">Tổng lương Gross</div>
              <div className="mt-1 text-[16px] font-bold text-gray-900 num">{formatVND(totals.gross)} ₫</div>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-[11px] text-gray-500">BH DN đóng (23.5% vào 6411/6421)</div>
              <div className="mt-1 text-[16px] font-bold text-indigo-700 num">{formatVND(totals.coIns)} ₫</div>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-[11px] text-gray-500">BH trừ lương NLĐ (10.5%)</div>
              <div className="mt-1 text-[16px] font-bold text-amber-700 num">{formatVND(totals.empIns)} ₫</div>
            </div>
            <div className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-[11px] text-gray-500">Thuế TNCN khấu trừ (3335)</div>
              <div className="mt-1 text-[16px] font-bold text-rose-600 num">{formatVND(totals.pit)} ₫</div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="text-[11px] font-semibold text-emerald-800">Tổng thực lĩnh (Net)</div>
              <div className="mt-1 text-[16px] font-bold text-[#2ca01c] num">{formatVND(totals.net)} ₫</div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5">
            <div className="text-[13px] font-bold text-gray-800">
              Bảng thanh toán tiền lương tháng {activeSheet.month} ({activeSheet.rows.length} nhân viên)
              {!activeSheet.posted && (
                <span className="ml-2 text-[11.5px] font-normal text-gray-500">
                  (Có thể chỉnh trực tiếp số ngày công trước khi hạch toán)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {!activeSheet.posted ? (
                <>
                  <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-gray-600">
                    <input
                      type="checkbox"
                      checked={payImmediately}
                      onChange={(e) => setPayImmediately(e.target.checked)}
                      className="accent-[#2ca01c]"
                    />
                    Chi lương ngay qua TK 1121
                  </label>
                  <button
                    onClick={() => void postPayrollSheet(activeSheet.id, payImmediately)}
                    className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3.5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#248a16]"
                  >
                    <Send className="h-3.5 w-3.5" /> Hạch toán lương vào Sổ cái
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Xóa bảng lương tháng ${activeSheet.month}?`)) {
                        void deletePayrollSheet(activeSheet.id);
                      }
                    }}
                    className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                    title="Xóa bảng lương nháp"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-[12px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" /> Đã hạch toán chi phí lương & bảo hiểm vào Sổ cái
                </span>
              )}
            </div>
          </div>

          {/* Payroll Table */}
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead className="bg-[#f3f5f8] text-[11px] font-semibold uppercase text-gray-600">
                <tr className="border-b border-gray-200">
                  <th className="px-3 py-2.5">Mã NV</th>
                  <th className="px-3 py-2.5">Họ và tên</th>
                  <th className="px-3 py-2.5">Bộ phận / TK</th>
                  <th className="px-3 py-2.5 text-center">Công</th>
                  <th className="px-3 py-2.5 text-right">Lương Gross</th>
                  <th className="px-3 py-2.5 text-right">BH NLĐ (10.5%)</th>
                  <th className="px-3 py-2.5 text-right">BH DN (23.5%)</th>
                  <th className="px-3 py-2.5 text-center">NPT</th>
                  <th className="px-3 py-2.5 text-right">Thuế TNCN</th>
                  <th className="px-3 py-2.5 text-right">Thực lĩnh (Net)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {activeSheet.rows.map((r) => (
                  <tr key={r.employeeId} className="hover:bg-gray-50">
                    <td className="px-3 py-2 font-mono font-semibold text-[#0075c0]">{r.employeeCode}</td>
                    <td className="px-3 py-2 font-medium text-gray-900">{r.employeeName}</td>
                    <td className="px-3 py-2 text-gray-600">
                      {r.department}{' '}
                      <span className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[10.5px]">
                        {r.expenseAccount}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-center num">
                      {activeSheet.posted ? (
                        `${r.workDays}/${r.standardDays}`
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={31}
                            value={r.workDays}
                            onChange={(e) =>
                              void handleWorkDaysChange(
                                r.employeeId,
                                parseSafeNonNegativeNumber(e.target.value, 0)
                              )
                            }
                            className="w-12 rounded border border-gray-300 px-1.5 py-0.5 text-center text-[12px]"
                          />
                          <span className="text-gray-400">/{r.standardDays}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold num">{formatVND(r.grossSalary)}</td>
                    <td className="px-3 py-2 text-right text-amber-700 num">
                      {formatVND(r.bhxhEmp + r.bhytEmp + r.bhtnEmp)}
                    </td>
                    <td className="px-3 py-2 text-right text-indigo-700 num">
                      {formatVND(r.bhxhCo + r.bhytCo + r.bhtnCo + r.kpcdCo)}
                    </td>
                    <td className="px-3 py-2 text-center num">{r.dependents}</td>
                    <td className="px-3 py-2 text-right text-rose-600 num">{formatVND(r.pitTax)}</td>
                    <td className="px-3 py-2 text-right font-bold text-[#2ca01c] num">
                      {formatVND(r.netSalary)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-gray-200 bg-[#f8f9fb] font-bold">
                <tr>
                  <td colSpan={4} className="px-3 py-2.5 text-right">
                    Tổng cộng bảng lương:
                  </td>
                  <td className="px-3 py-2.5 text-right num">{formatVND(totals.gross)}</td>
                  <td className="px-3 py-2.5 text-right text-amber-700 num">{formatVND(totals.empIns)}</td>
                  <td className="px-3 py-2.5 text-right text-indigo-700 num">{formatVND(totals.coIns)}</td>
                  <td></td>
                  <td className="px-3 py-2.5 text-right text-rose-600 num">{formatVND(totals.pit)}</td>
                  <td className="px-3 py-2.5 text-right text-[#2ca01c] num">{formatVND(totals.net)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
