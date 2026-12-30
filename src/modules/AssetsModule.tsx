import React, { useState } from 'react';
import { Building2, Plus, Calculator, Trash2, X, Edit3, ArchiveX } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { ModuleBlueprintBar } from '../components/ModuleBlueprintBar';
import {
  formatDateVN,
  formatVND,
  generateId,
  parseSafeNonNegativeNumber,
  todayISO,
} from '../utils/format';
import type { AssetKind, FixedAsset, JournalLine, ModuleKey, VoucherType } from '../types/accounting';

interface AssetsModuleProps {
  onNavigate?: (m: ModuleKey) => void;
  onCreatePrefilledVoucher?: (
    type: VoucherType,
    description: string,
    lines: JournalLine[]
  ) => void;
}

export const AssetsModule: React.FC<AssetsModuleProps> = ({
  onNavigate,
  onCreatePrefilledVoucher,
}) => {
  const { fixedAssets, saveFixedAsset, deleteFixedAsset, postMonthlyDepreciation, notify } =
    useAccounting();
  const [filterKind, setFilterKind] = useState<'ALL' | AssetKind>('ALL');
  const [depMonth, setDepMonth] = useState('2026-02');
  const [editingAsset, setEditingAsset] = useState<FixedAsset | null>(null);

  const filtered = fixedAssets.filter((a) => filterKind === 'ALL' || a.kind === filterKind);

  const calcStats = (a: FixedAsset) => {
    const monthly = a.usefulLifeMonths > 0 ? Math.round(a.originalCost / a.usefulLifeMonths) : 0;
    const accumulated =
      a.status === 'FULLY_DEPRECIATED'
        ? a.originalCost
        : Math.min(a.originalCost, a.accumulatedOpening + a.postedMonths.length * monthly);
    const remaining = Math.max(0, a.originalCost - accumulated);
    return { monthly, accumulated, remaining };
  };

  const totalOriginal = filtered.reduce((s, a) => s + a.originalCost, 0);
  const totalAccumulated = filtered.reduce((s, a) => s + calcStats(a).accumulated, 0);
  const totalRemaining = totalOriginal - totalAccumulated;

  const openNewModal = () => {
    setEditingAsset({
      id: generateId('fa'),
      code: '',
      name: '',
      kind: 'TSCD',
      department: 'Phòng Quản lý',
      acquisitionDate: todayISO(),
      originalCost: 50_000_000,
      usefulLifeMonths: 36,
      accumulatedOpening: 0,
      assetAccount: '2112',
      depreciationAccount: '2141',
      expenseAccount: '6424',
      postedMonths: [],
      status: 'ACTIVE',
    });
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAsset) return;
    if (!editingAsset.code.trim() || !editingAsset.name.trim()) {
      notify('Vui lòng nhập Mã và Tên tài sản/CCDC.', 'error');
      return;
    }
    if (!Number.isFinite(editingAsset.originalCost) || editingAsset.originalCost <= 0) {
      notify('Nguyên giá / Giá trị ban đầu phải lớn hơn 0.', 'error');
      return;
    }
    if (!Number.isFinite(editingAsset.usefulLifeMonths) || editingAsset.usefulLifeMonths <= 0) {
      notify('Thời gian khấu hao / phân bổ (tháng) phải lớn hơn 0.', 'error');
      return;
    }
    await saveFixedAsset({
      ...editingAsset,
      code: editingAsset.code.trim(),
      name: editingAsset.name.trim(),
      accumulatedOpening: Math.min(editingAsset.originalCost, Math.max(0, editingAsset.accumulatedOpening || 0)),
    });
    setEditingAsset(null);
  };

  const handleDisposeAsset = async (asset: FixedAsset) => {
    const { accumulated, remaining } = calcStats(asset);
    if (
      !window.confirm(
        `Thanh lý / Ghi giảm "${asset.name}" (Nguyên giá: ${formatVND(asset.originalCost)} đ, Đã khấu hao: ${formatVND(accumulated)} đ, Giá trị còn lại: ${formatVND(remaining)} đ)?`
      )
    ) {
      return;
    }
    await saveFixedAsset({ ...asset, status: 'DISPOSED' });
    if (onCreatePrefilledVoucher) {
      const lines: JournalLine[] = [];
      if (asset.kind === 'TSCD') {
        if (accumulated > 0) {
          lines.push({
            id: generateId('ln'),
            description: `Xóa hao mòn lũy kế khi thanh lý ${asset.name}`,
            debitAccount: asset.depreciationAccount,
            creditAccount: asset.assetAccount,
            amount: accumulated,
          });
        }
        if (remaining > 0) {
          lines.push({
            id: generateId('ln'),
            description: `Giá trị còn lại TSCĐ thanh lý ghi vào Chi phí khác (${asset.name})`,
            debitAccount: '811',
            creditAccount: asset.assetAccount,
            amount: remaining,
          });
        }
      } else if (remaining > 0) {
        lines.push({
          id: generateId('ln'),
          description: `Phân bổ nốt giá trị CCDC báo hỏng/thanh lý (${asset.name})`,
          debitAccount: asset.expenseAccount,
          creditAccount: asset.assetAccount,
          amount: remaining,
        });
      }
      if (lines.length > 0) {
        onCreatePrefilledVoucher(
          'GENERAL',
          `Thanh lý / Ghi giảm ${asset.kind === 'TSCD' ? 'TSCĐ' : 'CCDC'} ${asset.code} - ${asset.name}`,
          lines
        );
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-purple-100 p-2 text-purple-700">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              Phân hệ Tài sản cố định (TSCĐ) & Công cụ dụng cụ (CCDC)
            </h2>
            <p className="text-[12px] text-gray-500">
              Ghi tăng, theo dõi giá trị còn lại và tự động tính khấu hao (TK 214) / phân bổ (TK 242) hàng tháng
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1">
            <span className="text-[12px] font-medium text-gray-600">Kỳ tính:</span>
            <input
              type="month"
              value={depMonth}
              onChange={(e) => setDepMonth(e.target.value)}
              className="text-[12.5px] font-semibold focus:outline-none"
            />
          </div>
          <button
            onClick={() => void postMonthlyDepreciation(depMonth)}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16]"
          >
            <Calculator className="h-4 w-4" /> Tính & Hạch toán KH/PB tháng
          </button>
          <button
            onClick={openNewModal}
            className="flex items-center gap-1.5 rounded-md border border-[#2ca01c] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#2ca01c] hover:bg-emerald-50"
          >
            <Plus className="h-4 w-4" /> Ghi tăng mới
          </button>
        </div>
      </div>

      <ModuleBlueprintBar
        stepBadge="PHÂN HỆ 5/8 • TÀI SẢN & CÔNG CỤ"
        sourceDocs="Hồ sơ mua sắm, Biên bản giao nhận TSCĐ/CCDC, Quyết định thanh lý"
        accountsTouched="211, 213, 214, 242 (đối ứng 6414, 6424, 6423, 811)"
        targetReport="Bảng khấu hao TSCĐ & Phân bổ CCDC định kỳ"
        flowTitle="Dòng nghiệp vụ Tài sản"
        onNavigate={onNavigate}
        flowSteps={[
          { label: 'Mua tài sản', sublabel: 'Mua hàng / NH', module: 'purchase' },
          { label: 'Ghi tăng đưa vào sử dụng', sublabel: 'TSCĐ/CCDC', module: 'assets', active: true, onClick: openNewModal },
          { label: 'Trích khấu hao / Phân bổ', sublabel: 'Hàng tháng', module: 'assets', active: true, onClick: () => void postMonthlyDepreciation(depMonth) },
          { label: 'Thanh lý / Ghi giảm', sublabel: '214, 811 / 211', module: 'assets', active: true },
        ]}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] text-gray-500">Tổng nguyên giá / Giá trị ban đầu</div>
          <div className="mt-1 text-[18px] font-bold text-gray-900 num">{formatVND(totalOriginal)} ₫</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] text-gray-500">Hao mòn / Phân bổ lũy kế</div>
          <div className="mt-1 text-[18px] font-bold text-amber-700 num">{formatVND(totalAccumulated)} ₫</div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="text-[11.5px] font-semibold text-emerald-800">Giá trị còn lại</div>
          <div className="mt-1 text-[18px] font-bold text-[#2ca01c] num">{formatVND(totalRemaining)} ₫</div>
        </div>
      </div>

      <ModuleBlueprintBar
        stepBadge="PHÂN HỆ 5/8 • TÀI SẢN & CÔNG CỤ"
        sourceDocs="Hồ sơ mua sắm, Biên bản giao nhận TSCĐ/CCDC, Quyết định thanh lý"
        accountsTouched="211, 213, 214, 242 (đối ứng 6414, 6424, 6423, 811)"
        targetReport="Bảng khấu hao TSCĐ & Phân bổ CCDC định kỳ"
        flowTitle="Dòng nghiệp vụ Tài sản"
        onNavigate={onNavigate}
        flowSteps={[
          { label: 'Mua tài sản', sublabel: 'Mua hàng / NH', module: 'purchase' },
          { label: 'Ghi tăng đưa vào sử dụng', sublabel: 'TSCĐ/CCDC', module: 'assets', active: true, onClick: openNewModal },
          { label: 'Trích khấu hao / Phân bổ', sublabel: 'Hàng tháng', module: 'assets', active: true, onClick: () => void postMonthlyDepreciation(depMonth) },
          { label: 'Thanh lý / Ghi giảm', sublabel: '214, 811 / 211', module: 'assets', active: true },
        ]}
      />

      {/* Filter Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {[
          { k: 'ALL', label: `Tất cả (${fixedAssets.length})` },
          { k: 'TSCD', label: `Tài sản cố định (${fixedAssets.filter((a) => a.kind === 'TSCD').length})` },
          { k: 'CCDC', label: `Công cụ dụng cụ (${fixedAssets.filter((a) => a.kind === 'CCDC').length})` },
        ].map((t) => (
          <button
            key={t.k}
            onClick={() => setFilterKind(t.k as 'ALL' | AssetKind)}
            className={`border-b-2 px-4 py-2 text-[13px] font-semibold ${
              filterKind === t.k
                ? 'border-[#2ca01c] text-[#2ca01c]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
            <tr className="border-b border-gray-200">
              <th className="px-3 py-2.5">Mã</th>
              <th className="px-3 py-2.5">Loại</th>
              <th className="px-3 py-2.5">Tên tài sản / CCDC</th>
              <th className="px-3 py-2.5">Bộ phận SD</th>
              <th className="px-3 py-2.5">Ngày ghi tăng</th>
              <th className="px-3 py-2.5 text-right">Nguyên giá</th>
              <th className="px-3 py-2.5 text-center">Số kỳ (Th)</th>
              <th className="px-3 py-2.5 text-right">Mức KH/tháng</th>
              <th className="px-3 py-2.5 text-right">Giá trị còn lại</th>
              <th className="px-3 py-2.5 text-center">Định khoản</th>
              <th className="px-3 py-2.5">Đã trích</th>
              <th className="px-3 py-2.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((a) => {
              const { monthly, remaining } = calcStats(a);
              return (
                <tr key={a.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2.5 font-mono font-bold text-[#0075c0]">{a.code}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                        a.kind === 'TSCD'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-cyan-100 text-cyan-800'
                      }`}
                    >
                      {a.kind === 'TSCD' ? 'TSCĐ' : 'CCDC'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-gray-900">
                    {a.name}
                    <span className="ml-1.5 rounded bg-gray-100 px-1 py-0.5 font-mono text-[10.5px] text-gray-500">
                      TK {a.assetAccount}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600">{a.department}</td>
                  <td className="px-3 py-2.5 num">{formatDateVN(a.acquisitionDate)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold num">{formatVND(a.originalCost)}</td>
                  <td className="px-3 py-2.5 text-center num">{a.usefulLifeMonths}</td>
                  <td className="px-3 py-2.5 text-right text-amber-700 num">{formatVND(monthly)}</td>
                  <td className="px-3 py-2.5 text-right font-bold text-[#2ca01c] num">
                    {formatVND(remaining)}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono text-[11.5px] text-gray-600">
                    Nợ {a.expenseAccount} / Có {a.depreciationAccount}
                  </td>
                  <td className="px-3 py-2.5 text-[11.5px] text-gray-500">
                    {a.postedMonths.length > 0 ? a.postedMonths.join(', ') : 'Chưa trích'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    {a.status === 'ACTIVE' && (
                      <button
                        onClick={() => void handleDisposeAsset(a)}
                        className="rounded p-1 text-amber-600 hover:bg-amber-50"
                        title="Thanh lý / Ghi giảm tài sản (Bước 4 vòng đời TSCĐ)"
                      >
                        <ArchiveX className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => setEditingAsset(a)}
                      className="ml-1 rounded p-1 text-blue-600 hover:bg-blue-50"
                      title="Sửa tài sản"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Xóa ${a.name}?`)) void deleteFixedAsset(a.id);
                      }}
                      className="ml-1 rounded p-1 text-rose-500 hover:bg-rose-50"
                      title="Xóa tài sản"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Asset Modal */}
      {editingAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveAsset}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-gray-200 pb-3">
              <h3 className="text-[15px] font-bold text-gray-900">
                {fixedAssets.some((a) => a.id === editingAsset.id)
                  ? `Cập nhật ${editingAsset.code}`
                  : 'Ghi tăng TSCĐ / CCDC mới'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingAsset(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Loại tài sản</label>
                <select
                  value={editingAsset.kind}
                  onChange={(e) => {
                    const k = e.target.value as AssetKind;
                    setEditingAsset({
                      ...editingAsset,
                      kind: k,
                      assetAccount: k === 'TSCD' ? '2112' : '242',
                      depreciationAccount: k === 'TSCD' ? '2141' : '242',
                      expenseAccount: k === 'TSCD' ? '6424' : '6423',
                    });
                  }}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                >
                  <option value="TSCD">Tài sản cố định (TSCĐ)</option>
                  <option value="CCDC">Công cụ dụng cụ (CCDC)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Mã tài sản *</label>
                <input
                  required
                  value={editingAsset.code}
                  onChange={(e) => setEditingAsset({ ...editingAsset, code: e.target.value })}
                  placeholder="TSCD-003"
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 font-mono text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-semibold">Tên tài sản / CCDC *</label>
                <input
                  required
                  value={editingAsset.name}
                  onChange={(e) => setEditingAsset({ ...editingAsset, name: e.target.value })}
                  placeholder="VD: Phần mềm kế toán / Máy in công nghiệp..."
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Bộ phận sử dụng</label>
                <input
                  value={editingAsset.department}
                  onChange={(e) => setEditingAsset({ ...editingAsset, department: e.target.value })}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Ngày ghi tăng</label>
                <input
                  type="date"
                  value={editingAsset.acquisitionDate}
                  onChange={(e) =>
                    setEditingAsset({ ...editingAsset, acquisitionDate: e.target.value })
                  }
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Nguyên giá / Giá trị (VNĐ) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editingAsset.originalCost}
                  onChange={(e) =>
                    setEditingAsset({
                      ...editingAsset,
                      originalCost: parseSafeNonNegativeNumber(e.target.value, 0),
                    })
                  }
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px] num"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Thời gian KH/PB (tháng) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editingAsset.usefulLifeMonths}
                  onChange={(e) =>
                    setEditingAsset({
                      ...editingAsset,
                      usefulLifeMonths: parseSafeNonNegativeNumber(e.target.value, 1),
                    })
                  }
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px] num"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Hao mòn lũy kế đầu kỳ (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  value={editingAsset.accumulatedOpening}
                  onChange={(e) =>
                    setEditingAsset({
                      ...editingAsset,
                      accumulatedOpening: parseSafeNonNegativeNumber(e.target.value, 0),
                    })
                  }
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px] num"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">TK Nguyên giá / Tài sản</label>
                <select
                  value={editingAsset.assetAccount}
                  onChange={(e) => setEditingAsset({ ...editingAsset, assetAccount: e.target.value })}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 font-mono text-[13px]"
                >
                  <option value="2111">2111 - Nhà cửa, vật kiến trúc</option>
                  <option value="2112">2112 - Máy móc, thiết bị</option>
                  <option value="2113">2113 - Phương tiện vận tải</option>
                  <option value="2114">2114 - Thiết bị, dụng cụ quản lý</option>
                  <option value="213">213 - TSCĐ vô hình</option>
                  <option value="242">242 - Chi phí trả trước (CCDC)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">TK Chi phí (Nợ)</label>
                <select
                  value={editingAsset.expenseAccount}
                  onChange={(e) =>
                    setEditingAsset({ ...editingAsset, expenseAccount: e.target.value })
                  }
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 font-mono text-[13px]"
                >
                  <option value="6424">6424 - CP Khấu hao TSCĐ quản lý</option>
                  <option value="6414">6414 - CP Khấu hao TSCĐ bán hàng</option>
                  <option value="6423">6423 - CP Đồ dùng văn phòng / CCDC</option>
                  <option value="627">627 - Chi phí sản xuất chung</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">TK Hao mòn / Phân bổ (Có)</label>
                <select
                  value={editingAsset.depreciationAccount}
                  onChange={(e) =>
                    setEditingAsset({ ...editingAsset, depreciationAccount: e.target.value })
                  }
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 font-mono text-[13px]"
                >
                  <option value="2141">2141 - Hao mòn TSCĐ hữu hình</option>
                  <option value="2143">2143 - Hao mòn TSCĐ vô hình</option>
                  <option value="242">242 - Chi phí trả trước (CCDC)</option>
                </select>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAsset(null)}
                className="rounded-md border border-gray-300 px-4 py-1.5 text-[13px]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-md bg-[#2ca01c] px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16]"
              >
                Lưu tài sản
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
