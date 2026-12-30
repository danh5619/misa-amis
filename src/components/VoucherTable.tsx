import React, { useMemo, useState } from 'react';
import { Search, Edit3, Trash2, CheckCircle, PauseCircle, Paperclip } from 'lucide-react';
import type { Voucher, VoucherType } from '../types/accounting';
import { formatDateVN, formatVND, VOUCHER_META } from '../utils/format';

interface VoucherTableProps {
  vouchers: Voucher[];
  onEdit: (v: Voucher) => void;
  onDelete: (id: string) => void;
  onToggleStatus: (id: string) => void;
  emptyText?: string;
  showTypeFilter?: boolean;
}

export const VoucherTable: React.FC<VoucherTableProps> = ({
  vouchers,
  onEdit,
  onDelete,
  onToggleStatus,
  emptyText = 'Chưa có chứng từ nào trong phân hệ này.',
  showTypeFilter = false,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'POSTED' | 'DRAFT'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | VoucherType>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && v.voucherType !== typeFilter) return false;
      if (fromDate && v.postedDate < fromDate) return false;
      if (toDate && v.postedDate > toDate) return false;
      if (!q) return true;
      return (
        v.voucherNo.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        (v.partnerName ?? '').toLowerCase().includes(q) ||
        v.lines.some((l) => l.debitAccount.includes(q) || l.creditAccount.includes(q))
      );
    });
  }, [vouchers, query, statusFilter, typeFilter, fromDate, toDate]);

  const grandTotal = filtered.reduce(
    (sum, v) => sum + v.lines.reduce((s, l) => s + l.amount, 0),
    0
  );

  return (
    <div className="rounded-lg border border-[#e0e3e8] bg-white shadow-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-2.5">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm số CT, diễn giải, đối tượng, số TK..."
            className="w-full rounded-md border border-gray-300 py-1.5 pr-3 pl-8 text-[12.5px] focus:border-[#2ca01c] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            title="Từ ngày"
            className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-[12px]"
          />
          <span className="text-gray-400">→</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            title="Đến ngày"
            className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-[12px]"
          />
          {showTypeFilter && (
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | VoucherType)}
              className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-[12px]"
            >
              <option value="ALL">Tất cả loại CT</option>
              {Object.entries(VOUCHER_META).map(([k, m]) => (
                <option key={k} value={k}>
                  {m.label} ({m.prefix})
                </option>
              ))}
            </select>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'POSTED' | 'DRAFT')}
            className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[12px]"
          >
            <option value="ALL">Tất cả ({vouchers.length})</option>
            <option value="POSTED">Đã ghi sổ</option>
            <option value="DRAFT">Chưa ghi sổ (Nháp)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
            <tr className="border-b border-gray-200">
              <th className="px-3.5 py-2.5">Ngày HT</th>
              <th className="px-3.5 py-2.5">Số CT</th>
              <th className="px-3.5 py-2.5">Loại</th>
              <th className="px-3.5 py-2.5">Diễn giải</th>
              <th className="px-3.5 py-2.5">Đối tượng</th>
              <th className="px-3.5 py-2.5">Định khoản</th>
              <th className="px-3.5 py-2.5 text-right">Tổng tiền</th>
              <th className="px-3.5 py-2.5 text-center">Trạng thái</th>
              <th className="px-3.5 py-2.5 text-right">Chức năng</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-gray-400">
                  {emptyText}
                </td>
              </tr>
            ) : (
              filtered.map((v) => {
                const total = v.lines.reduce((s, l) => s + l.amount, 0);
                const meta = VOUCHER_META[v.voucherType];
                const pairs = Array.from(
                  new Set(v.lines.map((l) => `${l.debitAccount}/${l.creditAccount}`))
                ).slice(0, 3);
                return (
                  <tr
                    key={v.id}
                    className={`transition-colors hover:bg-emerald-50/40 ${
                      v.status === 'DRAFT' ? 'bg-amber-50/30 text-gray-500' : ''
                    }`}
                  >
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-gray-700 num">
                      {formatDateVN(v.postedDate)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <button
                        onClick={() => onEdit(v)}
                        className="font-mono font-bold text-[#0075c0] hover:underline"
                      >
                        {v.voucherNo}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-medium ${meta.color}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="max-w-xs px-3.5 py-2.5 font-medium text-gray-800" title={v.description}>
                      <div className="truncate">{v.description}</div>
                      {(v.invoice || (v.attachments && v.attachments.length > 0)) && (
                        <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[10.5px] font-medium text-blue-700">
                          <Paperclip className="h-3 w-3" />
                          {v.attachments && v.attachments.length > 0
                            ? `${v.attachments.length} HĐ/Bill đính kèm`
                            : `HĐ ${v.invoice?.invoiceNo}`}
                        </div>
                      )}
                    </td>
                    <td className="max-w-[170px] truncate px-3.5 py-2.5 text-gray-600" title={v.partnerName}>
                      {v.partnerName || '—'}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11.5px] text-gray-600">
                      {pairs.join(', ')}
                      {v.lines.length > 3 ? '…' : ''}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold text-gray-900 num">
                      {formatVND(total)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-center">
                      {v.status === 'POSTED' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle className="h-3 w-3" /> Đã ghi sổ
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                          <PauseCircle className="h-3 w-3" /> Nháp
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onEdit(v)}
                          className="rounded p-1 text-blue-600 hover:bg-blue-50"
                          title="Xem / Sửa"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => onToggleStatus(v.id)}
                          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-gray-600 hover:bg-gray-100"
                          title={v.status === 'POSTED' ? 'Bỏ ghi sổ' : 'Ghi sổ'}
                        >
                          {v.status === 'POSTED' ? 'Bỏ ghi' : 'Ghi sổ'}
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Xóa chứng từ ${v.voucherNo}?`)) onDelete(v.id);
                          }}
                          className="rounded p-1 text-rose-500 hover:bg-rose-50"
                          title="Xóa chứng từ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot className="border-t border-gray-200 bg-[#f8f9fb] font-bold">
              <tr>
                <td colSpan={6} className="px-3.5 py-2.5 text-right text-gray-700">
                  Tổng cộng ({filtered.length} chứng từ):
                </td>
                <td className="px-3.5 py-2.5 text-right text-[#2ca01c] num">{formatVND(grandTotal)}</td>
                <td colSpan={2}></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};
