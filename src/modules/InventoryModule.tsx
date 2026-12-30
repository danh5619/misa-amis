import React, { useEffect, useMemo, useState } from 'react';
import { Package, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { computeInventorySummary } from '../engine/accountingEngine';
import { VoucherTable } from '../components/VoucherTable';
import { ModuleBlueprintBar } from '../components/ModuleBlueprintBar';
import { formatVND } from '../utils/format';
import type { CostingMethod, ModuleKey, Voucher, VoucherType } from '../types/accounting';

interface InventoryModuleProps {
  onNavigate?: (m: ModuleKey) => void;
  onCreateVoucher: (type: VoucherType) => void;
  onEditVoucher: (v: Voucher) => void;
}

export const InventoryModule: React.FC<InventoryModuleProps> = ({
  onNavigate,
  onCreateVoucher,
  onEditVoucher,
}) => {
  const { company, inventoryItems, vouchers, deleteVoucher, toggleVoucherStatus } = useAccounting();
  const [tab, setTab] = useState<'summary' | 'vouchers'>('summary');
  const [costingMethod, setCostingMethod] = useState<CostingMethod>(company?.costingMethod ?? 'BQGQ');

  useEffect(() => {
    if (company?.costingMethod) {
      setCostingMethod(company.costingMethod);
    }
  }, [company?.costingMethod]);

  const summary = useMemo(
    () => computeInventorySummary(inventoryItems, vouchers, costingMethod),
    [inventoryItems, vouchers, costingMethod]
  );

  const inventoryVouchers = useMemo(
    () =>
      vouchers.filter(
        (v) =>
          v.voucherType === 'INVENTORY_IN' ||
          v.voucherType === 'INVENTORY_OUT' ||
          v.voucherType === 'PURCHASE' ||
          v.voucherType === 'SALE' ||
          v.lines.some((l) => Boolean(l.inventoryItemId))
      ),
    [vouchers]
  );

  const totalClosingValue = summary.reduce((s, r) => s + r.closingValue, 0);
  const totalInValue = summary.reduce((s, r) => s + r.inValue, 0);
  const totalOutValue = summary.reduce((s, r) => s + r.outValue, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-cyan-100 p-2 text-cyan-700">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">Phân hệ Quản lý kho (TK 152, 153, 155, 156)</h2>
            <p className="text-[12px] text-gray-500">
              Theo dõi Nhập – Xuất – Tồn kho và tính đơn giá xuất kho theo Bình quân gia quyền hoặc FIFO
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onCreateVoucher('INVENTORY_IN')}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[#248a16]"
          >
            <ArrowDownToLine className="h-4 w-4" /> Nhập kho (NK)
          </button>
          <button
            onClick={() => onCreateVoucher('INVENTORY_OUT')}
            className="flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-[13px] font-semibold text-amber-800 hover:bg-amber-100"
          >
            <ArrowUpFromLine className="h-4 w-4" /> Xuất kho (XK)
          </button>
        </div>
      </div>

      <ModuleBlueprintBar
        stepBadge="PHÂN HỆ 3/8 • KHO"
        sourceDocs="Phiếu nhập kho (NK), Phiếu xuất kho (XK)"
        accountsTouched="152, 155, 156, 632"
        targetReport="Báo cáo Nhập – Xuất – Tồn & Giá vốn"
        flowTitle="Quy tắc kho"
        onNavigate={onNavigate}
        flowSteps={[
          { label: 'Hàng về chưa có HĐ → Lập NK', sublabel: 'Kho', module: 'inventory', active: true, onClick: () => onCreateVoucher('INVENTORY_IN') },
          { label: 'Nhận HĐ mua', sublabel: 'Mua hàng', module: 'purchase' },
          { label: 'Xuất bán / Dự án', sublabel: 'Kho → 632/154', module: 'inventory', active: true, onClick: () => onCreateVoucher('INVENTORY_OUT') },
          { label: 'Đối chiếu Kho ↔ Sổ cái', sublabel: 'Tổng hợp', module: 'general' },
        ]}
      />

      {/* KPIs + Method Switcher */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">Tổng nhập kho trong kỳ</div>
          <div className="mt-1 text-[17px] font-bold text-blue-700 num">{formatVND(totalInValue)} ₫</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">Tổng xuất kho trong kỳ</div>
          <div className="mt-1 text-[17px] font-bold text-amber-700 num">{formatVND(totalOutValue)} ₫</div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="text-[11.5px] font-semibold text-emerald-800">Giá trị tồn kho cuối kỳ</div>
          <div className="mt-1 text-[18px] font-bold text-[#2ca01c] num">
            {formatVND(totalClosingValue)} ₫
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">Phương pháp tính giá xuất kho</div>
          <div className="mt-1.5 flex gap-1.5">
            <button
              onClick={() => setCostingMethod('BQGQ')}
              className={`flex-1 rounded px-2 py-1 text-[12px] font-semibold ${
                costingMethod === 'BQGQ'
                  ? 'bg-[#2ca01c] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Bình quân GQ
            </button>
            <button
              onClick={() => setCostingMethod('FIFO')}
              className={`flex-1 rounded px-2 py-1 text-[12px] font-semibold ${
                costingMethod === 'FIFO'
                  ? 'bg-[#2ca01c] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Nhập trước (FIFO)
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        <button
          onClick={() => setTab('summary')}
          className={`border-b-2 px-4 py-2 text-[13px] font-semibold ${
            tab === 'summary'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Tổng hợp Nhập – Xuất – Tồn ({summary.length} mã hàng)
        </button>
        <button
          onClick={() => setTab('vouchers')}
          className={`border-b-2 px-4 py-2 text-[13px] font-semibold ${
            tab === 'vouchers'
              ? 'border-[#2ca01c] text-[#2ca01c]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Chứng từ Nhập / Xuất kho ({inventoryVouchers.length})
        </button>
      </div>

      {tab === 'summary' ? (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-xs">
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead className="bg-[#f3f5f8] text-[11.5px] font-semibold uppercase text-gray-600">
              <tr className="border-b border-gray-200">
                <th className="px-3 py-2.5">Mã hàng</th>
                <th className="px-3 py-2.5">Tên vật tư / hàng hóa</th>
                <th className="px-3 py-2.5 text-center">ĐVT</th>
                <th className="px-3 py-2.5 text-right">Tồn ĐK (SL)</th>
                <th className="px-3 py-2.5 text-right">Nhập (SL)</th>
                <th className="px-3 py-2.5 text-right">Xuất (SL)</th>
                <th className="px-3 py-2.5 text-right">Tồn CK (SL)</th>
                <th className="px-3 py-2.5 text-right">Giá trị xuất ({costingMethod})</th>
                <th className="px-3 py-2.5 text-right">Đơn giá BQ</th>
                <th className="px-3 py-2.5 text-right">Giá trị tồn CK</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {summary.map((r) => (
                <tr key={r.item.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#0075c0]">{r.item.code}</td>
                  <td className="px-3 py-2.5 font-medium text-gray-900">
                    {r.item.name}
                    <span className="ml-1.5 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[10.5px] text-gray-500">
                      TK {r.item.accountCode}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center text-gray-500">{r.item.unit}</td>
                  <td className="px-3 py-2.5 text-right num">{r.openingQty}</td>
                  <td className="px-3 py-2.5 text-right text-blue-700 num">{r.inQty}</td>
                  <td className="px-3 py-2.5 text-right text-amber-700 num">{r.outQty}</td>
                  <td
                    className={`px-3 py-2.5 text-right font-bold num ${
                      r.closingQty <= 5 ? 'text-rose-600' : 'text-gray-900'
                    }`}
                  >
                    {r.closingQty}
                  </td>
                  <td className="px-3 py-2.5 text-right text-amber-700 num">
                    {formatVND(r.outValue)}
                    {Math.abs(r.outValue - r.glOutValue) > 10 && (
                      <div className="text-[10px] text-gray-400" title="Giá trị xuất kho đang ghi trên Sổ cái 632/156">
                        SC: {formatVND(r.glOutValue)}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right text-gray-600 num">{formatVND(r.avgUnitCost)}</td>
                  <td className="px-3 py-2.5 text-right font-bold text-[#2ca01c] num">
                    {formatVND(r.closingValue)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-gray-200 bg-[#f8f9fb] font-bold">
              <tr>
                <td colSpan={9} className="px-3 py-2.5 text-right">
                  Tổng giá trị tồn kho cuối kỳ ({costingMethod}):
                </td>
                <td className="px-3 py-2.5 text-right text-[#2ca01c] num">
                  {formatVND(totalClosingValue)} ₫
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <VoucherTable
          vouchers={inventoryVouchers}
          onEdit={onEditVoucher}
          onDelete={deleteVoucher}
          onToggleStatus={toggleVoucherStatus}
        />
      )}
    </div>
  );
};
