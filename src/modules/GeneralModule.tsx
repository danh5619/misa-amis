import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Plus, RefreshCw, Lock, Unlock, ArrowRight } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { generateClosingLines } from '../engine/accountingEngine';
import { VoucherTable } from '../components/VoucherTable';
import { formatVND, todayISO } from '../utils/format';
import type { Voucher, VoucherType } from '../types/accounting';

interface GeneralModuleProps {
  onCreateVoucher: (type: VoucherType) => void;
  onEditVoucher: (v: Voucher) => void;
}

export const GeneralModule: React.FC<GeneralModuleProps> = ({
  onCreateVoucher,
  onEditVoucher,
}) => {
  const {
    company,
    accounts,
    vouchers,
    deleteVoucher,
    toggleVoucherStatus,
    postClosingEntry,
    updateCompany,
  } = useAccounting();

  const [tab, setTab] = useState<'vouchers' | 'closing'>('vouchers');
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

  const handleLockToggle = async () => {
    if (!company) return;
    if (company.lockedUntil) {
      await updateCompany({ ...company, lockedUntil: undefined });
    } else {
      await updateCompany({ ...company, lockedUntil: lockDate || todayISO() });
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
              Phân hệ Tổng hợp — Chứng từ nghiệp vụ khác & Kết chuyển cuối kỳ
            </h2>
            <p className="text-[12px] text-gray-500">
              Quản lý toàn bộ chứng từ, kết chuyển tự động doanh thu/chi phí qua TK 911 và khóa sổ kỳ kế toán
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onCreateVoucher('GENERAL')}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16]"
          >
            <Plus className="h-4 w-4" /> Lập Chứng từ nghiệp vụ khác (NVK)
          </button>
        </div>
      </div>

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
      <div className="flex gap-1 border-b border-gray-200">
        <button
          onClick={() => setTab('vouchers')}
          className={`border-b-2 px-4 py-2 text-[13px] font-semibold ${
            tab === 'vouchers'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Tất cả chứng từ trong hệ thống ({vouchers.length})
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
      </div>

      {tab === 'vouchers' ? (
        <VoucherTable
          vouchers={vouchers}
          onEdit={onEditVoucher}
          onDelete={deleteVoucher}
          onToggleStatus={toggleVoucherStatus}
          showTypeFilter
        />
      ) : (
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
    </div>
  );
};
