import React, { useState } from 'react';
import {
  LayoutDashboard,
  Wallet,
  Landmark,
  ShoppingCart,
  Receipt,
  Package,
  FileSpreadsheet,
  Building2,
  Users,
  BookOpen,
  BarChart3,
  FolderTree,
  GraduationCap,
  Settings,
  Plus,
  Download,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
  ChevronLeft,
  ChevronRight,
  BellRing,
  Factory,
} from 'lucide-react';
import type { ModuleKey, VoucherType } from '../types/accounting';
import { useAccounting } from '../context/AccountingContext';
import { PRACTICE_EXERCISES } from '../data/practiceExercises';
import {
  formatCountdownMMSS,
  formatVirtualOfficeTime,
  todayISO,
} from '../utils/format';

interface LayoutProps {
  activeModule: ModuleKey;
  onSelectModule: (m: ModuleKey) => void;
  onQuickCreateVoucher: (type: VoucherType) => void;
  onOpenUrgentDrawer: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { key: ModuleKey; label: string; icon: React.FC<{ className?: string }>; section?: string }[] = [
  { key: 'dashboard', label: 'Tổng quan & Bản đồ 5 bước', icon: LayoutDashboard, section: 'TỔNG QUAN' },
  // Bước 1: Khai báo ban đầu
  { key: 'catalog', label: 'Danh mục & Số dư đầu kỳ', icon: FolderTree, section: 'BƯỚC 1 • KHAI BÁO BAN ĐẦU' },
  { key: 'settings', label: 'Thiết lập & Sao lưu', icon: Settings },
  // Bước 2: 8 phân hệ nghiệp vụ hằng ngày
  { key: 'purchase', label: 'Mua hàng (331)', icon: ShoppingCart, section: 'BƯỚC 2 • 8 PHÂN HỆ NGHIỆP VỤ' },
  { key: 'sales', label: 'Bán hàng (131)', icon: Receipt },
  { key: 'inventory', label: 'Quản lý kho (156/632)', icon: Package },
  { key: 'cash', label: 'Quỹ tiền mặt (111)', icon: Wallet },
  { key: 'bank', label: 'Tiền gửi NH (112)', icon: Landmark },
  { key: 'assets', label: 'Tài sản & CCDC (211/242)', icon: Building2 },
  { key: 'payroll', label: 'Tiền lương (334/338)', icon: Users },
  { key: 'costing', label: 'Giá thành (154→155/632)', icon: Factory },
  { key: 'tax', label: 'Thuế GTGT (133/3331)', icon: FileSpreadsheet },
  // Bước 3 & 4: Sổ cái hội tụ, cuối kỳ & đối chiếu khóa sổ
  { key: 'general', label: 'Tổng hợp, Đối chiếu & Khóa sổ', icon: BookOpen, section: 'BƯỚC 3–4 • SỔ CÁI & CUỐI KỲ' },
  // Bước 5: Ra kết quả báo cáo & thực hành
  { key: 'reports', label: 'Báo cáo & Sổ sách', icon: BarChart3, section: 'BƯỚC 5 • BÁO CÁO & THỰC HÀNH' },
  { key: 'practice', label: 'Thực hành định khoản', icon: GraduationCap },
];

export const Layout: React.FC<LayoutProps> = ({
  activeModule,
  onSelectModule,
  onQuickCreateVoucher,
  onOpenUrgentDrawer,
  children,
}) => {
  const {
    company,
    exerciseAttempts,
    urgentTaskStates,
    simDay,
    simElapsedSec,
    simDayDurationMin,
    simRunning,
    toasts,
    dismissToast,
    exportJSON,
    notify,
  } = useAccounting();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);

  const completedCount = exerciseAttempts.filter((a) => a.completed).length;
  const pendingUrgentCount = urgentTaskStates.filter((s) => s.status === 'PENDING').length;
  const virtualClock = formatVirtualOfficeTime(simElapsedSec, simDayDurationMin);
  const remainingDaySec = Math.max(0, Math.max(60, simDayDurationMin * 60) - simElapsedSec);

  const handleQuickExport = async () => {
    try {
      const payload = await exportJSON();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `misa-amis-tt99-backup-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Đã xuất file sao lưu dữ liệu kế toán (.json).');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Lỗi khi xuất sao lưu.', 'error');
    }
  };

  return (
    <div className="app-shell flex h-dvh w-full overflow-hidden bg-[#f4f5f8]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* MISA AMIS Signature Charcoal Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#393a3d] text-white transition-all duration-200 lg:static ${
          collapsed ? 'w-[64px]' : 'w-[244px]'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="flex h-[52px] items-center justify-between border-b border-white/10 px-3">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2ca01c] font-bold text-white shadow-sm">
              M
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-[14px] font-bold tracking-tight text-white">
                  AMIS Kế toán
                </div>
                <div className="truncate text-[10px] font-medium text-[#8ee682]">
                  Local • TT99/2025
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded p-1 text-gray-300 hover:bg-white/10 hover:text-white lg:block"
            title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-gray-300 hover:bg-white/10 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Items grouped by the 5-Step Accounting Software Lifecycle */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.key;
            return (
              <React.Fragment key={item.key}>
                {item.section && !collapsed && (
                  <div className="mt-2.5 mb-1 px-2.5 text-[9.5px] font-bold tracking-wider text-gray-400/90 uppercase first:mt-0.5">
                    {item.section}
                  </div>
                )}
                <button
                  onClick={() => {
                    onSelectModule(item.key);
                    setMobileOpen(false);
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[12.5px] font-medium transition-colors ${
                    active
                      ? 'bg-[#58595d] text-white'
                      : 'text-gray-300 hover:bg-[#4b4d52] hover:text-white'
                  }`}
                >
                  {active && (
                    <span className="absolute inset-y-1 left-0 w-1 rounded-r bg-[#2ca01c]" />
                  )}
                  <Icon
                    className={`h-[17px] w-[17px] shrink-0 ${
                      active ? 'text-[#4ade80]' : 'text-gray-400 group-hover:text-white'
                    }`}
                  />
                  {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {!collapsed && item.key === 'practice' && (
                    <span className="rounded-full bg-[#2ca01c]/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {completedCount}/{PRACTICE_EXERCISES.length}
                    </span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Bottom standard info */}
        {!collapsed && (
          <div className="border-t border-white/10 px-3 py-2.5 text-[11px] text-gray-400">
            <div className="flex items-center justify-between">
              <span>Chế độ kế toán:</span>
              <span className="font-semibold text-[#8ee682]">TT99/2025</span>
            </div>
            <div className="mt-0.5 flex items-center justify-between">
              <span>Lưu trữ:</span>
              <span className="text-gray-300">IndexedDB Local</span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="no-print flex h-[52px] shrink-0 items-center justify-between border-b border-[#e0e3e8] bg-white px-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-gray-600 hover:bg-gray-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[14px] font-bold text-gray-900">
                  {company?.name ?? 'MISA AMIS Kế toán Local'}
                </h1>
                <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#2ca01c] ring-1 ring-emerald-200 sm:inline-block">
                  TT99/2025/TT-BTC
                </span>
                <span className="hidden rounded bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600 md:inline-block">
                  Năm TC {company?.fiscalYear ?? 2026}
                </span>
              </div>
              {company?.taxCode && (
                <div className="hidden text-[11px] text-gray-500 sm:block">
                  MST: {company.taxCode} • Tính giá xuất kho:{' '}
                  {company.costingMethod === 'BQGQ' ? 'Bình quân gia quyền' : 'FIFO'}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Workday Clock & Daily Task Schedule Button */}
            <button
              onClick={onOpenUrgentDrawer}
              className={`relative flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12px] font-semibold transition ${
                pendingUrgentCount > 0
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/70'
              }`}
              title={`Công việc kế toán phát sinh ngẫu nhiên theo ngày (1 ngày = ${simDayDurationMin} phút) — Bấm để xem & nạp thêm việc`}
            >
              <BellRing
                className={`h-4 w-4 shrink-0 ${
                  pendingUrgentCount > 0 ? 'animate-pulse text-amber-600' : 'text-[#2ca01c]'
                }`}
              />
              <span className="hidden items-center gap-1.5 sm:inline-flex">
                <span>Ngày {simDay}</span>
                <span className="text-gray-300">•</span>
                <span className="font-mono text-[#0075c0]">{virtualClock}</span>
                <span className="hidden rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10.5px] text-gray-600 ring-1 ring-gray-200 md:inline">
                  {simRunning ? `còn ${formatCountdownMMSS(remainingDaySec)}` : 'tạm dừng'}
                </span>
              </span>
              {pendingUrgentCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10.5px] font-bold text-white">
                  {pendingUrgentCount}
                </span>
              )}
            </button>

            {/* Quick Create Dropdown */}
            <div className="relative">
              <button
                onClick={() => setQuickMenuOpen((o) => !o)}
                className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-1.5 text-[13px] font-semibold text-white shadow-xs transition hover:bg-[#248a16]"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Thêm chứng từ</span>
              </button>
              {quickMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setQuickMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-40 mt-1.5 w-56 rounded-lg border border-gray-200 bg-white py-1.5 shadow-lg">
                    {[
                      { type: 'CASH_RECEIPT' as VoucherType, label: 'Phiếu thu tiền mặt (PT)' },
                      { type: 'CASH_PAYMENT' as VoucherType, label: 'Phiếu chi tiền mặt (PC)' },
                      { type: 'BANK_RECEIPT' as VoucherType, label: 'Thu tiền gửi — Báo Có (BC)' },
                      { type: 'BANK_PAYMENT' as VoucherType, label: 'Chi tiền gửi — Báo Nợ (BN)' },
                      { type: 'PURCHASE' as VoucherType, label: 'Chứng từ mua hàng (MH)' },
                      { type: 'SALE' as VoucherType, label: 'Chứng từ bán hàng (BH)' },
                      { type: 'INVENTORY_IN' as VoucherType, label: 'Phiếu nhập kho (NK)' },
                      { type: 'INVENTORY_OUT' as VoucherType, label: 'Phiếu xuất kho (XK)' },
                      { type: 'ADVANCE_SETTLEMENT' as VoucherType, label: 'Quyết toán tạm ứng (QTTU)' },
                      { type: 'GENERAL' as VoucherType, label: 'Chứng từ nghiệp vụ khác (NVK)' },
                    ].map((opt) => (
                      <button
                        key={opt.type}
                        onClick={() => {
                          setQuickMenuOpen(false);
                          onQuickCreateVoucher(opt.type);
                        }}
                        className="flex w-full items-center px-3.5 py-2 text-left text-[13px] text-gray-700 hover:bg-emerald-50 hover:text-[#2ca01c]"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <button
              onClick={handleQuickExport}
              className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[12.5px] font-medium text-gray-700 hover:bg-gray-50"
              title="Sao lưu nhanh toàn bộ dữ liệu ra file JSON"
            >
              <Download className="h-4 w-4 text-gray-500" />
              <span className="hidden md:inline">Sao lưu JSON</span>
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 overflow-y-auto p-4 md:p-5">{children}</main>
      </div>

      {/* Toast Notifications */}
      <div className="no-print fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] shadow-lg ${
              t.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : t.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-900'
                  : 'border-blue-200 bg-blue-50 text-blue-900'
            }`}
          >
            {t.type === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
            {t.type === 'error' && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />}
            {t.type === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />}
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismissToast(t.id)} className="text-gray-400 hover:text-gray-600">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
