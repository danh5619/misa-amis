import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Plus,
  RefreshCw,
  Lock,
  Unlock,
  ArrowRight,
  FileCheck2,
  CheckCircle,
  PauseCircle,
  Paperclip,
  Edit3,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import {
  computeCrossReconciliation,
  computeEmployeeAdvances,
  generateClosingLines,
} from '../engine/accountingEngine';
import { VoucherTable } from '../components/VoucherTable';
import { ModuleBlueprintBar } from '../components/ModuleBlueprintBar';
import { formatDateVN, formatVND, todayISO } from '../utils/format';
import type { ModuleKey, Voucher, VoucherType } from '../types/accounting';

interface GeneralModuleProps {
  onNavigate?: (m: ModuleKey) => void;
  onCreateVoucher: (type: VoucherType) => void;
  onEditVoucher: (v: Voucher) => void;
  onOpenAdvanceSettlement: (employeeId?: string) => void;
}

export const GeneralModule: React.FC<GeneralModuleProps> = ({
  onNavigate,
  onCreateVoucher,
  onEditVoucher,
  onOpenAdvanceSettlement,
}) => {
  const {
    company,
    accounts,
    partners,
    inventoryItems,
    vouchers,
    deleteVoucher,
    toggleVoucherStatus,
    postClosingEntry,
    updateCompany,
  } = useAccounting();

  const [tab, setTab] = useState<'vouchers' | 'advances' | 'closing' | 'reconcile'>('vouchers');
  const fiscalYear = company?.fiscalYear ?? 2026;
  const [closingDate, setClosingDate] = useState(`${fiscalYear}-12-31`);
  const [lockDate, setLockDate] = useState(company?.lockedUntil ?? `${fiscalYear}-01-31`);

  useEffect(() => {
    setClosingDate(`${fiscalYear}-12-31`);
  }, [fiscalYear]);

  useEffect(() => {
    if (company?.lockedUntil) {
      setLockDate(company.lockedUntil);
    }
  }, [company?.lockedUntil]);

  const closingPreview = useMemo(
    () => generateClosingLines(accounts, vouchers, closingDate),
    [accounts, vouchers, closingDate]
  );

  const empAdvances = useMemo(
    () => computeEmployeeAdvances(partners, vouchers),
    [partners, vouchers]
  );

  const settlementVouchers = useMemo(
    () => vouchers.filter((v) => v.voucherType === 'ADVANCE_SETTLEMENT'),
    [vouchers]
  );

  const recon = useMemo(
    () =>
      computeCrossReconciliation(
        accounts,
        partners,
        inventoryItems,
        vouchers,
        company?.costingMethod ?? 'BQGQ'
      ),
    [accounts, partners, inventoryItems, vouchers, company?.costingMethod]
  );

  const handleLockToggle = async () => {
    if (!company) return;
    if (company.lockedUntil) {
      await updateCompany({ ...company, lockedUntil: undefined });
    } else {
      const targetLock = lockDate || todayISO();
      const lockCheck = computeCrossReconciliation(
        accounts,
        partners,
        inventoryItems,
        vouchers,
        company.costingMethod ?? 'BQGQ',
        targetLock
      );
      if (!lockCheck.allPassed) {
        const issues: string[] = [];
        if (lockCheck.errorCount > 0) issues.push(`${lockCheck.errorCount} lỗi nghiêm trọng`);
        if (lockCheck.warningCount > 0) issues.push(`${lockCheck.warningCount} chênh lệch đối chiếu`);
        if (lockCheck.draftVoucherCount > 0)
          issues.push(`${lockCheck.draftVoucherCount} chứng từ nháp chưa ghi sổ`);
        const ok = window.confirm(
          `⚠️ Đối chiếu chéo trước khi khóa sổ đến ${formatDateVN(targetLock)} phát hiện: ${issues.join(', ')}.\n\nTheo nguyên tắc kế toán, nên kiểm tra tab "Đối chiếu chéo & Khóa sổ" trước khi khóa.\nBạn vẫn muốn khóa sổ ngay?`
        );
        if (!ok) {
          setTab('reconcile');
          return;
        }
      }
      await updateCompany({ ...company, lockedUntil: targetLock });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-violet-100 p-2 text-violet-700">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              Phân hệ Tổng hợp — Chứng từ khác, Quyết toán tạm ứng & Kết chuyển
            </h2>
            <p className="text-[12px] text-gray-500">
              Quản lý chứng từ nghiệp vụ khác, Quyết toán tạm ứng công tác (Cùng kỳ / Khác kỳ + Hóa đơn/Bill + Ghi sổ hoàn ứng) & Kết chuyển 911
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onOpenAdvanceSettlement()}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16]"
          >
            <FileCheck2 className="h-4 w-4" /> Quyết toán tạm ứng (QTTU)
          </button>
          <button
            onClick={() => onCreateVoucher('GENERAL')}
            className="flex items-center gap-1.5 rounded-md border border-[#2ca01c] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#2ca01c] hover:bg-emerald-50"
          >
            <Plus className="h-4 w-4" /> Chứng từ nghiệp vụ khác (NVK)
          </button>
        </div>
      </div>

      <ModuleBlueprintBar
        stepBadge="BƯỚC 3 & 4 • SỔ CÁI HỘI TỤ, CUỐI KỲ & ĐỐI CHIẾU"
        sourceDocs="Chứng từ NVK, Quyết toán tạm ứng (QTTU), Bút toán kết chuyển 911"
        accountsTouched="Toàn hệ thống Sổ cái (141, 335, 911, 4212)"
        targetReport="Bảng Cân đối phát sinh, Đối chiếu 6 sổ & Khóa sổ kỳ kế toán"
        flowTitle="Chu trình 4 bước làm cuối kỳ đúng trình tự"
        onNavigate={onNavigate}
        flowSteps={[
          { label: 'Khấu hao TSCĐ & Phân bổ CCDC', sublabel: 'Tài sản', module: 'assets' },
          { label: 'Tính giá vốn & Giá thành', sublabel: 'Kho / Giá thành', module: 'costing' },
          { label: 'Kết chuyển lãi lỗ 911', sublabel: 'Tổng hợp', module: 'general', active: tab === 'closing', onClick: () => setTab('closing') },
          { label: 'Đối chiếu chéo 6 sổ & Khóa sổ', sublabel: 'Bắt buộc', module: 'general', active: tab === 'reconcile', onClick: () => setTab('reconcile') },
        ]}
      />

      {/* Period Lock Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-[12.5px]">
        <div className="flex items-center gap-2">
          {company?.lockedUntil ? (
            <Lock className="h-4 w-4 text-rose-600" />
          ) : (
            <Unlock className="h-4 w-4 text-emerald-600" />
          )}
          <span className="font-semibold text-gray-800">Khóa sổ kỳ kế toán:</span>
          {company?.lockedUntil ? (
            <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
              Đang khóa đến hết ngày {company.lockedUntil}
            </span>
          ) : (
            <span className="text-gray-500">Chưa khóa sổ (cho phép thêm/sửa/xóa tự do)</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!company?.lockedUntil && (
            <input
              type="date"
              value={lockDate}
              onChange={(e) => setLockDate(e.target.value)}
              className="rounded border border-gray-300 px-2 py-1 text-[12px]"
            />
          )}
          <button
            onClick={() => void handleLockToggle()}
            className={`rounded-md px-3 py-1 text-[12px] font-semibold ${
              company?.lockedUntil
                ? 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                : 'bg-gray-800 text-white hover:bg-gray-900'
            }`}
          >
            {company?.lockedUntil ? 'Bỏ khóa sổ' : 'Khóa sổ ngay'}
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1 border-b border-gray-200">
        <button
          onClick={() => setTab('vouchers')}
          className={`border-b-2 px-4 py-2 text-[13px] font-semibold ${
            tab === 'vouchers'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Tất cả chứng từ ({vouchers.length})
        </button>
        <button
          onClick={() => setTab('advances')}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-[13px] font-semibold ${
            tab === 'advances'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          Quyết toán tạm ứng & Công tác phí ({settlementVouchers.length})
        </button>
        <button
          onClick={() => setTab('closing')}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-[13px] font-semibold ${
            tab === 'closing'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Kết chuyển lãi lỗ cuối kỳ ({closingPreview.lines.length} bút toán chờ)
        </button>
        <button
          onClick={() => setTab('reconcile')}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-[13px] font-semibold ${
            tab === 'reconcile'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Đối chiếu chéo 6 sổ trước khóa sổ
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              recon.errorCount > 0
                ? 'bg-rose-100 text-rose-700'
                : recon.warningCount > 0 || recon.draftVoucherCount > 0
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {recon.errorCount > 0
              ? `${recon.errorCount} lỗi`
              : recon.warningCount > 0
                ? `${recon.warningCount} lưu ý`
                : 'Khớp'}
          </span>
        </button>
      </div>

      {tab === 'vouchers' && (
        <VoucherTable
          vouchers={vouchers}
          onEdit={onEditVoucher}
          onDelete={deleteVoucher}
          onToggleStatus={toggleVoucherStatus}
          showTypeFilter
        />
      )}

      {tab === 'advances' && (
        <div className="space-y-4">
          {/* Employee TK 141 & 335 Tracker */}
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-[#f8f9fb] px-4 py-3">
              <div>
                <h3 className="text-[14px] font-bold text-gray-900">
                  Theo dõi Tạm ứng (TK 141) & Chi phí công tác trích trước chờ HĐ (TK 335) theo Nhân viên
                </h3>
                <p className="text-[11.5px] text-gray-500">
                  Khi nhân viên hoàn ứng & kế toán bấm <strong>Ghi sổ</strong> chứng từ Quyết toán tạm ứng, số dư TK 141 & TK 335 sẽ tự động triệt tiêu về 0.
                </p>
              </div>
              <button
                onClick={() => onCreateVoucher('CASH_PAYMENT')}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 hover:bg-gray-50"
              >
                + Chi tạm ứng mới (PC)
              </button>
            </div>
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
                <tr className="border-b border-gray-200">
                  <th className="px-3.5 py-2.5">Mã NV</th>
                  <th className="px-3.5 py-2.5">Họ và tên</th>
                  <th className="px-3.5 py-2.5">Bộ phận</th>
                  <th className="px-3.5 py-2.5 text-right">Đã tạm ứng (Nợ 141)</th>
                  <th className="px-3.5 py-2.5 text-right">Đã quyết toán/hoàn (Có 141)</th>
                  <th className="px-3.5 py-2.5 text-right">Còn phải quyết toán (Dư 141)</th>
                  <th className="px-3.5 py-2.5 text-right">Trích trước chờ HĐ (TK 335)</th>
                  <th className="px-3.5 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {empAdvances.map((e) => (
                  <tr key={e.employeeId} className="hover:bg-gray-50">
                    <td className="px-3.5 py-2 font-mono font-bold text-[#0075c0]">{e.employeeCode}</td>
                    <td className="px-3.5 py-2 font-medium text-gray-900">{e.employeeName}</td>
                    <td className="px-3.5 py-2 text-gray-600">{e.department}</td>
                    <td className="px-3.5 py-2 text-right num">{formatVND(e.totalAdvanced)}</td>
                    <td className="px-3.5 py-2 text-right text-emerald-700 num">
                      {formatVND(e.totalSettled)}
                    </td>
                    <td
                      className={`px-3.5 py-2 text-right font-bold num ${
                        e.remainingAdvance > 0 ? 'text-orange-600' : 'text-emerald-700'
                      }`}
                    >
                      {e.remainingAdvance === 0 ? '0 (Đã tất toán)' : formatVND(e.remainingAdvance)}
                    </td>
                    <td className="px-3.5 py-2 text-right font-semibold text-purple-700 num">
                      {e.accruedUnsettled335 > 0 ? formatVND(e.accruedUnsettled335) : '—'}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      <button
                        onClick={() => onOpenAdvanceSettlement(e.employeeId)}
                        className="rounded bg-emerald-50 px-2.5 py-1 text-[11.5px] font-semibold text-[#2ca01c] ring-1 ring-emerald-200 hover:bg-emerald-100"
                      >
                        Quyết toán TU
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* List of Advance Settlement Vouchers with 1-click Ghi sổ / Bỏ ghi */}
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-gray-200 bg-[#f8f9fb] px-4 py-3">
              <h3 className="text-[14px] font-bold text-gray-900">
                Danh sách Chứng từ Quyết toán tạm ứng (QTTU) — Kiểm tra Hóa đơn/Bill & Ghi sổ hoàn ứng
              </h3>
            </div>
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
                <tr className="border-b border-gray-200">
                  <th className="px-3 py-2.5">Ngày HT</th>
                  <th className="px-3 py-2.5">Số CT</th>
                  <th className="px-3 py-2.5">Nhân viên & Diễn giải</th>
                  <th className="px-3 py-2.5">Loại kỳ</th>
                  <th className="px-3 py-2.5 text-center">HĐ / Bill</th>
                  <th className="px-3 py-2.5 text-right">Hoàn ứng / Chi thêm</th>
                  <th className="px-3 py-2.5 text-center">Trạng thái</th>
                  <th className="px-3 py-2.5 text-right">Ghi sổ / Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {settlementVouchers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-gray-400">
                      Chưa có chứng từ quyết toán tạm ứng nào.
                    </td>
                  </tr>
                ) : (
                  settlementVouchers.map((v) => {
                    const meta = v.advanceSettlement;
                    const modeLabel =
                      meta?.periodMode === 'SAME_PERIOD'
                        ? { text: 'Cùng kỳ', cls: 'bg-emerald-100 text-emerald-800' }
                        : meta?.periodMode === 'CROSS_PERIOD_ACCRUAL'
                          ? { text: 'Khác kỳ (B1: 335)', cls: 'bg-purple-100 text-purple-800' }
                          : { text: 'Khác kỳ (B2: HĐ về)', cls: 'bg-blue-100 text-blue-800' };

                    return (
                      <tr
                        key={v.id}
                        className={`hover:bg-emerald-50/40 ${
                          v.status === 'DRAFT' ? 'bg-amber-50/50' : ''
                        }`}
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 num">{formatDateVN(v.postedDate)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <button
                            onClick={() => onEditVoucher(v)}
                            className="font-mono font-bold text-[#0075c0] hover:underline"
                          >
                            {v.voucherNo}
                          </button>
                        </td>
                        <td className="max-w-sm px-3 py-2.5">
                          <div className="font-semibold text-gray-900">{v.partnerName || '—'}</div>
                          <div className="truncate text-[11.5px] text-gray-600" title={v.description}>
                            {v.description}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${modeLabel.cls}`}>
                            {modeLabel.text}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center">
                          <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                            <Paperclip className="h-3 w-3" /> {v.attachments?.length ?? 0}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right num">
                          {meta && meta.refundAmount > 0 ? (
                            <span className="font-semibold text-emerald-700">
                              Hoàn ứng: {formatVND(meta.refundAmount)}
                            </span>
                          ) : meta && meta.additionalPayAmount > 0 ? (
                            <span className="font-semibold text-orange-700">
                              Chi thêm: {formatVND(meta.additionalPayAmount)}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center">
                          {v.status === 'POSTED' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle className="h-3 w-3" /> Đã ghi sổ
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              <PauseCircle className="h-3 w-3" /> Chờ ghi sổ
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => void toggleVoucherStatus(v.id)}
                              className={`rounded px-2.5 py-1 text-[11.5px] font-semibold ${
                                v.status === 'DRAFT'
                                  ? 'bg-[#2ca01c] text-white hover:bg-[#248a16]'
                                  : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                              }`}
                            >
                              {v.status === 'DRAFT' ? 'Ghi sổ ngay' : 'Bỏ ghi'}
                            </button>
                            <button
                              onClick={() => onEditVoucher(v)}
                              className="rounded p-1 text-blue-600 hover:bg-blue-50"
                              title="Xem chi tiết / Hóa đơn đính kèm"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(`Xóa chứng từ ${v.voucherNo}?`)) {
                                  void deleteVoucher(v.id);
                                }
                              }}
                              className="rounded p-1 text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'closing' && (
        <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[14.5px] font-bold text-gray-900">
                Xem trước bút toán Kết chuyển xác định KQKD (TK 5xx, 6xx, 7xx, 8xx → 911 → 4212)
              </h3>
              <p className="text-[12px] text-gray-500">
                Sau khi ghi sổ kết chuyển, toàn bộ tài khoản loại 5, 6, 7, 8, 9 có số dư bằng 0 và lãi/lỗ chuyển sang TK 4212.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[12px] font-medium text-gray-600">Đến ngày:</label>
              <input
                type="date"
                value={closingDate}
                onChange={(e) => setClosingDate(e.target.value)}
                className="rounded border border-gray-300 px-2.5 py-1.5 text-[12.5px]"
              />
              <button
                onClick={() => void postClosingEntry(closingDate)}
                disabled={closingPreview.lines.length === 0}
                className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4" /> Thực hiện Kết chuyển
              </button>
            </div>
          </div>

          {closingPreview.lines.length === 0 ? (
            <div className="rounded-lg bg-emerald-50 p-6 text-center text-[13px] text-emerald-800">
              Tất cả các tài khoản doanh thu và chi phí đến ngày <strong>{closingDate}</strong> đã được kết chuyển hết về 0!
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Diễn giải bút toán kết chuyển</th>
                    <th className="px-3 py-2 text-center">Bút toán Nợ → Có</th>
                    <th className="px-3 py-2 text-right">Số tiền (VNĐ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {closingPreview.lines.map((l, idx) => (
                    <tr key={l.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 text-gray-400">{idx + 1}</td>
                      <td className="px-3 py-2 font-medium text-gray-800">{l.description}</td>
                      <td className="px-3 py-2 text-center font-mono">
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-700">
                          Nợ {l.debitAccount}
                        </span>
                        <ArrowRight className="mx-1 inline h-3.5 w-3.5 text-gray-400" />
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700">
                          Có {l.creditAccount}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold num">{formatVND(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-emerald-50/70 font-bold">
                  <tr>
                    <td colSpan={3} className="px-3 py-2.5 text-right text-emerald-900">
                      Lợi nhuận kế toán sau kết chuyển (TK 4212):
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right num ${
                        closingPreview.netProfit >= 0 ? 'text-[#2ca01c]' : 'text-rose-600'
                      }`}
                    >
                      {formatVND(closingPreview.netProfit)} ₫
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'reconcile' && (
        <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-bold text-gray-900">
                Kiểm soát bắt buộc trước khóa sổ: Đối chiếu chéo Sổ chi tiết ↔ Sổ cái tổng hợp
              </h3>
              <p className="text-[12px] text-gray-500">
                Đảm bảo 6 phân hệ chi tiết (Cân đối CĐPS/B01, Quỹ 111, Ngân hàng 112, Công nợ 131/331, Kho 15x, Thuế GTGT 133/3331) khớp tuyệt đối với Sổ cái.
              </p>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold ${
                recon.allPassed
                  ? 'bg-emerald-100 text-emerald-800'
                  : recon.errorCount > 0
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-amber-100 text-amber-900'
              }`}
            >
              {recon.allPassed ? (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Sẵn sàng khóa sổ kỳ kế toán!
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4" /> Còn {recon.errorCount} lỗi &{' '}
                  {recon.warningCount} lưu ý ({recon.draftVoucherCount} chứng từ nháp)
                </>
              )}
            </div>
          </div>

          {recon.draftVoucherCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-950">
              <span>
                <strong>Lưu ý:</strong> Hiện có <strong>{recon.draftVoucherCount}</strong> chứng từ đang ở trạng thái <strong>Chờ ghi sổ (DRAFT)</strong> nên chưa lên Sổ cái & Báo cáo tài chính.
              </span>
              <button
                onClick={() => setTab('vouchers')}
                className="rounded bg-amber-600 px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-amber-700"
              >
                Xem & Ghi sổ chứng từ →
              </button>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
                <tr>
                  <th className="px-3 py-2.5">Hạng mục đối chiếu</th>
                  <th className="px-3 py-2.5">TK liên quan</th>
                  <th className="px-3 py-2.5 text-right">Sổ chi tiết / Bảng kê</th>
                  <th className="px-3 py-2.5 text-right">Sổ cái tổng hợp</th>
                  <th className="px-3 py-2.5 text-right">Chênh lệch</th>
                  <th className="px-3 py-2.5 text-center">Kết quả</th>
                  <th className="px-3 py-2.5 text-right">Xử lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recon.checks.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-gray-900">{c.name}</div>
                      <div className="mt-0.5 text-[11.5px] text-gray-500">{c.detail}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11.5px] text-[#0075c0]">
                      {c.accounts}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold num">
                      {formatVND(c.subLedgerValue)} ₫
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold num">
                      {formatVND(c.generalLedgerValue)} ₫
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-2.5 text-right font-bold num ${
                        c.difference > 10 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatVND(c.difference)} ₫
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      {c.status === 'OK' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Khớp 100%
                        </span>
                      )}
                      {c.status === 'WARNING' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          <AlertTriangle className="h-3 w-3" /> Cần rà soát
                        </span>
                      )}
                      {c.status === 'ERROR' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          <XCircle className="h-3 w-3" /> Lỗi nghiêm trọng
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      {onNavigate && (
                        <button
                          onClick={() => onNavigate(c.targetModule)}
                          className="rounded border border-gray-300 bg-white px-2 py-1 text-[11.5px] font-semibold text-gray-700 hover:border-[#2ca01c] hover:text-[#2ca01c]"
                        >
                          Mở phân hệ →
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
