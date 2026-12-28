import type { VoucherType } from '../types/accounting';

export function formatVND(amount: number): string {
  const rounded = Math.round(amount || 0);
  if (rounded === 0) return '0';
  const sign = rounded < 0 ? '-' : '';
  return sign + Math.abs(rounded).toLocaleString('vi-VN');
}

export function formatCurrency(amount: number): string {
  return `${formatVND(amount)} ₫`;
}

export function formatDateVN(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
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
  GENERAL: { prefix: 'NVK', label: 'Chứng từ nghiệp vụ khác', color: 'bg-slate-100 text-slate-800' },
};

export function getNextVoucherNo(voucherType: VoucherType, existingNos: string[]): string {
  const prefix = VOUCHER_META[voucherType].prefix;
  let maxNum = 0;
  for (const no of existingNos) {
    if (no.startsWith(prefix)) {
      const n = parseInt(no.slice(prefix.length).replace(/\D/g, ''), 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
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
