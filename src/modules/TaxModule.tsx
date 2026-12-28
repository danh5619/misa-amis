import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Calculator, CheckCircle2 } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { computeTrialBalance } from '../engine/accountingEngine';
import { formatDateVN, formatVND, generateId, getNextVoucherNo, todayISO } from '../utils/format';
import type { Voucher } from '../types/accounting';

export const TaxModule: React.FC = () => {
  const { accounts, vouchers, saveVoucher, notify } = useAccounting();
  const [tab, setTab] = useState<'declaration' | 'in' | 'out'>('declaration');

  const invoicesIn = useMemo(
    () =>
      vouchers
        .filter((v) => v.status === 'POSTED' && v.invoice?.direction === 'IN')
        .map((v) => ({ voucher: v, inv: v.invoice! })),
    [vouchers]
  );

  const invoicesOut = useMemo(
    () =>
      vouchers
        .filter((v) => v.status === 'POSTED' && v.invoice?.direction === 'OUT')
        .map((v) => ({ voucher: v, inv: v.invoice! })),
    [vouchers]
  );

  const tb = useMemo(() => computeTrialBalance(accounts, vouchers), [accounts, vouchers]);
  const byCode = useMemo(() => new Map(tb.rows.map((r) => [r.code, r])), [tb]);

  const inputVatBal = (byCode.get('133')?.closingDebit ?? 0) - (byCode.get('133')?.closingCredit ?? 0);
  const outputVatBal = (byCode.get('3331')?.closingCredit ?? 0) - (byCode.get('3331')?.closingDebit ?? 0);

  const goodsInTotal = invoicesIn.reduce((s, r) => s + r.inv.goodsAmount, 0);
  const vatInTotal = invoicesIn.reduce((s, r) => s + r.inv.vatAmount, 0);
  const goodsOutTotal = invoicesOut.reduce((s, r) => s + r.inv.goodsAmount, 0);
  const vatOutTotal = invoicesOut.reduce((s, r) => s + r.inv.vatAmount, 0);

  const deductibleAmount = Math.max(0, Math.min(inputVatBal, outputVatBal));
  const netVatPayable = Math.max(0, outputVatBal - inputVatBal);
  const carryForwardCredit = Math.max(0, inputVatBal - outputVatBal);

  const handleAutoDeductVat = async () => {
    if (deductibleAmount <= 0) {
      notify('Không còn số dư thuế GTGT cần khấu trừ (133 hoặc 33311 đang bằng 0).', 'info');
      return;
    }
    const v: Voucher = {
      id: generateId('vth'),
      voucherNo: getNextVoucherNo(
        'TAX',
        vouchers.map((x) => x.voucherNo)
      ),
      voucherType: 'TAX',
      date: todayISO(),
      postedDate: todayISO(),
      description: 'Khấu trừ thuế GTGT đầu vào cuối kỳ (Nợ 33311 / Có 1331)',
      status: 'POSTED',
      createdAt: new Date().toISOString(),
      lines: [
        {
          id: generateId('lth'),
          description: 'Kết chuyển khấu trừ thuế GTGT đầu vào với thuế GTGT đầu ra',
          debitAccount: '33311',
          creditAccount: '1331',
          amount: deductibleAmount,
        },
      ],
    };
    await saveVoucher(v);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-yellow-100 p-2 text-yellow-700">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              Phân hệ Thuế GTGT — Tờ khai 01/GTGT & Bảng kê hóa đơn
            </h2>
            <p className="text-[12px] text-gray-500">
              Tự động tổng hợp hóa đơn GTGT mua vào/bán ra và thực hiện bút toán khấu trừ cuối kỳ (Nợ 33311 / Có 1331)
            </p>
          </div>
        </div>
        <button
          onClick={handleAutoDeductVat}
          disabled={deductibleAmount <= 0}
          className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Calculator className="h-4 w-4" />
          Khấu trừ thuế GTGT ({formatVND(deductibleAmount)} ₫)
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">Dư Nợ TK 133 (Đầu vào được KT)</div>
          <div className="mt-1 text-[17px] font-bold text-blue-700 num">{formatVND(inputVatBal)} ₫</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">Dư Có TK 3331 (Đầu ra phải nộp)</div>
          <div className="mt-1 text-[17px] font-bold text-orange-600 num">{formatVND(outputVatBal)} ₫</div>
        </div>
        <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3.5">
          <div className="text-[11.5px] font-semibold text-rose-800">Chỉ tiêu [40] Thuế GTGT phải nộp</div>
          <div className="mt-1 text-[17px] font-bold text-rose-700 num">{formatVND(netVatPayable)} ₫</div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="text-[11.5px] font-semibold text-emerald-800">Chỉ tiêu [43] Còn được KT kỳ sau</div>
          <div className="mt-1 text-[17px] font-bold text-[#2ca01c] num">
            {formatVND(carryForwardCredit)} ₫
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {[
          { id: 'declaration', label: 'Tờ khai thuế GTGT (Mẫu 01/GTGT)' },
          { id: 'in', label: `Bảng kê HĐ Mua vào (${invoicesIn.length})` },
          { id: 'out', label: `Bảng kê HĐ Bán ra (${invoicesOut.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as 'declaration' | 'in' | 'out')}
            className={`border-b-2 px-4 py-2 text-[13px] font-semibold ${
              tab === t.id
                ? 'border-[#2ca01c] text-[#2ca01c]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'declaration' && (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
          <div className="border-b border-gray-200 bg-[#f8f9fb] px-4 py-3">
            <h3 className="text-[14px] font-bold text-gray-900">
              TỜ KHAI THUẾ GIÁ TRỊ GIA TĂNG (Mẫu số 01/GTGT — Phương pháp khấu trừ)
            </h3>
            <p className="text-[11.5px] text-gray-500">
              Số liệu tự động tổng hợp từ các hóa đơn & sổ cái TK 133 / TK 33311
            </p>
          </div>
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead className="bg-gray-100 text-[11.5px] font-semibold uppercase text-gray-600">
              <tr>
                <th className="w-16 px-3.5 py-2.5 text-center">Mã CT</th>
                <th className="px-3.5 py-2.5">Chỉ tiêu</th>
                <th className="w-44 px-3.5 py-2.5 text-right">Giá trị HHDV chưa thuế</th>
                <th className="w-44 px-3.5 py-2.5 text-right">Thuế GTGT (VNĐ)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              <tr>
                <td className="px-3.5 py-2 text-center font-mono font-bold">[23]</td>
                <td className="px-3.5 py-2">Giá trị và thuế GTGT của hàng hóa, dịch vụ mua vào</td>
                <td className="px-3.5 py-2 text-right num">{formatVND(goodsInTotal)}</td>
                <td className="px-3.5 py-2 text-right font-semibold text-blue-700 num">
                  {formatVND(vatInTotal)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2 text-center font-mono font-bold">[25]</td>
                <td className="px-3.5 py-2 font-medium">
                  Tổng số thuế GTGT được khấu trừ kỳ này (theo số dư TK 133)
                </td>
                <td className="px-3.5 py-2 text-right text-gray-400">—</td>
                <td className="px-3.5 py-2 text-right font-bold text-blue-700 num">
                  {formatVND(inputVatBal)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2 text-center font-mono font-bold">[34]</td>
                <td className="px-3.5 py-2">Tổng doanh thu và thuế GTGT của HHDV bán ra</td>
                <td className="px-3.5 py-2 text-right num">{formatVND(goodsOutTotal)}</td>
                <td className="px-3.5 py-2 text-right font-semibold text-orange-600 num">
                  {formatVND(vatOutTotal)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2 text-center font-mono font-bold">[35]</td>
                <td className="px-3.5 py-2 font-medium">
                  Tổng thuế GTGT đầu ra đang theo dõi trên sổ cái (TK 3331)
                </td>
                <td className="px-3.5 py-2 text-right text-gray-400">—</td>
                <td className="px-3.5 py-2 text-right font-bold text-orange-600 num">
                  {formatVND(outputVatBal)}
                </td>
              </tr>
              <tr className="bg-rose-50/50 font-bold">
                <td className="px-3.5 py-2.5 text-center font-mono">[40]</td>
                <td className="px-3.5 py-2.5 text-rose-800">
                  Thuế GTGT còn phải nộp trong kỳ (= max(0, [35] - [25]))
                </td>
                <td className="px-3.5 py-2.5"></td>
                <td className="px-3.5 py-2.5 text-right text-rose-700 num">{formatVND(netVatPayable)}</td>
              </tr>
              <tr className="bg-emerald-50/50 font-bold">
                <td className="px-3.5 py-2.5 text-center font-mono">[43]</td>
                <td className="px-3.5 py-2.5 text-emerald-800">
                  Thuế GTGT còn được khấu trừ chuyển kỳ sau (= max(0, [25] - [35]))
                </td>
                <td className="px-3.5 py-2.5"></td>
                <td className="px-3.5 py-2.5 text-right text-[#2ca01c] num">
                  {formatVND(carryForwardCredit)}
                </td>
              </tr>
            </tbody>
          </table>
          {deductibleAmount === 0 && inputVatBal === 0 && (
            <div className="flex items-center gap-2 border-t border-gray-200 bg-emerald-50 px-4 py-2.5 text-[12px] text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-[#2ca01c]" />
              Đã hoàn tất khấu trừ thuế GTGT đầu vào trên sổ cái!
            </div>
          )}
        </div>
      )}

      {(tab === 'in' || tab === 'out') && (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
              <tr className="border-b border-gray-200">
                <th className="px-3 py-2.5">Số CT</th>
                <th className="px-3 py-2.5">Ký hiệu HĐ</th>
                <th className="px-3 py-2.5">Số hóa đơn</th>
                <th className="px-3 py-2.5">Ngày HĐ</th>
                <th className="px-3 py-2.5">{tab === 'in' ? 'Nhà cung cấp' : 'Khách hàng'}</th>
                <th className="px-3 py-2.5">MST</th>
                <th className="px-3 py-2.5 text-right">Doanh số chưa thuế</th>
                <th className="px-3 py-2.5 text-center">Thuế suất</th>
                <th className="px-3 py-2.5 text-right">Thuế GTGT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(tab === 'in' ? invoicesIn : invoicesOut).map(({ voucher, inv }) => (
                <tr key={voucher.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2 font-mono font-semibold text-[#0075c0]">
                    {voucher.voucherNo}
                  </td>
                  <td className="px-3 py-2 font-mono">{inv.invoiceSeries}</td>
                  <td className="px-3 py-2 font-mono font-semibold">{inv.invoiceNo}</td>
                  <td className="px-3 py-2 num">{formatDateVN(inv.invoiceDate)}</td>
                  <td className="px-3 py-2 font-medium text-gray-800">{inv.partnerName}</td>
                  <td className="px-3 py-2 font-mono text-gray-500">{inv.taxCode || '—'}</td>
                  <td className="px-3 py-2 text-right num">{formatVND(inv.goodsAmount)}</td>
                  <td className="px-3 py-2 text-center">{inv.vatRate}%</td>
                  <td className="px-3 py-2 text-right font-semibold text-gray-900 num">
                    {formatVND(inv.vatAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
