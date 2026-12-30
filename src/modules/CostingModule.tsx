import React, { useMemo } from 'react';
import { Factory, Plus, ArrowRightLeft, PackageCheck } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { computeTrialBalance } from '../engine/accountingEngine';
import { VoucherTable } from '../components/VoucherTable';
import { ModuleBlueprintBar } from '../components/ModuleBlueprintBar';
import { formatVND, generateId } from '../utils/format';
import type { JournalLine, ModuleKey, Voucher, VoucherType } from '../types/accounting';

interface CostingModuleProps {
  onNavigate: (m: ModuleKey) => void;
  onCreatePrefilledVoucher: (
    type: VoucherType,
    description: string,
    lines: JournalLine[]
  ) => void;
  onEditVoucher: (v: Voucher) => void;
}

export const CostingModule: React.FC<CostingModuleProps> = ({
  onNavigate,
  onCreatePrefilledVoucher,
  onEditVoucher,
}) => {
  const { accounts, vouchers, deleteVoucher, toggleVoucherStatus } = useAccounting();

  const tb = useMemo(() => computeTrialBalance(accounts, vouchers), [accounts, vouchers]);
  const byCode = useMemo(() => new Map(tb.rows.map((r) => [r.code, r])), [tb]);

  const r154 = byCode.get('154');
  const r155 = byCode.get('155');
  const r632 = byCode.get('632');

  const opening154 = (r154?.openingDebit ?? 0) - (r154?.openingCredit ?? 0);
  const periodDebit154 = r154?.periodDebit ?? 0;
  const periodCredit154 = r154?.periodCredit ?? 0;
  const closing154 = (r154?.closingDebit ?? 0) - (r154?.closingCredit ?? 0);
  const closing155 = (r155?.closingDebit ?? 0) - (r155?.closingCredit ?? 0);
  const periodCogs632 = r632?.periodDebit ?? 0;

  const costingVouchers = useMemo(
    () =>
      vouchers.filter((v) =>
        v.lines.some(
          (l) =>
            l.debitAccount.startsWith('154') ||
            l.creditAccount.startsWith('154') ||
            l.debitAccount.startsWith('155') ||
            l.creditAccount.startsWith('155') ||
            l.debitAccount.startsWith('621') ||
            l.debitAccount.startsWith('622') ||
            l.debitAccount.startsWith('627')
        )
      ),
    [vouchers]
  );

  const openGatherCost = () => {
    onCreatePrefilledVoucher(
      'GENERAL',
      'Tập hợp chi phí trực tiếp dự án dịch vụ / sản xuất vào TK 154',
      [
        {
          id: generateId('ln'),
          description: 'Chi phí vật tư / nhân công trực tiếp triển khai dịch vụ (TK 154)',
          debitAccount: '154',
          creditAccount: '152',
          amount: 15_000_000,
        },
      ]
    );
  };

  const openTransferToServiceCogs = () => {
    const amt = closing154 > 0 ? closing154 : 20_000_000;
    onCreatePrefilledVoucher(
      'GENERAL',
      'Kết chuyển giá vốn dự án dịch vụ đã hoàn thành nghiệm thu (154 → 632)',
      [
        {
          id: generateId('ln'),
          description: 'Kết chuyển chi phí dở dang sang Giá vốn dịch vụ',
          debitAccount: '632',
          creditAccount: '154',
          amount: amt,
        },
      ]
    );
  };

  const openFinishProductIn = () => {
    const amt = closing154 > 0 ? closing154 : 25_000_000;
    onCreatePrefilledVoucher(
      'INVENTORY_IN',
      'Nhập kho thành phẩm hoàn thành từ sản xuất (154 → 155)',
      [
        {
          id: generateId('ln'),
          description: 'Nhập kho thành phẩm hoàn thành tính giá thành',
          debitAccount: '155',
          creditAccount: '154',
          amount: amt,
        },
      ]
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-amber-100 p-2 text-amber-800">
            <Factory className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              Phân hệ Giá thành Dịch vụ & Sản xuất (TK 154 → 155 / 632)
            </h2>
            <p className="text-[12px] text-gray-500">
              Tập hợp chi phí trực tiếp dở dang trên TK 154, tính giá thành sản phẩm nhập kho (TK 155) hoặc kết chuyển giá vốn dịch vụ (TK 632)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openGatherCost}
            className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#248a16]"
          >
            <Plus className="h-4 w-4" /> Tập hợp chi phí (Nợ 154)
          </button>
          <button
            onClick={openTransferToServiceCogs}
            className="flex items-center gap-1.5 rounded-md border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-[12.5px] font-semibold text-indigo-800 hover:bg-indigo-100"
          >
            <ArrowRightLeft className="h-4 w-4" /> Kết chuyển GV Dịch vụ (154→632)
          </button>
          <button
            onClick={openFinishProductIn}
            className="flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            <PackageCheck className="h-4 w-4" /> Nhập thành phẩm (154→155)
          </button>
        </div>
      </div>

      <ModuleBlueprintBar
        stepBadge="PHÂN HỆ 7/8 • GIÁ THÀNH"
        sourceDocs="Phiếu xuất vật tư / Bảng phân bổ nhân công / Biên bản nghiệm thu"
        accountsTouched="154, 155, 632 (621/622/627)"
        targetReport="Bảng giá thành sản phẩm / Giá vốn dịch vụ"
        flowTitle="Dòng nghiệp vụ Giá thành & Dịch vụ"
        onNavigate={onNavigate}
        flowSteps={[
          { label: 'Xuất vật tư / chi phí', sublabel: 'Kho / Lương', module: 'inventory' },
          { label: 'Gom chi phí TK 154', sublabel: 'Giá thành', module: 'costing', active: true, onClick: openGatherCost },
          { label: 'Tính giá thành / GV', sublabel: '154 → 155 / 632', module: 'costing', active: true, onClick: openTransferToServiceCogs },
          { label: 'Nhập TP / Xuất bán', sublabel: 'Kho / Bán hàng', module: 'sales' },
        ]}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">
            Chi phí dở dang phát sinh trong kỳ (PS Nợ 154)
          </div>
          <div className="mt-1 text-[18px] font-bold text-amber-700 num">
            {formatVND(periodDebit154)} ₫
          </div>
          <div className="mt-0.5 text-[11px] text-gray-400">
            Đầu kỳ 154: {formatVND(opening154)} ₫
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">
            Đã kết chuyển giá thành / GV (PS Có 154)
          </div>
          <div className="mt-1 text-[18px] font-bold text-indigo-700 num">
            {formatVND(periodCredit154)} ₫
          </div>
          <div className="mt-0.5 text-[11px] text-gray-400">Sang TK 155 hoặc TK 632</div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="text-[11.5px] font-semibold text-emerald-900">
            Chi phí SXKD dở dang cuối kỳ (Dư Nợ 154)
          </div>
          <div className="mt-1 text-[18px] font-bold text-[#2ca01c] num">
            {formatVND(closing154)} ₫
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700">
            {closing154 > 0 ? 'Còn dự án/lô dở dang chờ nghiệm thu' : 'Đã kết chuyển sạch TK 154'}
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3.5">
          <div className="text-[11.5px] font-medium text-gray-500">
            Thành phẩm (155) & Tổng giá vốn (632)
          </div>
          <div className="mt-1 text-[16px] font-bold text-gray-900 num">
            155: {formatVND(closing155)} ₫
          </div>
          <div className="mt-0.5 text-[11.5px] font-semibold text-gray-600 num">
            PS Nợ 632: {formatVND(periodCogs632)} ₫
          </div>
        </div>
      </div>

      {/* Costing Vouchers Table */}
      <div className="rounded-lg border border-gray-200 bg-white p-3.5 shadow-xs">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-[14px] font-bold text-gray-900">
            Chứng từ tập hợp chi phí & tính giá thành (TK 154, 155)
          </h3>
          <span className="text-[11.5px] text-gray-500">
            Tự động đổ về Sổ cái & Bảng giá thành
          </span>
        </div>
        <VoucherTable
          vouchers={costingVouchers}
          onEdit={onEditVoucher}
          onDelete={(id) => void deleteVoucher(id)}
          onToggleStatus={(id) => void toggleVoucherStatus(id)}
          emptyText="Chưa có chứng từ tập hợp chi phí 154 hoặc nhập thành phẩm 155. Bấm 'Tập hợp chi phí (Nợ 154)' ở trên để bắt đầu."
        />
      </div>
    </div>
  );
};
