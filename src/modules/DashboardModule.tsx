import React, { useMemo } from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  ArrowUpRight,
  ArrowDownLeft,
  Package,
  GraduationCap,
  CheckCircle2,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { useAccounting } from '../context/AccountingContext';
import {
  computeBalanceSheetB01,
  computeIncomeStatementB02,
  computeTrialBalance,
} from '../engine/accountingEngine';
import { formatDateVN, formatVND } from '../utils/format';
import { PRACTICE_EXERCISES } from '../data/practiceExercises';
import type { ModuleKey, Voucher, VoucherType } from '../types/accounting';

interface DashboardProps {
  onNavigate: (m: ModuleKey) => void;
  onCreateVoucher: (type: VoucherType) => void;
  onEditVoucher: (v: Voucher) => void;
}

export const DashboardModule: React.FC<DashboardProps> = ({
  onNavigate,
  onCreateVoucher,
  onEditVoucher,
}) => {
  const { accounts, partners, vouchers, exerciseAttempts } = useAccounting();

  const tb = useMemo(() => computeTrialBalance(accounts, vouchers), [accounts, vouchers]);
  const b02 = useMemo(() => computeIncomeStatementB02(accounts, vouchers), [accounts, vouchers]);
  const b01 = useMemo(
    () => computeBalanceSheetB01(accounts, vouchers, undefined, partners),
    [accounts, vouchers, partners]
  );

  const byCode = useMemo(() => new Map(tb.rows.map((r) => [r.code, r])), [tb]);
  const cash111 = (byCode.get('111')?.closingDebit ?? 0) - (byCode.get('111')?.closingCredit ?? 0);
  const bank112 = (byCode.get('112')?.closingDebit ?? 0) - (byCode.get('112')?.closingCredit ?? 0);
  const term128 = (byCode.get('128')?.closingDebit ?? 0) - (byCode.get('128')?.closingCredit ?? 0);
  const ar131 = byCode.get('131')?.closingDebit ?? 0;
  const ap331 = byCode.get('331')?.closingCredit ?? 0;
  const inv156 = (byCode.get('156')?.closingDebit ?? 0) - (byCode.get('156')?.closingCredit ?? 0);

  const totalCash = cash111 + bank112;
  const completedEx = exerciseAttempts.filter((a) => a.completed).length;

  const pnlChartData = [
    { name: 'Doanh thu', value: Math.round(b02.totalRevenue / 1_000_000) },
    { name: 'Chi phí', value: Math.round(b02.totalExpense / 1_000_000) },
    { name: 'Lợi nhuận', value: Math.round(b02.netProfit / 1_000_000) },
  ];

  const cashPieData = [
    { name: 'Tiền mặt (111)', value: Math.max(0, cash111) },
    { name: 'TG không kỳ hạn (112)', value: Math.max(0, bank112) },
    { name: 'TG có kỳ hạn (128)', value: Math.max(0, term128) },
  ].filter((d) => d.value > 0);

  const PIE_COLORS = ['#2ca01c', '#0075c0', '#f59e0b'];

  return (
    <div className="space-y-5">
      {/* Header + Health Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold text-gray-900">Tổng quan tình hình tài chính</h2>
          <p className="text-[12.5px] text-gray-500">
            Số liệu tổng hợp trực tiếp từ sổ cái theo Thông tư 99/2025/TT-BTC
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
              tb.isBalanced && b01.isBalanced
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
            }`}
          >
            {tb.isBalanced && b01.isBalanced ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Bảng cân đối & B01-DN cân khớp 100%
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5" /> Cần kiểm tra cân đối số dư đầu kỳ
              </>
            )}
          </div>
          <button
            onClick={() => onNavigate('practice')}
            className="flex items-center gap-1.5 rounded-md bg-emerald-50 px-3 py-1.5 text-[12.5px] font-semibold text-[#2ca01c] ring-1 ring-emerald-200 hover:bg-emerald-100"
          >
            <GraduationCap className="h-4 w-4" />
            Bài tập thực hành ({completedEx}/{PRACTICE_EXERCISES.length})
          </button>
        </div>
      </div>

      {/* 4 Main KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          onClick={() => onNavigate('bank')}
          className="cursor-pointer rounded-xl border border-[#e0e3e8] bg-white p-4 shadow-xs transition hover:border-[#2ca01c]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-gray-500">Tổng tiền (111 + 112)</span>
            <div className="rounded-lg bg-emerald-50 p-2 text-[#2ca01c]">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-[22px] font-bold text-gray-900 num">{formatVND(totalCash)} ₫</div>
          <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-gray-500">
            <span>TM: {formatVND(cash111)}</span>
            <span>TG: {formatVND(bank112)}</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('sales')}
          className="cursor-pointer rounded-xl border border-[#e0e3e8] bg-white p-4 shadow-xs transition hover:border-blue-400"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-gray-500">Tổng doanh thu & thu nhập</span>
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-[22px] font-bold text-blue-700 num">
            {formatVND(b02.totalRevenue)} ₫
          </div>
          <div className="mt-1.5 text-[11.5px] text-gray-500">TK 511, 515, 711 (đã trừ 521)</div>
        </div>

        <div
          onClick={() => onNavigate('reports')}
          className="cursor-pointer rounded-xl border border-[#e0e3e8] bg-white p-4 shadow-xs transition hover:border-rose-400"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-gray-500">Tổng chi phí phát sinh</span>
            <div className="rounded-lg bg-rose-50 p-2 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-[22px] font-bold text-rose-600 num">
            {formatVND(b02.totalExpense)} ₫
          </div>
          <div className="mt-1.5 text-[11.5px] text-gray-500">Giá vốn 632, 641, 642, 635, 811, 821</div>
        </div>

        <div
          onClick={() => onNavigate('reports')}
          className="cursor-pointer rounded-xl border border-[#e0e3e8] bg-white p-4 shadow-xs transition hover:border-emerald-500"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-gray-500">Lợi nhuận sau thuế tạm tính</span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <PiggyBank className="h-4 w-4" />
            </div>
          </div>
          <div
            className={`mt-2 text-[22px] font-bold num ${
              b02.netProfit >= 0 ? 'text-[#2ca01c]' : 'text-rose-600'
            }`}
          >
            {formatVND(b02.netProfit)} ₫
          </div>
          <div className="mt-1.5 text-[11.5px] text-gray-500">
            Biên LN:{' '}
            {b02.totalRevenue > 0 ? `${((b02.netProfit / b02.totalRevenue) * 100).toFixed(1)}%` : '0%'}
          </div>
        </div>
      </div>

      {/* Secondary Row: AR / AP / Inventory */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div
          onClick={() => onNavigate('sales')}
          className="flex cursor-pointer items-center justify-between rounded-xl border border-[#e0e3e8] bg-white px-4 py-3.5 shadow-xs hover:border-[#2ca01c]"
        >
          <div>
            <div className="text-[12px] font-medium text-gray-500">Nợ phải thu khách hàng (TK 131)</div>
            <div className="mt-1 text-[18px] font-bold text-gray-900 num">{formatVND(ar131)} ₫</div>
          </div>
          <ArrowDownLeft className="h-8 w-8 rounded-full bg-blue-50 p-1.5 text-blue-600" />
        </div>
        <div
          onClick={() => onNavigate('purchase')}
          className="flex cursor-pointer items-center justify-between rounded-xl border border-[#e0e3e8] bg-white px-4 py-3.5 shadow-xs hover:border-[#2ca01c]"
        >
          <div>
            <div className="text-[12px] font-medium text-gray-500">Nợ phải trả nhà cung cấp (TK 331)</div>
            <div className="mt-1 text-[18px] font-bold text-gray-900 num">{formatVND(ap331)} ₫</div>
          </div>
          <ArrowUpRight className="h-8 w-8 rounded-full bg-orange-50 p-1.5 text-orange-600" />
        </div>
        <div
          onClick={() => onNavigate('inventory')}
          className="flex cursor-pointer items-center justify-between rounded-xl border border-[#e0e3e8] bg-white px-4 py-3.5 shadow-xs hover:border-[#2ca01c]"
        >
          <div>
            <div className="text-[12px] font-medium text-gray-500">Giá trị hàng tồn kho (TK 156)</div>
            <div className="mt-1 text-[18px] font-bold text-gray-900 num">{formatVND(inv156)} ₫</div>
          </div>
          <Package className="h-8 w-8 rounded-full bg-cyan-50 p-1.5 text-cyan-600" />
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-[#e0e3e8] bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-gray-800">
              Kết quả kinh doanh (Triệu VNĐ)
            </h3>
            <button
              onClick={() => onNavigate('reports')}
              className="text-[12px] font-medium text-[#0075c0] hover:underline"
            >
              Xem B02-DN →
            </button>
          </div>
          <div className="h-60 min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
              <BarChart data={pnlChartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <ReferenceLine y={0} stroke="#cbd5e1" />
                <Tooltip formatter={(val: number) => `${val.toLocaleString('vi-VN')} triệu ₫`} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={64}>
                  <Cell fill="#0075c0" />
                  <Cell fill="#ef4444" />
                  <Cell fill={b02.netProfit >= 0 ? '#2ca01c' : '#e11d48'} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-[#e0e3e8] bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-gray-800">
              Cơ cấu Tiền & Tiền gửi (Chuẩn TT99: 111 / 112 / 128)
            </h3>
            <button
              onClick={() => onNavigate('reports')}
              className="text-[12px] font-medium text-[#0075c0] hover:underline"
            >
              Xem B03-DN →
            </button>
          </div>
          <div className="h-60 min-w-0">
            {cashPieData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-[13px] text-gray-400">
                Chưa có số dư tiền mặt hoặc tiền gửi ngân hàng
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                <PieChart>
                  <Pie
                    data={cashPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {cashPieData.map((d, idx) => (
                      <Cell key={d.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => `${formatVND(val)} ₫`} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions & Recent Vouchers */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[#e0e3e8] bg-white p-4 shadow-xs">
          <h3 className="mb-3 text-[14px] font-bold text-gray-800">Nghiệp vụ nhanh</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Lập Phiếu thu', type: 'CASH_RECEIPT' as VoucherType },
              { label: 'Lập Phiếu chi', type: 'CASH_PAYMENT' as VoucherType },
              { label: 'Báo Có NH', type: 'BANK_RECEIPT' as VoucherType },
              { label: 'Báo Nợ NH', type: 'BANK_PAYMENT' as VoucherType },
              { label: 'Mua hàng hóa', type: 'PURCHASE' as VoucherType },
              { label: 'Bán hàng hóa', type: 'SALE' as VoucherType },
            ].map((b) => (
              <button
                key={b.type}
                onClick={() => onCreateVoucher(b.type)}
                className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[12.5px] font-medium text-gray-700 hover:border-[#2ca01c] hover:bg-emerald-50 hover:text-[#2ca01c]"
              >
                <Plus className="h-3.5 w-3.5" /> {b.label}
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-[12px] text-emerald-900">
            <div className="font-bold">Điểm mới Thông tư 99/2025/TT-BTC:</div>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11.5px]">
              <li>B01-DN đổi tên thành <strong>Báo cáo tình hình tài chính</strong>.</li>
              <li>TK 112 đổi tên thành <strong>Tiền gửi không kỳ hạn</strong>.</li>
              <li>Bổ sung TK <strong>215</strong>, <strong>2414</strong>, <strong>332</strong>, <strong>82112</strong>.</li>
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-[#e0e3e8] bg-white p-4 shadow-xs lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-gray-800">Chứng từ phát sinh gần nhất</h3>
            <button
              onClick={() => onNavigate('general')}
              className="text-[12px] font-medium text-[#0075c0] hover:underline"
            >
              Xem tất cả ({vouchers.length}) →
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {vouchers.slice(0, 6).map((v) => {
              const total = v.lines.reduce((s, l) => s + l.amount, 0);
              return (
                <div
                  key={v.id}
                  onClick={() => onEditVoucher(v)}
                  className="flex cursor-pointer items-center justify-between gap-3 py-2.5 hover:bg-gray-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12px] font-bold text-[#0075c0]">
                        {v.voucherNo}
                      </span>
                      <span className="text-[11.5px] text-gray-400">{formatDateVN(v.postedDate)}</span>
                    </div>
                    <div className="truncate text-[12.5px] text-gray-700">{v.description}</div>
                  </div>
                  <div className="shrink-0 font-semibold text-gray-900 num">{formatVND(total)} ₫</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
