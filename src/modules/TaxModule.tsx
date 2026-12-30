import React, { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Calculator, CheckCircle2 } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { computeTrialBalance } from '../engine/accountingEngine';
import { ModuleBlueprintBar } from '../components/ModuleBlueprintBar';
import { formatDateVN, formatVND, generateId, getNextVoucherNo, todayISO } from '../utils/format';
import type { JournalLine, ModuleKey, Voucher } from '../types/accounting';

interface TaxModuleProps {
  onNavigate?: (m: ModuleKey) => void;
  onEditVoucher?: (v: Voucher) => void;
}

export const TaxModule: React.FC<TaxModuleProps> = ({ onNavigate, onEditVoucher }) => {
  const { company, accounts, vouchers, saveVoucher, notify } = useAccounting();
  const fiscalYear = company?.fiscalYear ?? 2026;
  const [tab, setTab] = useState<'declaration' | 'in' | 'out'>('declaration');
  const [fromDate, setFromDate] = useState(`${fiscalYear}-01-01`);
  const [toDate, setToDate] = useState(`${fiscalYear}-12-31`);

  useEffect(() => {
    setFromDate(`${fiscalYear}-01-01`);
    setToDate(`${fiscalYear}-12-31`);
  }, [fiscalYear]);

  const collectInvoices = (direction: 'IN' | 'OUT') => {
    const result: {
      key: string;
      voucher: Voucher;
      inv: {
        invoiceSeries: string;
        invoiceNo: string;
        invoiceDate: string;
        partnerName: string;
        taxCode: string;
        goodsAmount: number;
        vatRate: number;
        vatAmount: number;
      };
    }[] = [];

    for (const v of vouchers) {
      if (v.status !== 'POSTED' || v.postedDate < fromDate || v.postedDate > toDate) continue;
      const seenDocNos = new Set<string>();

      if (v.invoice && v.invoice.direction === direction) {
        seenDocNos.add(v.invoice.invoiceNo);
        result.push({
          key: `${v.id}-main`,
          voucher: v,
          inv: v.invoice,
        });
      }

      if (v.attachments?.length) {
        for (const att of v.attachments) {
          if (att.kind !== 'VAT_INVOICE' || att.direction !== direction) continue;
          if (att.docNo && seenDocNos.has(att.docNo)) continue;
          seenDocNos.add(att.docNo);
          result.push({
            key: `${v.id}-${att.id}`,
            voucher: v,
            inv: {
              invoiceSeries: att.docSeries || '1C26',
              invoiceNo: att.docNo,
              invoiceDate: att.docDate,
              partnerName: att.vendorName || v.partnerName || v.description,
              taxCode: att.vendorTaxCode || '',
              goodsAmount: att.netAmount,
              vatRate: att.vatRate,
              vatAmount: att.vatAmount,
            },
          });
        }
      }
    }
    return result;
  };

  const invoicesIn = useMemo(() => collectInvoices('IN'), [vouchers, fromDate, toDate]);
  const invoicesOut = useMemo(() => collectInvoices('OUT'), [vouchers, fromDate, toDate]);

  const tb = useMemo(
    () => computeTrialBalance(accounts, vouchers, fromDate, toDate),
    [accounts, vouchers, fromDate, toDate]
  );
  const byCode = useMemo(() => new Map(tb.rows.map((r) => [r.code, r])), [tb]);

  const bal1331 = Math.max(
    0,
    (byCode.get('1331')?.closingDebit ?? 0) - (byCode.get('1331')?.closingCredit ?? 0)
  );
  const bal1332 = Math.max(
    0,
    (byCode.get('1332')?.closingDebit ?? 0) - (byCode.get('1332')?.closingCredit ?? 0)
  );
  const inputVatBal = bal1331 + bal1332;

  // Chỉ khấu trừ với TK 33311 (Thuế GTGT đầu ra), không khấu trừ tự động TK 33312 (Thuế GTGT hàng nhập khẩu)
  const outputVatBal = Math.max(
    0,
    (byCode.get('33311')?.closingCredit ?? 0) - (byCode.get('33311')?.closingDebit ?? 0)
  );

  const goodsInTotal = invoicesIn.reduce((s, r) => s + r.inv.goodsAmount, 0);
  const vatInTotal = invoicesIn.reduce((s, r) => s + r.inv.vatAmount, 0);
  const goodsOutTotal = invoicesOut.reduce((s, r) => s + r.inv.goodsAmount, 0);
  const vatOutTotal = invoicesOut.reduce((s, r) => s + r.inv.vatAmount, 0);

  const deductibleAmount = Math.max(0, Math.min(inputVatBal, outputVatBal));
  const netVatPayable = Math.max(0, outputVatBal - inputVatBal);
  const carryForwardCredit = Math.max(0, inputVatBal - outputVatBal);

  const handleAutoDeductVat = async () => {
    if (deductibleAmount <= 0) {
      notify('Không còn số dư thuế GTGT cần khấu trừ (1331/1332 hoặc 33311 đang bằng 0).', 'info');
      return;
    }

    const lines: JournalLine[] = [];
    let remainingToDeduct = deductibleAmount;

    // Ưu tiên khấu trừ TK 1331 trước, sau đó đến TK 1332 (thuế GTGT TSCĐ)
    if (bal1331 > 0 && remainingToDeduct > 0) {
      const amt1331 = Math.min(bal1331, remainingToDeduct);
      lines.push({
        id: generateId('lth'),
        description: 'Kết chuyển khấu trừ thuế GTGT đầu vào HHDV (1331)',
        debitAccount: '33311',
        creditAccount: '1331',
        amount: amt1331,
      });
      remainingToDeduct -= amt1331;
    }
    if (bal1332 > 0 && remainingToDeduct > 0) {
      const amt1332 = Math.min(bal1332, remainingToDeduct);
      lines.push({
        id: generateId('lth'),
        description: 'Kết chuyển khấu trừ thuế GTGT đầu vào TSCĐ (1332)',
        debitAccount: '33311',
        creditAccount: '1332',
        amount: amt1332,
      });
    }

    const postDate = toDate <= todayISO() ? toDate : todayISO();
    const v: Voucher = {
      id: generateId('vth'),
      voucherNo: getNextVoucherNo(
        'TAX',
        vouchers.map((x) => x.voucherNo)
      ),
      voucherType: 'TAX',
      date: postDate,
      postedDate: postDate,
      description: `Khấu trừ thuế GTGT đầu vào kỳ ${formatDateVN(fromDate)} – ${formatDateVN(toDate)}`,
      status: 'POSTED',
      createdAt: new Date().toISOString(),
      lines,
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
              Tự động tổng hợp hóa đơn GTGT mua vào/bán ra theo kỳ và khấu trừ riêng TK 1331 & 1332 đối ứng 33311
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-[12px]">
            <span className="text-gray-500">Kỳ:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="font-medium focus:outline-none"
            />
            <span className="text-gray-400">→</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="font-medium focus:outline-none"
            />
          </div>
          <button
            onClick={() => void handleAutoDeductVat()}
            disabled={deductibleAmount <= 0}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Calculator className="h-4 w-4" />
            Khấu trừ thuế GTGT ({formatVND(deductibleAmount)} ₫)
          </button>
        </div>
      </div>

      <ModuleBlueprintBar
        stepBadge="PHÂN HỆ 8/8 • THUẾ GTGT"
        sourceDocs="Tổng hợp Hóa đơn GTGT mua vào (Mua hàng / Chi phí / QTTU) & bán ra (Bán hàng)"
        accountsTouched="1331, 1332, 33311"
        targetReport="Tờ khai thuế GTGT (01/GTGT) & Bảng kê hóa đơn"
        flowTitle="Liên kết Thuế GTGT"
        onNavigate={onNavigate}
        flowSteps={[
          { label: 'HĐ đầu vào', sublabel: 'Mua hàng / QTTU', module: 'purchase' },
          { label: 'HĐ đầu ra', sublabel: 'Bán hàng', module: 'sales' },
          { label: 'Khấu trừ 133 ↔ 33311', sublabel: 'Tờ khai 01/GTGT', module: 'tax', active: true },
          { label: 'Đối chiếu Thuế ↔ Sổ cái', sublabel: 'Cuối kỳ', module: 'general' },
        ]}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">Dư Nợ TK 133 (1331 + 1332)</div>
          <div className="mt-1 text-[17px] font-bold text-blue-700 num">{formatVND(inputVatBal)} ₫</div>
          <div className="mt-0.5 text-[11px] text-gray-400">
            1331: {formatVND(bal1331)} • 1332: {formatVND(bal1332)}
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">Dư Có TK 33311 (Đầu ra phải nộp)</div>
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

      <ModuleBlueprintBar
        stepBadge="PHÂN HỆ 8/8 • THUẾ GTGT"
        sourceDocs="Tổng hợp Hóa đơn GTGT mua vào (Mua hàng / Chi phí / QTTU) & bán ra (Bán hàng)"
        accountsTouched="1331, 1332, 33311"
        targetReport="Tờ khai thuế GTGT (01/GTGT) & Bảng kê hóa đơn"
        flowTitle="Liên kết Thuế GTGT"
        onNavigate={onNavigate}
        flowSteps={[
          { label: 'HĐ đầu vào', sublabel: 'Mua hàng / QTTU', module: 'purchase' },
          { label: 'HĐ đầu ra', sublabel: 'Bán hàng', module: 'sales' },
          { label: 'Khấu trừ 133 ↔ 33311', sublabel: 'Tờ khai 01/GTGT', module: 'tax', active: true },
          { label: 'Đối chiếu Thuế ↔ Sổ cái', sublabel: 'Cuối kỳ', module: 'general' },
        ]}
      />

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
              Kỳ kê khai: {formatDateVN(fromDate)} – {formatDateVN(toDate)} • Số liệu đối chiếu từ hóa đơn & sổ cái TK 1331, 1332, 33311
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
                <td className="px-3.5 py-2">Giá trị và thuế GTGT của hàng hóa, dịch vụ mua vào trong kỳ</td>
                <td className="px-3.5 py-2 text-right num">{formatVND(goodsInTotal)}</td>
                <td className="px-3.5 py-2 text-right font-semibold text-blue-700 num">
                  {formatVND(vatInTotal)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2 text-center font-mono font-bold">[25]</td>
                <td className="px-3.5 py-2 font-medium">
                  Tổng số thuế GTGT được khấu trừ (theo số dư cuối kỳ TK 1331 + 1332)
                </td>
                <td className="px-3.5 py-2 text-right text-gray-400">—</td>
                <td className="px-3.5 py-2 text-right font-bold text-blue-700 num">
                  {formatVND(inputVatBal)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2 text-center font-mono font-bold">[34]</td>
                <td className="px-3.5 py-2">Tổng doanh thu và thuế GTGT của HHDV bán ra trong kỳ</td>
                <td className="px-3.5 py-2 text-right num">{formatVND(goodsOutTotal)}</td>
                <td className="px-3.5 py-2 text-right font-semibold text-orange-600 num">
                  {formatVND(vatOutTotal)}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2 text-center font-mono font-bold">[35]</td>
                <td className="px-3.5 py-2 font-medium">
                  Tổng thuế GTGT đầu ra đang theo dõi trên sổ cái (TK 33311)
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
              {(tab === 'in' ? invoicesIn : invoicesOut).map(({ key, voucher, inv }) => (
                <tr key={key} className="hover:bg-gray-50">
                  <td className="px-3 py-2">
                    <button
                      onClick={() => onEditVoucher?.(voucher)}
                      className="font-mono font-semibold text-[#0075c0] hover:underline"
                    >
                      {voucher.voucherNo}
                    </button>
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
