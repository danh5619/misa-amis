import React, { useMemo, useState } from 'react';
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
  ArrowRight,
  Compass,
  ShieldCheck,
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
  computeCrossReconciliation,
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
  const { company, accounts, partners, inventoryItems, vouchers, exerciseAttempts } =
    useAccounting();
  const [selectedFlow, setSelectedFlow] = useState<'purchase' | 'sales' | 'costing' | 'payroll' | 'assets'>('purchase');

  const tb = useMemo(() => computeTrialBalance(accounts, vouchers), [accounts, vouchers]);
  const b02 = useMemo(() => computeIncomeStatementB02(accounts, vouchers), [accounts, vouchers]);
  const b01 = useMemo(
    () => computeBalanceSheetB01(accounts, vouchers, undefined, partners),
    [accounts, vouchers, partners]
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

      {/* Interactive 5-Step Data Journey & 5 Cross-Module Accounting Flows */}
      <div className="rounded-xl border border-emerald-200/80 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-100 p-1.5 text-[#2ca01c]">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-gray-900">
                Bản đồ phần mềm kế toán: Hành trình 5 bước của số liệu & 5 Dòng nghiệp vụ xuyên phân hệ
              </h3>
              <p className="text-[11.5px] text-gray-500">
                Nguyên lý: <strong>“Phân hệ là chỗ nhập, Sổ cái là chỗ gặp nhau”</strong> • Quy tắc vàng:{' '}
                <strong>“Biết việc đang ở bước nào thì biết mở phân hệ nào”</strong>
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('general')}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
              recon.errorCount > 0
                ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                : recon.warningCount > 0 || recon.draftVoucherCount > 0
                  ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                  : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Đối chiếu 6 sổ:{' '}
            {recon.errorCount > 0
              ? `${recon.errorCount} lỗi nghiêm trọng`
              : recon.warningCount > 0
                ? `${recon.warningCount} lưu ý cần rà soát`
                : 'Khớp sạch 100%'}
          </button>
        </div>

        {/* 5-Step Lifecycle Cards */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              step: 'Bước 1',
              title: 'Khai báo ban đầu',
              desc: `${accounts.length} TK, ${partners.length} đối tượng, ${inventoryItems.length} hàng hóa`,
              module: 'catalog' as ModuleKey,
              ok: tb.totals.openingDebit === tb.totals.openingCredit,
              badge: tb.totals.openingDebit === tb.totals.openingCredit ? 'Đầu kỳ cân' : 'Lệch đầu kỳ',
            },
            {
              step: 'Bước 2',
              title: 'Nhập 8 phân hệ hằng ngày',
              desc: 'Mua, Bán, Kho, Quỹ/NH, TSCĐ, Lương, Giá thành, Thuế',
              module: 'purchase' as ModuleKey,
              ok: true,
              badge: `${vouchers.length} chứng từ`,
            },
            {
              step: 'Bước 3',
              title: 'Hội tụ về Sổ cái',
              desc: 'Mọi phân hệ tự động đổ về Sổ cái & Sổ chi tiết',
              module: 'reports' as ModuleKey,
              ok: tb.isBalanced,
              badge: tb.isBalanced ? 'Nợ = Có' : 'Kiểm tra',
            },
            {
              step: 'Bước 4',
              title: 'Cuối kỳ, Đối chiếu & Khóa sổ',
              desc: 'KH/PB → Giá vốn → Kết chuyển 911 → Đối chiếu 6 sổ',
              module: 'general' as ModuleKey,
              ok: recon.errorCount === 0,
              badge: company?.lockedUntil ? `Khóa ${formatDateVN(company.lockedUntil)}` : 'Chưa khóa sổ',
            },
            {
              step: 'Bước 5',
              title: 'Xuất 4 nhóm Báo cáo',
              desc: 'Tờ khai thuế, BCTC TT99, Công nợ/Kho, Quản trị',
              module: 'reports' as ModuleKey,
              ok: b01.isBalanced,
              badge: b01.isBalanced ? 'B01 cân khớp' : 'Cần rà soát',
            },
          ].map((s) => (
            <button
              key={s.step}
              onClick={() => onNavigate(s.module)}
              className="group flex flex-col justify-between rounded-lg border border-gray-200 bg-slate-50/70 p-2.5 text-left transition hover:border-[#2ca01c] hover:bg-emerald-50/40"
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10.5px] font-bold uppercase text-[#2ca01c]">{s.step}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      s.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {s.badge}
                  </span>
                </div>
                <div className="mt-1 text-[12.5px] font-bold text-gray-900 group-hover:text-[#2ca01c]">
                  {s.title}
                </div>
                <div className="mt-0.5 text-[11px] leading-snug text-gray-500">{s.desc}</div>
              </div>
            </button>
          ))}
        </div>

        {/* Interactive 5 Cross-Module Flows */}
        <div className="mt-3 rounded-lg border border-gray-100 bg-slate-50/80 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] font-bold uppercase tracking-wide text-gray-600">
              5 Dòng nghiệp vụ xuyên phân hệ (Trái → Phải → Đổ về Sổ cái):
            </span>
            <div className="flex flex-wrap gap-1">
              {[
                { id: 'purchase', label: '1. Mua hàng' },
                { id: 'sales', label: '2. Bán hàng' },
                { id: 'costing', label: '3. Dịch vụ / Sản xuất' },
                { id: 'payroll', label: '4. Tiền lương' },
                { id: 'assets', label: '5. Tài sản CĐ' },
              ].map((fl) => (
                <button
                  key={fl.id}
                  onClick={() =>
                    setSelectedFlow(fl.id as 'purchase' | 'sales' | 'costing' | 'payroll' | 'assets')
                  }
                  className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition ${
                    selectedFlow === fl.id
                      ? 'bg-[#2ca01c] text-white'
                      : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:text-gray-900'
                  }`}
                >
                  {fl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {(
              {
                purchase: [
                  { label: '1. Lập đơn mua / Nhập kho', sub: 'Phân hệ Kho (156/152)', action: () => onCreateVoucher('INVENTORY_IN') },
                  { label: '2. Ghi nhận Hóa đơn mua & VAT', sub: 'Phân hệ Mua hàng (133/331)', action: () => onCreateVoucher('PURCHASE') },
                  { label: '3. Chi trả tiền NCC', sub: 'Quỹ / Ngân hàng (331/111,112)', action: () => onCreateVoucher('BANK_PAYMENT') },
                  { label: '4. Sổ cái & Công nợ phải trả', sub: 'Báo cáo Nợ phải trả', action: () => onNavigate('purchase') },
                ],
                sales: [
                  { label: '1. Chốt đơn & Xuất kho giao hàng', sub: 'Phân hệ Kho (632/156)', action: () => onCreateVoucher('INVENTORY_OUT') },
                  { label: '2. Lập Hóa đơn bán hàng & VAT', sub: 'Phân hệ Bán hàng (131/511/3331)', action: () => onCreateVoucher('SALE') },
                  { label: '3. Thu tiền khách hàng', sub: 'Quỹ / Ngân hàng (111,112/131)', action: () => onCreateVoucher('BANK_RECEIPT') },
                  { label: '4. Sổ cái & Công nợ phải thu', sub: 'Báo cáo Nợ phải thu', action: () => onNavigate('sales') },
                ],
                costing: [
                  { label: '1. Xuất vật tư / Chi phí trực tiếp', sub: 'Kho / Quỹ (Nợ 154)', action: () => onNavigate('costing') },
                  { label: '2. Gom chi phí dở dang', sub: 'Phân hệ Giá thành (TK 154)', action: () => onNavigate('costing') },
                  { label: '3. Tính giá thành / Giá vốn DV', sub: '154 → 155 hoặc 632', action: () => onNavigate('costing') },
                  { label: '4. Nhập kho TP & Sổ cái', sub: 'Kho / Bảng giá thành', action: () => onNavigate('inventory') },
                ],
                payroll: [
                  { label: '1. Chấm công tháng', sub: 'Phân hệ Tiền lương', action: () => onNavigate('payroll') },
                  { label: '2. Tính lương & trích BH/TNCN', sub: '6411/6421 → 334, 338, 3335', action: () => onNavigate('payroll') },
                  { label: '3. Thanh toán lương cho NV', sub: 'Quỹ / Ngân hàng (334/1121)', action: () => onCreateVoucher('BANK_PAYMENT') },
                  { label: '4. Bảng lương & Sổ cái', sub: 'Hội tụ chi phí nhân sự', action: () => onNavigate('reports') },
                ],
                assets: [
                  { label: '1. Mua tài sản cố định', sub: 'Mua hàng / Ngân hàng (211)', action: () => onCreateVoucher('PURCHASE') },
                  { label: '2. Ghi tăng đưa vào sử dụng', sub: 'Phân hệ TSCĐ & CCDC', action: () => onNavigate('assets') },
                  { label: '3. Trích khấu hao / Phân bổ kỳ', sub: '6414/6424 → 214, 242', action: () => onNavigate('assets') },
                  { label: '4. Thanh lý / Nhượng bán', sub: '214, 811 / 211 + 711', action: () => onNavigate('assets') },
                ],
              }[selectedFlow]
            ).map((node, idx, arr) => (
              <React.Fragment key={node.label}>
                <button
                  onClick={node.action}
                  className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-left transition hover:border-[#2ca01c] hover:bg-emerald-50"
                >
                  <div className="text-[12px] font-bold text-gray-900">{node.label}</div>
                  <div className="text-[10.5px] text-gray-500">{node.sub}</div>
                </button>
                {idx < arr.length - 1 && (
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#2ca01c]" />
                )}
              </React.Fragment>
            ))}
          </div>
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
