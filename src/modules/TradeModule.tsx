import React, { useMemo, useState } from 'react';
import { Plus, ShoppingCart, Receipt, Users } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { computePartnerDebt } from '../engine/accountingEngine';
import { VoucherTable } from '../components/VoucherTable';
import { formatVND } from '../utils/format';
import type { Voucher, VoucherType } from '../types/accounting';

interface TradeModuleProps {
  mode: 'purchase' | 'sales';
  onCreateVoucher: (type: VoucherType) => void;
  onEditVoucher: (v: Voucher) => void;
}

export const TradeModule: React.FC<TradeModuleProps> = ({
  mode,
  onCreateVoucher,
  onEditVoucher,
}) => {
  const { partners, vouchers, deleteVoucher, toggleVoucherStatus } = useAccounting();
  const [tab, setTab] = useState<'vouchers' | 'debt'>('vouchers');

  const isPurchase = mode === 'purchase';
  const accountPrefix = isPurchase ? '331' : '131';

  const moduleVouchers = useMemo(() => {
    return vouchers.filter((v) =>
      isPurchase
        ? v.voucherType === 'PURCHASE' ||
          v.lines.some((l) => l.debitAccount.startsWith('331') || l.creditAccount.startsWith('331'))
        : v.voucherType === 'SALE' ||
          v.lines.some((l) => l.debitAccount.startsWith('131') || l.creditAccount.startsWith('131'))
    );
  }, [vouchers, isPurchase]);

  const debtRows = useMemo(
    () => computePartnerDebt(partners, vouchers, accountPrefix),
    [partners, vouchers, accountPrefix]
  );

  const totalDebt = debtRows.reduce((s, r) => s + r.closingBalance, 0);
  const totalSalesOrPurchase = vouchers
    .filter((v) => v.status === 'POSTED' && v.voucherType === (isPurchase ? 'PURCHASE' : 'SALE'))
    .reduce(
      (sum, v) =>
        sum +
        v.lines
          .filter((l) =>
            isPurchase ? l.debitAccount.startsWith('15') : l.creditAccount.startsWith('511')
          )
          .reduce((s, l) => s + l.amount, 0),
      0
    );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`rounded-lg p-2 ${
              isPurchase ? 'bg-indigo-100 text-indigo-700' : 'bg-blue-100 text-blue-700'
            }`}
          >
            {isPurchase ? <ShoppingCart className="h-5 w-5" /> : <Receipt className="h-5 w-5" />}
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              {isPurchase ? 'Phân hệ Mua hàng & Công nợ Phải trả (TK 331)' : 'Phân hệ Bán hàng & Công nợ Phải thu (TK 131)'}
            </h2>
            <p className="text-[12px] text-gray-500">
              {isPurchase
                ? 'Hạch toán chứng từ mua hàng hóa/dịch vụ, hóa đơn GTGT đầu vào (TK 1331) và theo dõi nợ NCC'
                : 'Hạch toán bán hàng đồng thời Doanh thu (511), Thuế đầu ra (33311), Giá vốn (632/156) và công nợ KH'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onCreateVoucher(isPurchase ? 'PURCHASE' : 'SALE')}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16]"
          >
            <Plus className="h-4 w-4" />
            {isPurchase ? 'Lập Chứng từ mua hàng' : 'Lập Chứng từ bán hàng'}
          </button>
          <button
            onClick={() => onCreateVoucher(isPurchase ? 'BANK_PAYMENT' : 'BANK_RECEIPT')}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-[12.5px] font-medium text-gray-700 hover:bg-gray-50"
          >
            {isPurchase ? 'Trả tiền NCC (BN)' : 'Thu tiền KH (BC)'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">
            {isPurchase ? 'Tổng giá trị mua hàng nhập kho' : 'Tổng doanh thu bán hàng (511)'}
          </div>
          <div className="mt-1 text-[18px] font-bold text-gray-900 num">
            {formatVND(totalSalesOrPurchase)} ₫
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">
            {isPurchase ? 'Tổng nợ phải trả NCC hiện tại (331)' : 'Tổng nợ phải thu KH hiện tại (131)'}
          </div>
          <div
            className={`mt-1 text-[18px] font-bold num ${
              isPurchase ? 'text-orange-600' : 'text-blue-700'
            }`}
          >
            {formatVND(totalDebt)} ₫
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">
            {isPurchase ? 'Số nhà cung cấp đang theo dõi' : 'Số khách hàng đang theo dõi'}
          </div>
          <div className="mt-1 text-[18px] font-bold text-gray-900 num">{debtRows.length}</div>
        </div>
      </div>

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
          Chứng từ & Thanh toán ({moduleVouchers.length})
        </button>
        <button
          onClick={() => setTab('debt')}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-[13px] font-semibold transition ${
            tab === 'debt'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          {isPurchase ? 'Tổng hợp công nợ Phải trả (TK 331)' : 'Tổng hợp công nợ Phải thu (TK 131)'}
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
                <th className="px-3.5 py-2.5">Mã ĐT</th>
                <th className="px-3.5 py-2.5">{isPurchase ? 'Nhà cung cấp' : 'Khách hàng'}</th>
                <th className="px-3.5 py-2.5">MST</th>
                <th className="px-3.5 py-2.5 text-right">Nợ đầu kỳ</th>
                <th className="px-3.5 py-2.5 text-right">Phát sinh tăng</th>
                <th className="px-3.5 py-2.5 text-right">Đã thanh toán</th>
                <th className="px-3.5 py-2.5 text-right">Còn lại cuối kỳ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {debtRows.map((row) => (
                <tr key={row.partnerId} className="hover:bg-gray-50">
                  <td className="px-3.5 py-2.5 font-mono font-semibold text-gray-700">{row.partnerCode}</td>
                  <td className="px-3.5 py-2.5 font-medium text-gray-900">{row.partnerName}</td>
                  <td className="px-3.5 py-2.5 font-mono text-gray-500">{row.taxCode || '—'}</td>
                  <td className="px-3.5 py-2.5 text-right num">{formatVND(row.openingBalance)}</td>
                  <td className="px-3.5 py-2.5 text-right text-blue-700 num">
                    {formatVND(row.periodIncrease)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-emerald-700 num">
                    {formatVND(row.periodDecrease)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold text-gray-900 num">
                    {formatVND(row.closingBalance)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-gray-200 bg-[#f8f9fb] font-bold">
              <tr>
                <td colSpan={3} className="px-3.5 py-2.5 text-right">
                  Tổng công nợ:
                </td>
                <td className="px-3.5 py-2.5 text-right num">
                  {formatVND(debtRows.reduce((s, r) => s + r.openingBalance, 0))}
                </td>
                <td className="px-3.5 py-2.5 text-right num">
                  {formatVND(debtRows.reduce((s, r) => s + r.periodIncrease, 0))}
                </td>
                <td className="px-3.5 py-2.5 text-right num">
                  {formatVND(debtRows.reduce((s, r) => s + r.periodDecrease, 0))}
                </td>
                <td className="px-3.5 py-2.5 text-right text-[#2ca01c] num">{formatVND(totalDebt)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};
