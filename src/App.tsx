import React, { useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { AccountingProvider, useAccounting } from './context/AccountingContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { VoucherModal } from './components/VoucherModal';
import { AdvanceSettlementModal } from './components/AdvanceSettlementModal';
import { UrgentTaskCenter } from './components/UrgentTaskCenter';
import { DashboardModule } from './modules/DashboardModule';
import { CashBankModule } from './modules/CashBankModule';
import { TradeModule } from './modules/TradeModule';
import { InventoryModule } from './modules/InventoryModule';
import { CostingModule } from './modules/CostingModule';
import { TaxModule } from './modules/TaxModule';
import { AssetsModule } from './modules/AssetsModule';
import { PayrollModule } from './modules/PayrollModule';
import { GeneralModule } from './modules/GeneralModule';
import { ReportsModule } from './modules/ReportsModule';
import { CatalogModule } from './modules/CatalogModule';
import { PracticeModule } from './modules/PracticeModule';
import { SettingsModule } from './modules/SettingsModule';
import type {
  JournalLine,
  ModuleKey,
  UrgentTaskDefinition,
  Voucher,
  VoucherType,
} from './types/accounting';

const AppWorkspace: React.FC = () => {
  const { loading, initError, reloadAll, completeUrgentTaskWithVoucher } = useAccounting();
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [urgentDrawerOpen, setUrgentDrawerOpen] = useState(false);

  const [voucherModalState, setVoucherModalState] = useState<{
    open: boolean;
    voucher?: Voucher | null;
    defaultType?: VoucherType;
    prefillDescription?: string;
    prefillLines?: JournalLine[];
    urgentTask?: UrgentTaskDefinition | null;
  }>({ open: false });

  const [advanceModalState, setAdvanceModalState] = useState<{
    open: boolean;
    employeeId?: string;
    urgentTask?: UrgentTaskDefinition | null;
  }>({ open: false });

  const handleOpenUrgentTask = (task: UrgentTaskDefinition) => {
    if (task.requiresAdvanceSettlementModal || task.suggestedVoucherType === 'ADVANCE_SETTLEMENT') {
      setAdvanceModalState({
        open: true,
        employeeId: task.partnerId,
        urgentTask: task,
      });
      return;
    }
    setVoucherModalState({
      open: true,
      voucher: null,
      defaultType: task.suggestedVoucherType,
      urgentTask: task,
    });
  };

  const openCreateVoucher = (type: VoucherType) => {
    if (type === 'ADVANCE_SETTLEMENT') {
      setAdvanceModalState({ open: true });
      return;
    }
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
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#f4f5f8]">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2ca01c] text-xl font-bold text-white shadow-md">
          M
        </div>
        <div className="mt-3 text-[14px] font-semibold text-gray-700">
          Đang khởi tạo dữ liệu MISA AMIS Kế toán (TT99/2025/TT-BTC)...
        </div>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-[#f4f5f8] p-4">
        <div className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-6 text-center shadow-lg">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-[16px] font-bold text-gray-900">
            Không thể khởi tạo dữ liệu IndexedDB
          </h2>
          <p className="mt-1.5 text-[12.5px] text-gray-600">{initError}</p>
          <p className="mt-1 text-[11.5px] text-gray-500">
            Vui lòng kiểm tra trình duyệt không chặn lưu trữ cục bộ (chế độ ẩn danh hạn chế) rồi thử lại.
          </p>
          <button
            onClick={() => void reloadAll()}
            className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#248a16]"
          >
            <RotateCcw className="h-4 w-4" /> Thử khởi tạo lại
          </button>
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
        onOpenUrgentDrawer={() => setUrgentDrawerOpen(true)}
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
            onNavigate={setActiveModule}
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'bank' && (
          <CashBankModule
            mode="bank"
            onNavigate={setActiveModule}
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'purchase' && (
          <TradeModule
            mode="purchase"
            onNavigate={setActiveModule}
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'sales' && (
          <TradeModule
            mode="sales"
            onNavigate={setActiveModule}
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'inventory' && (
          <InventoryModule
            onNavigate={setActiveModule}
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'costing' && (
          <CostingModule
            onNavigate={setActiveModule}
            onCreatePrefilledVoucher={openPrefilledVoucher}
            onEditVoucher={openEditVoucher}
          />
        )}
        {activeModule === 'tax' && (
          <TaxModule onNavigate={setActiveModule} onEditVoucher={openEditVoucher} />
        )}
        {activeModule === 'assets' && (
          <AssetsModule
            onNavigate={setActiveModule}
            onCreatePrefilledVoucher={openPrefilledVoucher}
          />
        )}
        {activeModule === 'payroll' && (
          <PayrollModule
            onNavigate={setActiveModule}
            onCreateVoucher={openCreateVoucher}
          />
        )}
        {activeModule === 'general' && (
          <GeneralModule
            onNavigate={setActiveModule}
            onCreateVoucher={openCreateVoucher}
            onEditVoucher={openEditVoucher}
            onOpenAdvanceSettlement={(employeeId) =>
              setAdvanceModalState({ open: true, employeeId })
            }
          />
        )}
        {activeModule === 'reports' && <ReportsModule onEditVoucher={openEditVoucher} />}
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
          urgentTask={voucherModalState.urgentTask}
          onSavedVoucher={(saved) => {
            if (voucherModalState.urgentTask) {
              void completeUrgentTaskWithVoucher(voucherModalState.urgentTask.id, saved);
            }
          }}
          onClose={() => setVoucherModalState({ open: false })}
        />
      )}

      {advanceModalState.open && (
        <AdvanceSettlementModal
          initialEmployeeId={advanceModalState.employeeId}
          urgentTask={advanceModalState.urgentTask}
          onSavedVoucher={(saved) => {
            if (advanceModalState.urgentTask) {
              void completeUrgentTaskWithVoucher(advanceModalState.urgentTask.id, saved);
            }
          }}
          onClose={() => setAdvanceModalState({ open: false })}
        />
      )}

      <UrgentTaskCenter
        drawerOpen={urgentDrawerOpen}
        onCloseDrawer={() => setUrgentDrawerOpen(false)}
        onHandleTask={handleOpenUrgentTask}
        onOpenExistingVoucher={(voucher, task) =>
          setVoucherModalState({ open: true, voucher, urgentTask: task })
        }
      />
    </>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <AccountingProvider>
        <AppWorkspace />
      </AccountingProvider>
    </ErrorBoundary>
  );
}

export default App;
