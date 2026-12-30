import type { DocumentKind, VoucherType } from '../types/accounting';

export function formatVND(amount: number): string {
  if (!Number.isFinite(amount)) return '0';
  const rounded = Math.round(amount);
  if (rounded === 0) return '0';
  const sign = rounded < 0 ? '-' : '';
  return sign + Math.abs(rounded).toLocaleString('vi-VN');
}

export function formatCurrency(amount: number): string {
  return `${formatVND(amount)} ₫`;
}

export function formatDateVN(isoDate?: string): string {
  if (!isoDate) return '';
  const datePart = isoDate.split('T')[0];
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function parseSafeNonNegativeNumber(raw: string | number, fallback = 0): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? raw : fallback;
  }
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

export function getMonthEndISO(month: string): string | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${String(lastDay).padStart(2, '0')}`;
}

/**
 * Ngăn CSV / Excel formula injection (ô bắt đầu bằng =, +, -, @, tab, CR)
 */
export function sanitizeCsvCell(value: unknown, isNumeric = false): string {
  const str = String(value ?? '');
  const safe = !isNumeric && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const VOUCHER_META: Record<VoucherType, { prefix: string; label: string; color: string }> = {
  CASH_RECEIPT: { prefix: 'PT', label: 'Phiếu thu', color: 'bg-emerald-100 text-emerald-800' },
  CASH_PAYMENT: { prefix: 'PC', label: 'Phiếu chi', color: 'bg-rose-100 text-rose-800' },
  BANK_RECEIPT: { prefix: 'BC', label: 'Thu tiền gửi (Báo Có)', color: 'bg-teal-100 text-teal-800' },
  BANK_PAYMENT: { prefix: 'BN', label: 'Chi tiền gửi (Báo Nợ)', color: 'bg-orange-100 text-orange-800' },
  PURCHASE: { prefix: 'MH', label: 'Chứng từ mua hàng', color: 'bg-indigo-100 text-indigo-800' },
  SALE: { prefix: 'BH', label: 'Chứng từ bán hàng', color: 'bg-blue-100 text-blue-800' },
  INVENTORY_IN: { prefix: 'NK', label: 'Phiếu nhập kho', color: 'bg-cyan-100 text-cyan-800' },
  INVENTORY_OUT: { prefix: 'XK', label: 'Phiếu xuất kho', color: 'bg-amber-100 text-amber-800' },
  DEPRECIATION: { prefix: 'KH', label: 'Khấu hao / Phân bổ', color: 'bg-purple-100 text-purple-800' },
  PAYROLL: { prefix: 'TL', label: 'Hạch toán lương & BH', color: 'bg-fuchsia-100 text-fuchsia-800' },
  TAX: { prefix: 'TH', label: 'Khấu trừ / Nộp thuế', color: 'bg-yellow-100 text-yellow-800' },
  CLOSING: { prefix: 'KC', label: 'Kết chuyển lãi lỗ', color: 'bg-violet-100 text-violet-800' },
  ADVANCE_SETTLEMENT: { prefix: 'QTTU', label: 'Quyết toán tạm ứng', color: 'bg-emerald-100 text-emerald-900' },
  GENERAL: { prefix: 'NVK', label: 'Chứng từ nghiệp vụ khác', color: 'bg-slate-100 text-slate-800' },
};

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  VAT_INVOICE: 'Hóa đơn GTGT',
  SALES_INVOICE: 'Hóa đơn bán hàng',
  BILL_RECEIPT: 'Bill / Vé / Biên lai',
  DELIVERY_NOTE: 'Phiếu giao hàng / Nghiệm thu',
  ADVANCE_REQUEST: 'Đề nghị tạm ứng / QĐ công tác',
  CONTRACT: 'Hợp đồng / Phụ lục',
};

export function getNextVoucherNo(voucherType: VoucherType, existingNos: string[]): string {
  const prefix = VOUCHER_META[voucherType].prefix;
  let maxNum = 0;
  for (const no of existingNos) {
    if (no.startsWith(prefix)) {
      const match = no.slice(prefix.length).match(/^(\d+)/);
      if (match) {
        const n = parseInt(match[1], 10);
        if (!Number.isNaN(n) && n > maxNum) maxNum = n;
      }
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatCountdownMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Quy đổi thời gian đã trôi trong ngày giả lập (mặc định 30 phút = 1 ngày làm việc)
 * sang đồng hồ giờ hành chính Việt Nam (08:00 → 17:30 = 570 phút hành chính).
 */
export function formatVirtualOfficeTime(elapsedSec: number, dayDurationMin: number): string {
  const totalDaySec = Math.max(60, dayDurationMin * 60);
  const ratio = Math.min(1, Math.max(0, elapsedSec / totalDaySec));
  const officeMinutes = Math.round(8 * 60 + ratio * (9.5 * 60)); // 08:00 -> 17:30
  const hh = Math.floor(officeMinutes / 60);
  const mm = officeMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
