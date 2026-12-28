import React, { useState } from 'react';
import { AccountingProvider, useAccounting } from './context/AccountingContext';
import { Layout } from './components/Layout';
import { VoucherModal } from './components/VoucherModal';
import { DashboardModule } from './modules/DashboardModule';
import { CashBankModule } from './modules/CashBankModule';
import { TradeModule } from './modules/TradeModule';
import { InventoryModule } from './modules/InventoryModule';
import { TaxModule } from './modules/TaxModule';
import { AssetsModule } from './modules/AssetsModule';
import { PayrollModule } from './modules/PayrollModule';
import { GeneralModule } from './modules/GeneralModule';
import { ReportsModule } from './modules/ReportsModule';
import { CatalogModule } from './modules/CatalogModule';
import { PracticeModule } from './modules/PracticeModule';
import { SettingsModule } from './modules/SettingsModule';
import type { JournalLine, ModuleKey, Voucher, VoucherType } from './types/accounting';

const AppWorkspace: React.FC = () => {
  const { loading } = useAccounting();
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');

  const [voucherModalState, setVoucherModalState] = useState<{
    open: boolean;
    voucher?: Voucher | null;
    defaultType?: VoucherType;
    prefillDescription?: string;
    prefillLines?: JournalLine[];
  }>({ open: false });

  const openCreateVoucher = (type: VoucherType) => {
    setVoucherModalState({ open: true, voucher: null, defaultType: type });
  };

  const openEditVoucher = (voucher: Voucher) => {
    setVoucherModalState({ open: true, voucher });
  };

  const openPrefilledVoucher = (
    type: VoucherType,
    description: string,
    lines: JournalLine[]
  ) => {
    setVoucherModalState({
      open: true,
      voucher: null,
      defaultType: type,
      prefillDescription: description,
      prefillLines: lines,
    });
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#f4f5f8]">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2ca01c] text-xl font-bold text-white shadow-md">
          M
        </div>
        <div className="mt-3 text-[14px] font-semibold text-gray-700">
          Đang khởi tạo dữ liệu MISA AMIS Kế toán (TT99/2025/TT-BTC)...
        </div>
      </div>
    );
  }

  return (
    <>
      <Layout
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        onQuickCreateVoucher={openCreateVoucher}
      >
        {activeModule === 'dashboard' && (
          <DashboardModule
            onNavigate={setActiveModule}
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'cash' && (
          <CashBankModule
            mode="cash"
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'bank' && (
          <CashBankModule
            mode="bank"
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'purchase' && (
          <TradeModule
            mode="purchase"
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'sales' && (
          <TradeModule
            mode="sales"
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'inventory' && (
          <InventoryModule
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'tax' && <TaxModule />}
        {activeModule === 'assets' && <AssetsModule />}
        {activeModule === 'payroll' && <PayrollModule />}
        {activeModule === 'general' && (
          <GeneralModule
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'reports' && <ReportsModule />}
        {activeModule === 'catalog' && <CatalogModule />}
        {activeModule === 'practice' && (
          <PracticeModule onPostExerciseToLedger={openPrefilledVoucher} />
        )}
        {activeModule === 'settings' && <SettingsModule />}
      </Layout>

      {voucherModalState.open && (
        <VoucherModal
          initialVoucher={voucherModalState.voucher}
          defaultType={voucherModalState.defaultType}
          prefillDescription={voucherModalState.prefillDescription}
          prefillLines={voucherModalState.prefillLines}
          onClose={() => setVoucherModalState({ open: false })}
        />
      )}
    </>
  );
};

export function App() {
  return (
    <AccountingProvider>
      <AppWorkspace />
    </AccountingProvider>
  );
}

export default App;
