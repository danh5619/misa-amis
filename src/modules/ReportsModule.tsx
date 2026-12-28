import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Printer, Download, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import {
  computeBalanceSheetB01,
  computeCashFlowB03,
  computeGeneralJournal,
  computeGeneralLedger,
  computeIncomeStatementB02,
  computeTrialBalance,
} from '../engine/accountingEngine';
import { formatDateVN, formatVND, sanitizeCsvCell } from '../utils/format';
import type { Voucher } from '../types/accounting';

type ReportTab = 'b01' | 'b02' | 'b03' | 'trial' | 'journal' | 'ledger';

interface ReportsModuleProps {
  onEditVoucher?: (v: Voucher) => void;
}

export const ReportsModule: React.FC<ReportsModuleProps> = ({ onEditVoucher }) => {
  const { company, accounts, partners, vouchers } = useAccounting();
  const fiscalYear = company?.fiscalYear ?? 2026;
  const [activeReport, setActiveReport] = useState<ReportTab>('b01');
  const [fromDate, setFromDate] = useState(`${fiscalYear}-01-01`);
  const [toDate, setToDate] = useState(`${fiscalYear}-12-31`);
  const [selectedAcc, setSelectedAcc] = useState('112');
  const [hideZeroRows, setHideZeroRows] = useState(true);

  useEffect(() => {
    setFromDate(`${fiscalYear}-01-01`);
    setToDate(`${fiscalYear}-12-31`);
  }, [fiscalYear]);

  const voucherMap = useMemo(() => new Map(vouchers.map((v) => [v.id, v])), [vouchers]);

  const b01 = useMemo(
    () => computeBalanceSheetB01(accounts, vouchers, toDate, partners),
    [accounts, vouchers, toDate, partners]
  );
  const b02 = useMemo(
    () => computeIncomeStatementB02(accounts, vouchers, fromDate, toDate),
    [accounts, vouchers, fromDate, toDate]
  );
  const b03 = useMemo(
    () => computeCashFlowB03(accounts, vouchers, fromDate, toDate),
    [accounts, vouchers, fromDate, toDate]
  );
  const tb = useMemo(
    () => computeTrialBalance(accounts, vouchers, fromDate, toDate),
    [accounts, vouchers, fromDate, toDate]
  );
  const journal = useMemo(
    () => computeGeneralJournal(vouchers, fromDate, toDate),
    [vouchers, fromDate, toDate]
  );
  const ledger = useMemo(
    () => computeGeneralLedger(selectedAcc, accounts, vouchers, fromDate, toDate),
    [selectedAcc, accounts, vouchers, fromDate, toDate]
  );

  const handleExportCSV = () => {
    let csvRows: string[][] = [];
    let filename = 'bao-cao-tt99.csv';

    if (activeReport === 'b01') {
      filename = 'B01-DN-Bao-cao-tinh-hinh-tai-chinh-TT99.csv';
      csvRows = [
        ['Mã số', 'Chỉ tiêu', 'Số cuối kỳ (VNĐ)'],
        ...b01.lines.map((l) => [l.code, l.name, String(l.amount)]),
      ];
    } else if (activeReport === 'b02') {
      filename = 'B02-DN-Bao-cao-ket-qua-HDKD-TT99.csv';
      csvRows = [
        ['Mã số', 'Chỉ tiêu', 'Kỳ này (VNĐ)'],
        ...b02.lines.map((l) => [l.code, l.name, String(l.amount)]),
      ];
    } else if (activeReport === 'b03') {
      filename = 'B03-DN-Bao-cao-luu-chuyen-tien-te-TT99.csv';
      csvRows = [
        ['Mã số', 'Chỉ tiêu', 'Kỳ này (VNĐ)'],
        ...b03.lines.map((l) => [l.code, l.name, String(l.amount)]),
      ];
    } else if (activeReport === 'trial') {
      filename = 'S06-DN-Bang-can-doi-tai-khoan-TT99.csv';
      csvRows = [
        ['Số TK', 'Tên tài khoản', 'Dư Nợ ĐK', 'Dư Có ĐK', 'PS Nợ', 'PS Có', 'Dư Nợ CK', 'Dư Có CK'],
        ...tb.rows.map((r) => [
          r.code,
          r.name,
          String(r.openingDebit),
          String(r.openingCredit),
          String(r.periodDebit),
          String(r.periodCredit),
          String(r.closingDebit),
          String(r.closingCredit),
        ]),
      ];
    } else if (activeReport === 'journal') {
      filename = 'S03a-DN-So-nhat-ky-chung.csv';
      csvRows = [
        ['Ngày HT', 'Số CT', 'Diễn giải', 'TK Nợ', 'TK Có', 'Số tiền'],
        ...journal.map((j) => [
          j.postedDate,
          j.voucherNo,
          j.description,
          j.debitAccount,
          j.creditAccount,
          String(j.amount),
        ]),
      ];
    } else {
      filename = `S03b-DN-So-cai-TK-${selectedAcc}.csv`;
      csvRows = [
        ['Ngày HT', 'Số CT', 'Diễn giải', 'TK đối ứng', 'PS Nợ', 'PS Có', 'Dư Nợ', 'Dư Có'],
        ...ledger.entries.map((e) => [
          e.postedDate,
          e.voucherNo,
          e.description,
          e.contraAccount,
          String(e.debit),
          String(e.credit),
          String(e.runningDebit),
          String(e.runningCredit),
        ]),
      ];
    }

    const csv =
      '\uFEFF' +
      csvRows
        .map((r, rowIdx) =>
          r
            .map((c) => sanitizeCsvCell(c, rowIdx > 0 && /^-?\d+(\.\d+)?$/.test(c)))
            .join(',')
        )
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const reportHeader = (formCode: string, title: string, subtitle: string) => (
    <div className="border-b border-gray-200 px-6 py-5">
      <div className="flex flex-wrap items-start justify-between gap-4 text-[12px]">
        <div>
          <div className="font-bold uppercase text-gray-900">{company?.name}</div>
          <div className="text-gray-600">{company?.address}</div>
          <div className="text-gray-600">MST: {company?.taxCode}</div>
        </div>
        <div className="text-right">
          <div className="font-bold text-gray-900">Mẫu số {formCode}</div>
          <div className="italic text-gray-500">
            (Ban hành kèm theo Thông tư số 99/2025/TT-BTC
            <br />
            ngày 27/10/2025 của Bộ Tài chính — hiệu lực từ 01/01/2026)
          </div>
        </div>
      </div>
      <div className="mt-4 text-center">
        <h3 className="text-[17px] font-bold uppercase text-gray-900">{title}</h3>
        <p className="mt-0.5 text-[12.5px] text-gray-600">{subtitle}</p>
        <p className="text-[11.5px] italic text-gray-500">Đơn vị tính: Đồng Việt Nam (VNĐ)</p>
      </div>
    </div>
  );

  const reportFooterSignatures = (
    <div className="print-signatures grid grid-cols-3 gap-4 border-t border-gray-200 px-6 py-6 text-center text-[12.5px]">
      <div>
        <div className="font-bold">Người lập biểu</div>
        <div className="text-[11px] italic text-gray-500">(Ký, họ tên)</div>
        <div className="mt-12 font-semibold">{company?.preparer || '....................'}</div>
      </div>
      <div>
        <div className="font-bold">Kế toán trưởng</div>
        <div className="text-[11px] italic text-gray-500">(Ký, họ tên)</div>
        <div className="mt-12 font-semibold">{company?.chiefAccountant || '....................'}</div>
      </div>
      <div>
        <div className="font-bold">Giám đốc</div>
        <div className="text-[11px] italic text-gray-500">(Ký, họ tên, đóng dấu)</div>
        <div className="mt-12 font-semibold">{company?.director || '....................'}</div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Header & Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-emerald-100 p-2 text-[#2ca01c]">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              Hệ thống Báo cáo tài chính & Sổ sách kế toán (Thông tư 99/2025/TT-BTC)
            </h2>
            <p className="text-[12px] text-gray-500">
              Tự động lập B01-DN, B02-DN, B03-DN, Bảng cân đối tài khoản, Sổ nhật ký chung & Sổ cái theo thời gian thực
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-[12px]">
            <span className="text-gray-500">Từ:</span>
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
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-[12.5px] font-medium text-gray-700 hover:bg-gray-50"
          >
            <Download className="h-4 w-4" /> Xuất Excel (CSV)
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#248a16]"
          >
            <Printer className="h-4 w-4" /> In / Lưu PDF
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="no-print flex flex-wrap gap-1 border-b border-gray-200">
        {[
          { id: 'b01', label: 'B01-DN: Tình hình tài chính' },
          { id: 'b02', label: 'B02-DN: Kết quả HĐKD' },
          { id: 'b03', label: 'B03-DN: Lưu chuyển tiền tệ' },
          { id: 'trial', label: 'Bảng cân đối tài khoản' },
          { id: 'journal', label: 'Sổ nhật ký chung (S03a)' },
          { id: 'ledger', label: 'Sổ cái tài khoản (S03b)' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveReport(t.id as ReportTab)}
            className={`border-b-2 px-3.5 py-2 text-[12.5px] font-semibold transition ${
              activeReport === t.id
                ? 'border-[#2ca01c] text-[#2ca01c]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Report Body Container */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
        {/* B01-DN */}
        {activeReport === 'b01' && (
          <>
            {reportHeader(
              'B01-DN',
              'BÁO CÁO TÌNH HÌNH TÀI CHÍNH',
              `Tại ngày ${formatDateVN(toDate)} (Tên gọi mới theo Thông tư 99/2025/TT-BTC)`
            )}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-gray-50 px-6 py-2.5 text-[12px]">
              <div className="flex items-center gap-2">
                {b01.isBalanced ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> Cân đối hoàn hảo: Tổng Tài sản (Mã 280) = Tổng Nguồn vốn (Mã 440) = {formatVND(b01.totalAssets)} ₫
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                    <AlertTriangle className="h-4 w-4" /> Chênh lệch Tài sản / Nguồn vốn: {formatVND(b01.totalAssets - b01.totalEquityAndLiabilities)} ₫
                  </span>
                )}
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 text-gray-600">
                <input
                  type="checkbox"
                  checked={hideZeroRows}
                  onChange={(e) => setHideZeroRows(e.target.checked)}
                  className="accent-[#2ca01c]"
                />
                Ẩn chỉ tiêu bằng 0 (giữ nguyên mã số theo TT99)
              </label>
            </div>
            <div className="overflow-x-auto px-4 py-2">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead className="bg-[#f3f5f8] text-[11.5px] font-bold uppercase text-gray-700">
                  <tr className="border-b border-gray-300">
                    <th className="px-3 py-2.5">Chỉ tiêu tài chính</th>
                    <th className="w-24 px-3 py-2.5 text-center">Mã số</th>
                    <th className="w-48 px-3 py-2.5 text-right">Số cuối kỳ (VNĐ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {b01.lines
                    .filter((l) => !hideZeroRows || l.isHeader || l.amount !== 0)
                    .map((l) => (
                      <tr
                        key={l.code}
                        className={
                          l.isHeader
                            ? 'bg-emerald-50/70 font-bold text-gray-900'
                            : l.isTotal
                              ? 'bg-gray-50 font-semibold text-gray-900'
                              : 'hover:bg-gray-50'
                        }
                      >
                        <td
                          className="px-3 py-2"
                          style={{ paddingLeft: `${12 + (l.indent ?? 0) * 16}px` }}
                        >
                          {l.name}
                        </td>
                        <td className="px-3 py-2 text-center font-mono font-semibold text-gray-600">
                          {l.code}
                        </td>
                        <td
                          className={`px-3 py-2 text-right num ${
                            l.amount < 0 ? 'text-rose-600' : ''
                          }`}
                        >
                          {l.amount < 0 ? `(${formatVND(-l.amount)})` : formatVND(l.amount)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {reportFooterSignatures}
          </>
        )}

        {/* B02-DN */}
        {activeReport === 'b02' && (
          <>
            {reportHeader(
              'B02-DN',
              'BÁO CÁO KẾT QUẢ HOẠT ĐỘNG KINH DOANH',
              `Kỳ báo cáo: Từ ngày ${formatDateVN(fromDate)} đến ngày ${formatDateVN(toDate)}`
            )}
            <div className="overflow-x-auto px-4 py-3">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead className="bg-[#f3f5f8] text-[11.5px] font-bold uppercase text-gray-700">
                  <tr className="border-b border-gray-300">
                    <th className="px-3 py-2.5">Chỉ tiêu</th>
                    <th className="w-24 px-3 py-2.5 text-center">Mã số</th>
                    <th className="w-48 px-3 py-2.5">Công thức / Nguồn</th>
                    <th className="w-44 px-3 py-2.5 text-right">Kỳ này (VNĐ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {b02.lines.map((l) => (
                    <tr
                      key={l.code}
                      className={
                        l.code === '60'
                          ? 'bg-emerald-50 font-bold text-gray-900'
                          : l.isTotal
                            ? 'bg-gray-50 font-semibold text-gray-900'
                            : 'hover:bg-gray-50'
                      }
                    >
                      <td className="px-3 py-2">{l.name}</td>
                      <td className="px-3 py-2 text-center font-mono font-semibold text-gray-600">
                        {l.code}
                      </td>
                      <td className="px-3 py-2 text-[11.5px] text-gray-500">{l.formula}</td>
                      <td
                        className={`px-3 py-2 text-right num ${
                          l.code === '60'
                            ? l.amount >= 0
                              ? 'text-[#2ca01c]'
                              : 'text-rose-600'
                            : ''
                        }`}
                      >
                        {formatVND(l.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {reportFooterSignatures}
          </>
        )}

        {/* B03-DN */}
        {activeReport === 'b03' && (
          <>
            {reportHeader(
              'B03-DN',
              'BÁO CÁO LƯU CHUYỂN TIỀN TỆ (Phương pháp trực tiếp)',
              `Kỳ báo cáo: Từ ngày ${formatDateVN(fromDate)} đến ngày ${formatDateVN(toDate)}`
            )}
            <div className="overflow-x-auto px-4 py-3">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead className="bg-[#f3f5f8] text-[11.5px] font-bold uppercase text-gray-700">
                  <tr className="border-b border-gray-300">
                    <th className="px-3 py-2.5">Chỉ tiêu dòng tiền</th>
                    <th className="w-24 px-3 py-2.5 text-center">Mã số</th>
                    <th className="w-48 px-3 py-2.5 text-right">Kỳ này (VNĐ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {b03.lines.map((l) => (
                    <tr
                      key={l.code}
                      className={
                        l.isHeader
                          ? 'bg-emerald-50/70 font-bold text-gray-900'
                          : l.isTotal
                            ? 'bg-gray-50 font-semibold text-gray-900'
                            : 'hover:bg-gray-50'
                      }
                    >
                      <td
                        className="px-3 py-2"
                        style={{ paddingLeft: `${12 + (l.indent ?? 0) * 16}px` }}
                      >
                        {l.name}
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-semibold text-gray-600">
                        {l.code}
                      </td>
                      <td
                        className={`px-3 py-2 text-right num ${
                          l.amount < 0 ? 'text-rose-600' : ''
                        }`}
                      >
                        {l.amount < 0 ? `(${formatVND(-l.amount)})` : formatVND(l.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {reportFooterSignatures}
          </>
        )}

        {/* Trial Balance */}
        {activeReport === 'trial' && (
          <>
            {reportHeader(
              'S06-DN',
              'BẢNG CÂN ĐỐI TÀI KHOẢN',
              `Từ ngày ${formatDateVN(fromDate)} đến ngày ${formatDateVN(toDate)}`
            )}
            <div className="no-print flex items-center justify-between bg-gray-50 px-6 py-2 text-[12px]">
              <span className={tb.isBalanced ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>
                {tb.isBalanced
                  ? '✓ Tổng Dư Nợ = Tổng Dư Có & Tổng PS Nợ = Tổng PS Có'
                  : '⚠ Bảng cân đối tài khoản chưa cân!'}
              </span>
              <label className="flex cursor-pointer items-center gap-1.5 text-gray-600">
                <input
                  type="checkbox"
                  checked={hideZeroRows}
                  onChange={(e) => setHideZeroRows(e.target.checked)}
                  className="accent-[#2ca01c]"
                />
                Chỉ hiển thị tài khoản có số dư / phát sinh
              </label>
            </div>
            <div className="overflow-x-auto px-3 py-2">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead className="bg-[#f3f5f8] text-[11px] font-bold uppercase text-gray-700">
                  <tr className="border-b border-gray-300">
                    <th className="px-2.5 py-2">Số TK</th>
                    <th className="px-2.5 py-2">Tên tài khoản</th>
                    <th className="px-2.5 py-2 text-right">Dư Nợ ĐK</th>
                    <th className="px-2.5 py-2 text-right">Dư Có ĐK</th>
                    <th className="px-2.5 py-2 text-right">PS Nợ</th>
                    <th className="px-2.5 py-2 text-right">PS Có</th>
                    <th className="px-2.5 py-2 text-right">Dư Nợ CK</th>
                    <th className="px-2.5 py-2 text-right">Dư Có CK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {tb.rows
                    .filter(
                      (r) =>
                        !hideZeroRows ||
                        r.openingDebit > 0 ||
                        r.openingCredit > 0 ||
                        r.periodDebit > 0 ||
                        r.periodCredit > 0 ||
                        r.closingDebit > 0 ||
                        r.closingCredit > 0
                    )
                    .map((r) => (
                      <tr
                        key={r.code}
                        onClick={() => {
                          setSelectedAcc(r.code);
                          setActiveReport('ledger');
                        }}
                        className={`cursor-pointer hover:bg-emerald-50/50 ${
                          r.code.length === 3 ? 'bg-gray-50/80 font-semibold' : ''
                        }`}
                        title="Bấm để xem Sổ cái tài khoản này"
                      >
                        <td className="px-2.5 py-1.5 font-mono text-[#0075c0]">{r.code}</td>
                        <td
                          className="px-2.5 py-1.5"
                          style={{ paddingLeft: `${Math.max(0, r.code.length - 3) * 14 + 10}px` }}
                        >
                          {r.name}
                        </td>
                        <td className="px-2.5 py-1.5 text-right num">
                          {r.openingDebit ? formatVND(r.openingDebit) : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right num">
                          {r.openingCredit ? formatVND(r.openingCredit) : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right text-blue-700 num">
                          {r.periodDebit ? formatVND(r.periodDebit) : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right text-orange-700 num">
                          {r.periodCredit ? formatVND(r.periodCredit) : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right num">
                          {r.closingDebit ? formatVND(r.closingDebit) : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right num">
                          {r.closingCredit ? formatVND(r.closingCredit) : '—'}
                        </td>
                      </tr>
                    ))}
                </tbody>
                <tfoot className="border-t-2 border-gray-300 bg-emerald-50/70 font-bold">
                  <tr>
                    <td colSpan={2} className="px-2.5 py-2.5 text-right">
                      TỔNG CỘNG (Tài khoản cấp 1):
                    </td>
                    <td className="px-2.5 py-2.5 text-right num">{formatVND(tb.totals.openingDebit)}</td>
                    <td className="px-2.5 py-2.5 text-right num">{formatVND(tb.totals.openingCredit)}</td>
                    <td className="px-2.5 py-2.5 text-right num">{formatVND(tb.totals.periodDebit)}</td>
                    <td className="px-2.5 py-2.5 text-right num">{formatVND(tb.totals.periodCredit)}</td>
                    <td className="px-2.5 py-2.5 text-right num">{formatVND(tb.totals.closingDebit)}</td>
                    <td className="px-2.5 py-2.5 text-right num">{formatVND(tb.totals.closingCredit)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {reportFooterSignatures}
          </>
        )}

        {/* General Journal */}
        {activeReport === 'journal' && (
          <>
            {reportHeader(
              'S03a-DN',
              'SỔ NHẬT KÝ CHUNG',
              `Từ ngày ${formatDateVN(fromDate)} đến ngày ${formatDateVN(toDate)}`
            )}
            <div className="overflow-x-auto px-4 py-3">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead className="bg-[#f3f5f8] text-[11px] font-bold uppercase text-gray-700">
                  <tr className="border-b border-gray-300">
                    <th className="px-3 py-2">Ngày ghi sổ</th>
                    <th className="px-3 py-2">Số CT</th>
                    <th className="px-3 py-2">Diễn giải</th>
                    <th className="px-3 py-2 text-center">TK Nợ</th>
                    <th className="px-3 py-2 text-center">TK Có</th>
                    <th className="px-3 py-2 text-right">Số phát sinh Nợ</th>
                    <th className="px-3 py-2 text-right">Số phát sinh Có</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {journal.map((j, idx) => (
                    <tr key={`${j.voucherId}-${idx}`} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-3 py-1.5 num">{formatDateVN(j.postedDate)}</td>
                      <td className="whitespace-nowrap px-3 py-1.5">
                        <button
                          onClick={() => {
                            const v = voucherMap.get(j.voucherId);
                            if (v) onEditVoucher?.(v);
                          }}
                          className="font-mono font-semibold text-[#0075c0] hover:underline"
                        >
                          {j.voucherNo}
                        </button>
                      </td>
                      <td className="px-3 py-1.5 text-gray-800">{j.description}</td>
                      <td className="px-3 py-1.5 text-center font-mono font-semibold text-blue-700">
                        {j.debitAccount}
                      </td>
                      <td className="px-3 py-1.5 text-center font-mono font-semibold text-emerald-700">
                        {j.creditAccount}
                      </td>
                      <td className="px-3 py-1.5 text-right num">{formatVND(j.amount)}</td>
                      <td className="px-3 py-1.5 text-right num">{formatVND(j.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-gray-300 bg-emerald-50/70 font-bold">
                  <tr>
                    <td colSpan={5} className="px-3 py-2.5 text-right">
                      Tổng cộng phát sinh ({journal.length} bút toán):
                    </td>
                    <td className="px-3 py-2.5 text-right num">
                      {formatVND(journal.reduce((s, r) => s + r.amount, 0))}
                    </td>
                    <td className="px-3 py-2.5 text-right num">
                      {formatVND(journal.reduce((s, r) => s + r.amount, 0))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {reportFooterSignatures}
          </>
        )}

        {/* General Ledger */}
        {activeReport === 'ledger' && (
          <>
            <div className="no-print flex flex-wrap items-center gap-3 border-b border-gray-200 bg-gray-50 px-6 py-3">
              <label className="text-[12.5px] font-bold text-gray-700">Chọn tài khoản xem Sổ cái:</label>
              <select
                value={selectedAcc}
                onChange={(e) => setSelectedAcc(e.target.value)}
                className="min-w-[300px] rounded-md border border-gray-300 bg-white px-3 py-1.5 font-mono text-[12.5px]"
              >
                {accounts.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
            {reportHeader(
              'S03b-DN',
              `SỔ CÁI TÀI KHOẢN ${ledger.accountCode} — ${ledger.accountName}`,
              `Từ ngày ${formatDateVN(fromDate)} đến ngày ${formatDateVN(toDate)}`
            )}
            <div className="overflow-x-auto px-4 py-3">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead className="bg-[#f3f5f8] text-[11px] font-bold uppercase text-gray-700">
                  <tr className="border-b border-gray-300">
                    <th className="px-3 py-2">Ngày HT</th>
                    <th className="px-3 py-2">Số CT</th>
                    <th className="px-3 py-2">Diễn giải</th>
                    <th className="px-3 py-2 text-center">TK ĐƯ</th>
                    <th className="px-3 py-2 text-right">Phát sinh Nợ</th>
                    <th className="px-3 py-2 text-right">Phát sinh Có</th>
                    <th className="px-3 py-2 text-right">Dư Nợ</th>
                    <th className="px-3 py-2 text-right">Dư Có</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr className="bg-amber-50/50 font-semibold">
                    <td colSpan={6} className="px-3 py-2">
                      Số dư đầu kỳ
                    </td>
                    <td className="px-3 py-2 text-right num">
                      {ledger.openingDebit ? formatVND(ledger.openingDebit) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right num">
                      {ledger.openingCredit ? formatVND(ledger.openingCredit) : '—'}
                    </td>
                  </tr>
                  {ledger.entries.map((e, i) => (
                    <tr key={`${e.voucherId}-${i}`} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-3 py-1.5 num">{formatDateVN(e.postedDate)}</td>
                      <td className="whitespace-nowrap px-3 py-1.5">
                        <button
                          onClick={() => {
                            const v = voucherMap.get(e.voucherId);
                            if (v) onEditVoucher?.(v);
                          }}
                          className="font-mono font-semibold text-[#0075c0] hover:underline"
                        >
                          {e.voucherNo}
                        </button>
                      </td>
                      <td className="px-3 py-1.5 text-gray-800">{e.description}</td>
                      <td className="px-3 py-1.5 text-center font-mono text-gray-600">{e.contraAccount}</td>
                      <td className="px-3 py-1.5 text-right text-blue-700 num">
                        {e.debit ? formatVND(e.debit) : '—'}
                      </td>
                      <td className="px-3 py-1.5 text-right text-orange-700 num">
                        {e.credit ? formatVND(e.credit) : '—'}
                      </td>
                      <td className="px-3 py-1.5 text-right num">
                        {e.runningDebit ? formatVND(e.runningDebit) : '—'}
                      </td>
                      <td className="px-3 py-1.5 text-right num">
                        {e.runningCredit ? formatVND(e.runningCredit) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-gray-300 bg-emerald-50/70 font-bold">
                  <tr>
                    <td colSpan={4} className="px-3 py-2.5 text-right">
                      Cộng phát sinh & Số dư cuối kỳ:
                    </td>
                    <td className="px-3 py-2.5 text-right num">{formatVND(ledger.totalDebit)}</td>
                    <td className="px-3 py-2.5 text-right num">{formatVND(ledger.totalCredit)}</td>
                    <td className="px-3 py-2.5 text-right text-[#2ca01c] num">
                      {formatVND(ledger.closingDebit)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#2ca01c] num">
                      {formatVND(ledger.closingCredit)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {reportFooterSignatures}
          </>
        )}
      </div>
    </div>
  );
};
