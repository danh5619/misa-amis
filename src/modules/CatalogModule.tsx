import React, { useMemo, useState } from 'react';
import { FolderTree, Plus, Search, Trash2, Info, X, Edit3 } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { TT99_REMOVED_FROM_TT200 } from '../data/tt99Accounts';
import { getLeafAccountCodes } from '../engine/accountingEngine';
import { formatVND, generateId, parseSafeNonNegativeNumber } from '../utils/format';
import type {
  Account,
  AccountCategory,
  AccountSide,
  InventoryCategory,
  InventoryItem,
  Partner,
  PartnerType,
} from '../types/accounting';

type CatalogTab = 'accounts' | 'partners' | 'inventory' | 'banks';

export const CatalogModule: React.FC = () => {
  const {
    accounts,
    partners,
    inventoryItems,
    bankAccounts,
    saveAccount,
    deleteAccount,
    savePartner,
    deletePartner,
    saveInventoryItem,
    deleteInventoryItem,
    saveBankAccount,
    deleteBankAccount,
  } = useAccounting();

  const [tab, setTab] = useState<CatalogTab>('accounts');
  const [search, setSearch] = useState('');
  const [showRemovedTT200, setShowRemovedTT200] = useState(false);

  // Account Modal
  const [accModal, setAccModal] = useState<{ account: Account; isCreate: boolean } | null>(null);
  // Partner Modal
  const [partnerModal, setPartnerModal] = useState<Partner | null>(null);
  // Inventory Modal
  const [itemModal, setItemModal] = useState<InventoryItem | null>(null);
  // Bank Form
  const [bankForm, setBankForm] = useState({ accountNumber: '', bankName: '', branch: '' });

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) => a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)
    );
  }, [accounts, search]);

  const leafCodes = useMemo(() => getLeafAccountCodes(accounts), [accounts]);

  const totalOpenDebit = accounts
    .filter((a) => leafCodes.has(a.code))
    .reduce((s, a) => s + a.openingDebit, 0);
  const totalOpenCredit = accounts
    .filter((a) => leafCodes.has(a.code))
    .reduce((s, a) => s + a.openingCredit, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-slate-200 p-2 text-slate-700">
            <FolderTree className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              Danh mục hệ thống (Chuẩn Thông tư 99/2025/TT-BTC)
            </h2>
            <p className="text-[12px] text-gray-500">
              Hệ thống tài khoản (tự chủ mở tiết khoản theo TT99), Khách hàng, Nhà cung cấp, Nhân viên, Vật tư & Ngân hàng
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-gray-200">
        {[
          { id: 'accounts', label: `Hệ thống tài khoản (${accounts.length})` },
          { id: 'partners', label: `KH / NCC / Nhân viên (${partners.length})` },
          { id: 'inventory', label: `Vật tư hàng hóa (${inventoryItems.length})` },
          { id: 'banks', label: `Tài khoản ngân hàng (${bankAccounts.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as CatalogTab)}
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

      {/* ACCOUNTS TAB */}
      {tab === 'accounts' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-[260px] flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm số tài khoản (vd: 215, 332, 112) hoặc tên..."
                className="w-full rounded-md border border-gray-300 bg-white py-1.5 pr-3 pl-8 text-[12.5px]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowRemovedTT200((s) => !s)}
                className="flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-[12px] font-semibold text-blue-700 hover:bg-blue-100"
              >
                <Info className="h-3.5 w-3.5" />
                {showRemovedTT200 ? 'Ẩn' : 'Xem'} 7 TK đã bỏ từ TT200 → TT99
              </button>
              <button
                onClick={() =>
                  setAccModal({
                    isCreate: true,
                    account: {
                      code: '',
                      name: '',
                      category: 'ASSET',
                      normalSide: 'DEBIT',
                      isDetail: true,
                      isCustom: true,
                      openingDebit: 0,
                      openingCredit: 0,
                    },
                  })
                }
                className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#248a16]"
              >
                <Plus className="h-4 w-4" /> Mở thêm tiết khoản (TT99)
              </button>
            </div>
          </div>

          {showRemovedTT200 && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-[12px] text-blue-950">
              <div className="font-bold">
                Các tài khoản Thông tư 200/2014 đã bị lược bỏ khỏi danh mục chuẩn Thông tư 99/2025/TT-BTC:
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {TT99_REMOVED_FROM_TT200.map((r) => (
                  <div key={r.code} className="rounded bg-white p-2 shadow-2xs">
                    <span className="font-mono font-bold text-rose-600 line-through">{r.code}</span>{' '}
                    <span className="font-semibold">{r.oldName}</span>
                    <div className="mt-0.5 text-[11px] text-gray-600">{r.note}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Opening balance check bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-[12px]">
            <span>
              Tổng số dư đầu kỳ: <strong>Nợ = {formatVND(totalOpenDebit)} ₫</strong> |{' '}
              <strong>Có = {formatVND(totalOpenCredit)} ₫</strong>
            </span>
            <span
              className={
                totalOpenDebit === totalOpenCredit
                  ? 'font-semibold text-emerald-700'
                  : 'font-semibold text-rose-600'
              }
            >
              {totalOpenDebit === totalOpenCredit
                ? '✓ Số dư đầu kỳ cân đối'
                : `⚠ Lệch ${formatVND(totalOpenDebit - totalOpenCredit)} ₫`}
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
                <tr className="border-b border-gray-200">
                  <th className="px-3 py-2.5">Số TK</th>
                  <th className="px-3 py-2.5">Tên tài khoản & Điểm mới TT99</th>
                  <th className="px-3 py-2.5 text-center">Tính chất</th>
                  <th className="px-3 py-2.5 text-right">Dư Nợ ĐK</th>
                  <th className="px-3 py-2.5 text-right">Dư Có ĐK</th>
                  <th className="px-3 py-2.5 text-right">Sửa / Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredAccounts.map((a) => (
                  <tr
                    key={a.code}
                    className={`hover:bg-gray-50 ${a.code.length === 3 ? 'bg-gray-50/70 font-semibold' : ''}`}
                  >
                    <td className="px-3 py-2 font-mono font-bold text-[#0075c0]">{a.code}</td>
                    <td
                      className="px-3 py-2"
                      style={{ paddingLeft: `${Math.max(0, a.code.length - 3) * 14 + 12}px` }}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{a.name}</span>
                        {a.tt99Tag === 'NEW' && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            MỚI TT99
                          </span>
                        )}
                        {a.tt99Tag === 'RENAMED' && (
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                            ĐỔI TÊN TT99
                          </span>
                        )}
                        {a.isCustom && (
                          <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800">
                            TỰ MỞ
                          </span>
                        )}
                      </div>
                      {a.tt99Note && (
                        <div className="mt-0.5 text-[11px] font-normal text-gray-500">{a.tt99Note}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-center text-[11.5px] text-gray-600">
                      {a.normalSide === 'DEBIT'
                        ? 'Dư Nợ'
                        : a.normalSide === 'CREDIT'
                          ? 'Dư Có'
                          : 'Lưỡng tính'}
                    </td>
                    <td className="px-3 py-2 text-right num">
                      {a.openingDebit ? formatVND(a.openingDebit) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right num">
                      {a.openingCredit ? formatVND(a.openingCredit) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        onClick={() => setAccModal({ account: a, isCreate: false })}
                        className="rounded p-1 text-blue-600 hover:bg-blue-50"
                        title="Sửa tên / Số dư đầu kỳ"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {a.isCustom && (
                        <button
                          onClick={() => {
                            if (window.confirm(`Xóa tài khoản ${a.code} - ${a.name}?`)) {
                              void deleteAccount(a.code);
                            }
                          }}
                          className="ml-1 rounded p-1 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PARTNERS TAB */}
      {tab === 'partners' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              onClick={() =>
                setPartnerModal({
                  id: generateId('pt'),
                  code: '',
                  name: '',
                  type: 'CUSTOMER',
                  taxCode: '',
                  address: '',
                  phone: '',
                  openingReceivable: 0,
                  openingPayable: 0,
                  baseSalary: 12_000_000,
                  allowance: 1_000_000,
                  dependents: 0,
                })
              }
              className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#248a16]"
            >
              <Plus className="h-4 w-4" /> Thêm đối tượng (KH / NCC / NV)
            </button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
                <tr className="border-b border-gray-200">
                  <th className="px-3 py-2.5">Mã</th>
                  <th className="px-3 py-2.5">Loại</th>
                  <th className="px-3 py-2.5">Tên đối tượng</th>
                  <th className="px-3 py-2.5">MST / Phòng ban</th>
                  <th className="px-3 py-2.5 text-right">Dư ĐK / Lương CB</th>
                  <th className="px-3 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {partners.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2 font-mono font-bold text-[#0075c0]">{p.code}</td>
                    <td className="px-3 py-2">
                      <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] font-semibold">
                        {p.type === 'CUSTOMER'
                          ? 'Khách hàng'
                          : p.type === 'SUPPLIER'
                            ? 'Nhà cung cấp'
                            : p.type === 'EMPLOYEE'
                              ? 'Nhân viên'
                              : 'KH & NCC'}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-medium text-gray-900">{p.name}</td>
                    <td className="px-3 py-2 text-gray-600">
                      {p.type === 'EMPLOYEE' ? `${p.department || ''} (${p.position || ''})` : p.taxCode || '—'}
                    </td>
                    <td className="px-3 py-2 text-right num">
                      {p.type === 'EMPLOYEE'
                        ? `${formatVND(p.baseSalary ?? 0)} ₫/th`
                        : formatVND((p.openingReceivable ?? 0) || (p.openingPayable ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        onClick={() => setPartnerModal(p)}
                        className="rounded p-1 text-blue-600 hover:bg-blue-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Xóa đối tượng ${p.code} - ${p.name}?`)) {
                            void deletePartner(p.id);
                          }
                        }}
                        className="ml-1 rounded p-1 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INVENTORY TAB */}
      {tab === 'inventory' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              onClick={() =>
                setItemModal({
                  id: generateId('hh'),
                  code: '',
                  name: '',
                  unit: 'Chiếc',
                  category: 'GOODS',
                  warehouseCode: 'KHO_CHINH',
                  accountCode: '1561',
                  revenueAccount: '5111',
                  cogsAccount: '632',
                  purchasePrice: 0,
                  salePrice: 0,
                  vatRate: 10,
                  openingQty: 0,
                  openingValue: 0,
                })
              }
              className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#248a16]"
            >
              <Plus className="h-4 w-4" /> Thêm vật tư / hàng hóa
            </button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
                <tr className="border-b border-gray-200">
                  <th className="px-3 py-2.5">Mã</th>
                  <th className="px-3 py-2.5">Tên hàng hóa / Dịch vụ</th>
                  <th className="px-3 py-2.5 text-center">ĐVT</th>
                  <th className="px-3 py-2.5 text-center">TK Kho</th>
                  <th className="px-3 py-2.5 text-right">Giá nhập</th>
                  <th className="px-3 py-2.5 text-right">Giá bán</th>
                  <th className="px-3 py-2.5 text-center">VAT</th>
                  <th className="px-3 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {inventoryItems.map((it) => (
                  <tr key={it.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2 font-mono font-bold text-[#0075c0]">{it.code}</td>
                    <td className="px-3 py-2 font-medium text-gray-900">{it.name}</td>
                    <td className="px-3 py-2 text-center">{it.unit}</td>
                    <td className="px-3 py-2 text-center font-mono">{it.accountCode}</td>
                    <td className="px-3 py-2 text-right num">{formatVND(it.purchasePrice)}</td>
                    <td className="px-3 py-2 text-right font-semibold num">{formatVND(it.salePrice)}</td>
                    <td className="px-3 py-2 text-center">{it.vatRate}%</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        onClick={() => setItemModal(it)}
                        className="rounded p-1 text-blue-600 hover:bg-blue-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Xóa vật tư/hàng hóa ${it.code} - ${it.name}?`)) {
                            void deleteInventoryItem(it.id);
                          }
                        }}
                        className="ml-1 rounded p-1 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BANKS TAB */}
      {tab === 'banks' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 rounded-lg border border-gray-200 bg-white p-3.5 sm:grid-cols-4">
            <input
              value={bankForm.accountNumber}
              onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
              placeholder="Số tài khoản ngân hàng"
              className="rounded border border-gray-300 px-2.5 py-1.5 font-mono text-[12.5px]"
            />
            <input
              value={bankForm.bankName}
              onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
              placeholder="Tên ngân hàng (VD: BIDV, MB...)"
              className="rounded border border-gray-300 px-2.5 py-1.5 text-[12.5px]"
            />
            <input
              value={bankForm.branch}
              onChange={(e) => setBankForm({ ...bankForm, branch: e.target.value })}
              placeholder="Chi nhánh"
              className="rounded border border-gray-300 px-2.5 py-1.5 text-[12.5px]"
            />
            <button
              onClick={() => {
                if (!bankForm.accountNumber.trim() || !bankForm.bankName.trim()) return;
                void saveBankAccount({
                  id: generateId('bk'),
                  accountNumber: bankForm.accountNumber.trim(),
                  bankName: bankForm.bankName.trim(),
                  branch: bankForm.branch.trim() || 'Hà Nội',
                  currency: 'VND',
                  glAccount: '1121',
                });
                setBankForm({ accountNumber: '', bankName: '', branch: '' });
              }}
              className="rounded-md bg-[#2ca01c] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#248a16]"
            >
              + Thêm tài khoản NH
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {bankAccounts.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-4"
              >
                <div>
                  <div className="font-bold text-gray-900">{b.bankName}</div>
                  <div className="font-mono text-[14px] font-semibold text-[#0075c0]">{b.accountNumber}</div>
                  <div className="text-[11.5px] text-gray-500">
                    {b.branch} • TK kế toán: {b.glAccount} ({b.currency})
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (window.confirm(`Xóa tài khoản ngân hàng ${b.accountNumber}?`)) {
                      void deleteBankAccount(b.id);
                    }
                  }}
                  className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Account Edit Modal */}
      {accModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b pb-2.5">
              <h3 className="text-[15px] font-bold">
                {accModal.isCreate
                  ? 'Mở tiết khoản mới (TT99)'
                  : `Cập nhật TK ${accModal.account.code}`}
              </h3>
              <button onClick={() => setAccModal(null)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Số tài khoản *</label>
                <input
                  disabled={!accModal.isCreate}
                  value={accModal.account.code}
                  onChange={(e) =>
                    setAccModal({
                      ...accModal,
                      account: { ...accModal.account, code: e.target.value.trim() },
                    })
                  }
                  placeholder="VD: 11211"
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 font-mono text-[13px] disabled:bg-gray-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Tên tài khoản *</label>
                <input
                  value={accModal.account.name}
                  onChange={(e) =>
                    setAccModal({
                      ...accModal,
                      account: { ...accModal.account, name: e.target.value },
                    })
                  }
                  placeholder="VD: Tiền gửi không kỳ hạn Vietcombank"
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold">Nhóm</label>
                  <select
                    value={accModal.account.category}
                    onChange={(e) =>
                      setAccModal({
                        ...accModal,
                        account: { ...accModal.account, category: e.target.value as AccountCategory },
                      })
                    }
                    className="w-full rounded border border-gray-300 px-2 py-1.5 text-[12.5px]"
                  >
                    <option value="ASSET">Tài sản (1,2)</option>
                    <option value="LIABILITY">Nợ phải trả (3)</option>
                    <option value="EQUITY">Vốn CSH (4)</option>
                    <option value="REVENUE">Doanh thu (5,7)</option>
                    <option value="EXPENSE">Chi phí (6,8)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold">Tính chất</label>
                  <select
                    value={accModal.account.normalSide}
                    onChange={(e) =>
                      setAccModal({
                        ...accModal,
                        account: { ...accModal.account, normalSide: e.target.value as AccountSide },
                      })
                    }
                    className="w-full rounded border border-gray-300 px-2 py-1.5 text-[12.5px]"
                  >
                    <option value="DEBIT">Dư Nợ</option>
                    <option value="CREDIT">Dư Có</option>
                    <option value="BOTH">Lưỡng tính</option>
                  </select>
                </div>
              </div>
              {!accModal.isCreate && !leafCodes.has(accModal.account.code) ? (
                <div className="rounded bg-amber-50 p-2.5 text-[12px] text-amber-800">
                  Đây là tài khoản tổng hợp (có tiết khoản con). Hãy nhập số dư đầu kỳ ở các tài khoản chi tiết bên dưới.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Dư Nợ đầu kỳ</label>
                    <input
                      type="number"
                      min={0}
                      value={accModal.account.openingDebit}
                      onChange={(e) =>
                        setAccModal({
                          ...accModal,
                          account: {
                            ...accModal.account,
                            openingDebit: parseSafeNonNegativeNumber(e.target.value, 0),
                          },
                        })
                      }
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px] num"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Dư Có đầu kỳ</label>
                    <input
                      type="number"
                      min={0}
                      value={accModal.account.openingCredit}
                      onChange={(e) =>
                        setAccModal({
                          ...accModal,
                          account: {
                            ...accModal.account,
                            openingCredit: parseSafeNonNegativeNumber(e.target.value, 0),
                          },
                        })
                      }
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px] num"
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setAccModal(null)}
                className="rounded border border-gray-300 px-4 py-1.5 text-[13px]"
              >
                Hủy
              </button>
              <button
                onClick={async () => {
                  const ok = await saveAccount(accModal.account, accModal.isCreate);
                  if (ok) setAccModal(null);
                }}
                className="rounded bg-[#2ca01c] px-4 py-1.5 text-[13px] font-semibold text-white"
              >
                Lưu tài khoản
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Partner Edit Modal */}
      {partnerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b pb-2.5">
              <h3 className="text-[15px] font-bold">Thông tin đối tượng</h3>
              <button onClick={() => setPartnerModal(null)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Mã *</label>
                <input
                  value={partnerModal.code}
                  onChange={(e) => setPartnerModal({ ...partnerModal, code: e.target.value })}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 font-mono text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Loại</label>
                <select
                  value={partnerModal.type}
                  onChange={(e) =>
                    setPartnerModal({ ...partnerModal, type: e.target.value as PartnerType })
                  }
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                >
                  <option value="CUSTOMER">Khách hàng</option>
                  <option value="SUPPLIER">Nhà cung cấp</option>
                  <option value="BOTH">Cả KH & NCC</option>
                  <option value="EMPLOYEE">Nhân viên</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-[12px] font-semibold">Tên *</label>
                <input
                  value={partnerModal.name}
                  onChange={(e) => setPartnerModal({ ...partnerModal, name: e.target.value })}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                />
              </div>
              {partnerModal.type === 'EMPLOYEE' ? (
                <>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Phòng ban</label>
                    <input
                      value={partnerModal.department ?? ''}
                      onChange={(e) =>
                        setPartnerModal({ ...partnerModal, department: e.target.value })
                      }
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Số người phụ thuộc</label>
                    <input
                      type="number"
                      min={0}
                      value={partnerModal.dependents ?? 0}
                      onChange={(e) =>
                        setPartnerModal({ ...partnerModal, dependents: Number(e.target.value) })
                      }
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Lương cơ bản (VNĐ)</label>
                    <input
                      type="number"
                      value={partnerModal.baseSalary ?? 0}
                      onChange={(e) =>
                        setPartnerModal({ ...partnerModal, baseSalary: Number(e.target.value) })
                      }
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Phụ cấp (VNĐ)</label>
                    <input
                      type="number"
                      value={partnerModal.allowance ?? 0}
                      onChange={(e) =>
                        setPartnerModal({ ...partnerModal, allowance: Number(e.target.value) })
                      }
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px]"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Mã số thuế</label>
                    <input
                      value={partnerModal.taxCode ?? ''}
                      onChange={(e) =>
                        setPartnerModal({ ...partnerModal, taxCode: e.target.value })
                      }
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 font-mono text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Điện thoại</label>
                    <input
                      value={partnerModal.phone ?? ''}
                      onChange={(e) => setPartnerModal({ ...partnerModal, phone: e.target.value })}
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Phải thu đầu kỳ (131)</label>
                    <input
                      type="number"
                      min={0}
                      value={partnerModal.openingReceivable ?? 0}
                      onChange={(e) =>
                        setPartnerModal({
                          ...partnerModal,
                          openingReceivable: parseSafeNonNegativeNumber(e.target.value, 0),
                        })
                      }
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px] num"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold">Phải trả đầu kỳ (331)</label>
                    <input
                      type="number"
                      min={0}
                      value={partnerModal.openingPayable ?? 0}
                      onChange={(e) =>
                        setPartnerModal({
                          ...partnerModal,
                          openingPayable: parseSafeNonNegativeNumber(e.target.value, 0),
                        })
                      }
                      className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px] num"
                    />
                  </div>
                </>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setPartnerModal(null)}
                className="rounded border border-gray-300 px-4 py-1.5 text-[13px]"
              >
                Hủy
              </button>
              <button
                onClick={async () => {
                  if (!partnerModal.code || !partnerModal.name) return;
                  await savePartner(partnerModal);
                  setPartnerModal(null);
                }}
                className="rounded bg-[#2ca01c] px-4 py-1.5 text-[13px] font-semibold text-white"
              >
                Lưu đối tượng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Edit Modal */}
      {itemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b pb-2.5">
              <h3 className="text-[15px] font-bold">Thông tin Vật tư / Hàng hóa</h3>
              <button onClick={() => setItemModal(null)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Mã hàng *</label>
                <input
                  value={itemModal.code}
                  onChange={(e) => setItemModal({ ...itemModal, code: e.target.value })}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 font-mono text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Đơn vị tính</label>
                <input
                  value={itemModal.unit}
                  onChange={(e) => setItemModal({ ...itemModal, unit: e.target.value })}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-[12px] font-semibold">Tên hàng hóa / dịch vụ *</label>
                <input
                  value={itemModal.name}
                  onChange={(e) => setItemModal({ ...itemModal, name: e.target.value })}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Tính chất</label>
                <select
                  value={itemModal.category}
                  onChange={(e) => {
                    const cat = e.target.value as InventoryCategory;
                    const accMap: Record<InventoryCategory, { acc: string; rev: string }> = {
                      GOODS: { acc: '1561', rev: '5111' },
                      MATERIAL: { acc: '152', rev: '5111' },
                      TOOL: { acc: '153', rev: '5111' },
                      FINISHED: { acc: '155', rev: '5112' },
                      SERVICE: { acc: '154', rev: '5113' },
                    };
                    setItemModal({
                      ...itemModal,
                      category: cat,
                      accountCode: accMap[cat].acc,
                      revenueAccount: accMap[cat].rev,
                    });
                  }}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                >
                  <option value="GOODS">Hàng hóa (1561)</option>
                  <option value="MATERIAL">Nguyên vật liệu (152)</option>
                  <option value="TOOL">Công cụ dụng cụ (153)</option>
                  <option value="FINISHED">Thành phẩm (155)</option>
                  <option value="SERVICE">Dịch vụ (5113)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Thuế suất GTGT (%)</label>
                <select
                  value={itemModal.vatRate}
                  onChange={(e) => setItemModal({ ...itemModal, vatRate: Number(e.target.value) })}
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-[13px]"
                >
                  <option value={0}>0%</option>
                  <option value={5}>5%</option>
                  <option value={8}>8%</option>
                  <option value={10}>10%</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Giá mua tham khảo</label>
                <input
                  type="number"
                  value={itemModal.purchasePrice}
                  onChange={(e) =>
                    setItemModal({ ...itemModal, purchasePrice: Number(e.target.value) })
                  }
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">Giá bán tham khảo</label>
                <input
                  type="number"
                  value={itemModal.salePrice}
                  onChange={(e) =>
                    setItemModal({ ...itemModal, salePrice: Number(e.target.value) })
                  }
                  className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right text-[13px]"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setItemModal(null)}
                className="rounded border border-gray-300 px-4 py-1.5 text-[13px]"
              >
                Hủy
              </button>
              <button
                onClick={async () => {
                  if (!itemModal.code || !itemModal.name) return;
                  await saveInventoryItem(itemModal);
                  setItemModal(null);
                }}
                className="rounded bg-[#2ca01c] px-4 py-1.5 text-[13px] font-semibold text-white"
              >
                Lưu hàng hóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
