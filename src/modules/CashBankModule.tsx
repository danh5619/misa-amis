import React, { useMemo, useState } from 'react';
import { Plus, Wallet, Landmark, BookOpen, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { computeGeneralLedger } from '../engine/accountingEngine';
import { VoucherTable } from '../components/VoucherTable';
import { ModuleBlueprintBar } from '../components/ModuleBlueprintBar';
import { formatDateVN, formatVND } from '../utils/format';
import type { ModuleKey, Voucher, VoucherType } from '../types/accounting';

interface CashBankModuleProps {
  mode: 'cash' | 'bank';
  onNavigate?: (m: ModuleKey) => void;
  onCreateVoucher: (type: VoucherType) => void;
  onEditVoucher: (v: Voucher) => void;
}

export const CashBankModule: React.FC<CashBankModuleProps> = ({
  mode,
  onNavigate,
  onCreateVoucher,
  onEditVoucher,
}) => {
  const { accounts, bankAccounts, vouchers, deleteVoucher, toggleVoucherStatus } = useAccounting();
  const [tab, setTab] = useState<'vouchers' | 'ledger'>('vouchers');

  const isCash = mode === 'cash';
  const accountCode = isCash ? '111' : '112';

  const moduleVouchers = useMemo(() => {
    return vouchers.filter((v) => {
      if (isCash) {
        return (
          v.voucherType === 'CASH_RECEIPT' ||
          v.voucherType === 'CASH_PAYMENT' ||
          v.lines.some((l) => l.debitAccount.startsWith('111') || l.creditAccount.startsWith('111'))
        );
      }
      return (
        v.voucherType === 'BANK_RECEIPT' ||
        v.voucherType === 'BANK_PAYMENT' ||
        v.lines.some((l) => l.debitAccount.startsWith('112') || l.creditAccount.startsWith('112'))
      );
    });
  }, [vouchers, isCash]);

  const ledger = useMemo(
    () => computeGeneralLedger(accountCode, accounts, vouchers),
    [accountCode, accounts, vouchers]
  );

  const openingBal = ledger.openingDebit - ledger.openingCredit;
  const closingBal = ledger.closingDebit - ledger.closingCredit;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-emerald-100 p-2 text-[#2ca01c]">
            {isCash ? <Wallet className="h-5 w-5" /> : <Landmark className="h-5 w-5" />}
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              {isCash ? 'Phân hệ Tiền mặt (TK 111)' : 'Phân hệ Tiền gửi không kỳ hạn (TK 112 — TT99)'}
            </h2>
            <p className="text-[12px] text-gray-500">
              {isCash
                ? 'Quản lý Phiếu thu, Phiếu chi và Sổ quỹ tiền mặt tại đơn vị'
                : 'Lưu ý TT99/2025: TK 112 đổi tên thành "Tiền gửi không kỳ hạn"; tiền gửi có kỳ hạn hạch toán riêng TK 1281'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onCreateVoucher(isCash ? 'CASH_RECEIPT' : 'BANK_RECEIPT')}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16]"
          >
            <Plus className="h-4 w-4" />
            {isCash ? 'Lập Phiếu thu (PT)' : 'Thu tiền gửi / Báo Có (BC)'}
          </button>
          <button
            onClick={() => onCreateVoucher(isCash ? 'CASH_PAYMENT' : 'BANK_PAYMENT')}
            className="flex items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 text-[13px] font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Plus className="h-4 w-4" />
            {isCash ? 'Lập Phiếu chi (PC)' : 'Chi tiền gửi / Báo Nợ (BN)'}
          </button>
        </div>
      </div>

      <ModuleBlueprintBar
        stepBadge="PHÂN HỆ 4/8 • QUỸ & NGÂN HÀNG"
        sourceDocs={isCash ? 'Phiếu thu (PT), Phiếu chi (PC)' : 'Giấy báo Có (BC), Giấy báo Nợ / Ủy nhiệm chi (BN)'}
        accountsTouched={isCash ? '1111, 1112 (đối ứng 131, 331, 141, 1121)' : '1121, 1122 (đối ứng 131, 331, 333, 332, 1111)'}
        targetReport={isCash ? 'Sổ quỹ tiền mặt & Lưu chuyển tiền tệ B03-DN' : 'Sổ tiền gửi ngân hàng & Lưu chuyển tiền tệ B03-DN'}
        onNavigate={onNavigate}
        flowTitle="Liên kết thanh toán"
        flowSteps={[
          { label: 'Chứng từ Mua / Bán có HĐ', sublabel: '331 / 131', module: 'purchase' },
          { label: isCash ? 'Thu / Chi tại Quỹ' : 'Báo Có / Báo Nợ NH', sublabel: isCash ? 'TK 111' : 'TK 112', module: isCash ? 'cash' : 'bank', active: true },
          { label: 'Đối chiếu Quỹ/NH ↔ Sổ cái', sublabel: 'Cuối kỳ', module: 'general' },
        ]}
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">Số dư đầu kỳ</div>
          <div className="mt-1 text-[17px] font-bold text-gray-900 num">{formatVND(openingBal)} ₫</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="flex items-center gap-1 text-[11.5px] font-medium text-emerald-700">
            <ArrowDownCircle className="h-3.5 w-3.5" /> Tổng thu trong kỳ (PS Nợ)
          </div>
          <div className="mt-1 text-[17px] font-bold text-emerald-700 num">
            +{formatVND(ledger.totalDebit)} ₫
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="flex items-center gap-1 text-[11.5px] font-medium text-rose-700">
            <ArrowUpCircle className="h-3.5 w-3.5" /> Tổng chi trong kỳ (PS Có)
          </div>
          <div className="mt-1 text-[17px] font-bold text-rose-600 num">
            -{formatVND(ledger.totalCredit)} ₫
          </div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="text-[11.5px] font-semibold text-emerald-800">Tồn quỹ hiện tại</div>
          <div className="mt-1 text-[18px] font-bold text-[#2ca01c] num">{formatVND(closingBal)} ₫</div>
        </div>
      </div>

      {/* Bank accounts bar (for bank mode) */}
      {!isCash && bankAccounts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {bankAccounts.map((b) => (
            <div
              key={b.id}
              className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-[12px]"
            >
              <Landmark className="h-4 w-4 text-blue-600" />
              <span className="font-bold text-blue-900">{b.bankName}</span>
              <span className="font-mono text-blue-700">{b.accountNumber}</span>
              <span className="text-gray-500">({b.branch})</span>
            </div>
          ))}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        <button
          onClick={() => setTab('vouchers')}
          className={`border-b-2 px-4 py-2 text-[13px] font-semibold transition ${
            tab === 'vouchers'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Danh sách Thu / Chi ({moduleVouchers.length})
        </button>
        <button
          onClick={() => setTab('ledger')}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-[13px] font-semibold transition ${
            tab === 'ledger'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          {isCash ? 'Sổ quỹ tiền mặt (S07-DN)' : 'Sổ tiền gửi không kỳ hạn (S08-DN)'}
        </button>
      </div>

      {tab === 'vouchers' ? (
        <VoucherTable
          vouchers={moduleVouchers}
          onEdit={onEditVoucher}
          onDelete={deleteVoucher}
          onToggleStatus={toggleVoucherStatus}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
              <tr className="border-b border-gray-200">
                <th className="px-3.5 py-2.5">Ngày ghi sổ</th>
                <th className="px-3.5 py-2.5">Số CT</th>
                <th className="px-3.5 py-2.5">Diễn giải</th>
                <th className="px-3.5 py-2.5 text-center">TK đối ứng</th>
                <th className="px-3.5 py-2.5 text-right">Thu (Nợ {accountCode})</th>
                <th className="px-3.5 py-2.5 text-right">Chi (Có {accountCode})</th>
                <th className="px-3.5 py-2.5 text-right">Số tồn lũy kế</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              <tr className="bg-amber-50/50 font-semibold">
                <td colSpan={6} className="px-3.5 py-2 text-gray-700">
                  Số dư đầu kỳ
                </td>
                <td className="px-3.5 py-2 text-right num">{formatVND(openingBal)}</td>
              </tr>
              {ledger.entries.map((row, i) => {
                const srcVoucher = vouchers.find((v) => v.id === row.voucherId);
                return (
                  <tr key={`${row.voucherId}-${i}`} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-3.5 py-2 num">{formatDateVN(row.postedDate)}</td>
                    <td className="whitespace-nowrap px-3.5 py-2">
                      <button
                        onClick={() => srcVoucher && onEditVoucher(srcVoucher)}
                        className="font-mono font-semibold text-[#0075c0] hover:underline"
                      >
                        {row.voucherNo}
                      </button>
                    </td>
                  <td className="px-3.5 py-2 text-gray-800">{row.description}</td>
                  <td className="px-3.5 py-2 text-center font-mono text-gray-600">{row.contraAccount}</td>
                  <td className="px-3.5 py-2 text-right font-medium text-emerald-700 num">
                    {row.debit ? formatVND(row.debit) : '—'}
                  </td>
                  <td className="px-3.5 py-2 text-right font-medium text-rose-600 num">
                    {row.credit ? formatVND(row.credit) : '—'}
                  </td>
                    <td className="px-3.5 py-2 text-right font-semibold text-gray-900 num">
                      {formatVND(row.runningDebit - row.runningCredit)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t border-gray-200 bg-[#f8f9fb] font-bold">
              <tr>
                <td colSpan={4} className="px-3.5 py-2.5 text-right">
                  Cộng phát sinh & Số dư cuối kỳ:
                </td>
                <td className="px-3.5 py-2.5 text-right text-emerald-700 num">
                  {formatVND(ledger.totalDebit)}
                </td>
                <td className="px-3.5 py-2.5 text-right text-rose-600 num">
                  {formatVND(ledger.totalCredit)}
                </td>
                <td className="px-3.5 py-2.5 text-right text-[#2ca01c] num">{formatVND(closingBal)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};
