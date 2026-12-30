export type AccountingStandard = 'TT99/2025/TT-BTC';
export type CostingMethod = 'BQGQ' | 'FIFO';
export type VatMethod = 'KHAU_TRU' | 'TRUC_TIEP';

export interface CompanyInfo {
  id: string;
  name: string;
  taxCode: string;
  address: string;
  director: string;
  chiefAccountant: string;
  preparer: string;
  fiscalYear: number;
  standard: AccountingStandard;
  costingMethod: CostingMethod;
  vatMethod: VatMethod;
  currency: string;
  lockedUntil?: string; // YYYY-MM-DD (khóa sổ kỳ kế toán)
  urgentSimEnabled?: boolean; // Bật/tắt đồng hồ giả lập ngày làm việc
  urgentIntervalSec?: number; // Legacy
  urgentPace?: UrgentPace; // Tần suất phát sinh việc ngẫu nhiên
  simDay?: number; // Ngày làm việc hiện tại (1, 2, 3... vô hạn)
  simElapsedSec?: number; // Số giây đã trôi qua trong ngày (0..simDayDurationMin*60)
  simDayDurationMin?: number; // Thời lượng 1 ngày làm việc (mặc định 30 phút)
}

export type AccountCategory =
  | 'ASSET'
  | 'LIABILITY'
  | 'EQUITY'
  | 'REVENUE'
  | 'EXPENSE'
  | 'INCOME_SUMMARY';

export type AccountSide = 'DEBIT' | 'CREDIT' | 'BOTH';

export interface Account {
  code: string;
  name: string;
  category: AccountCategory;
  normalSide: AccountSide;
  parentCode?: string;
  isDetail: boolean;
  isCustom?: boolean; // Doanh nghiệp tự mở theo quyền tự chủ TT99
  tt99Tag?: 'NEW' | 'RENAMED' | 'UPDATED';
  tt99Note?: string;
  openingDebit: number;
  openingCredit: number;
}

export type PartnerType = 'CUSTOMER' | 'SUPPLIER' | 'BOTH' | 'EMPLOYEE';

export interface Partner {
  id: string;
  code: string;
  name: string;
  type: PartnerType;
  taxCode?: string;
  address?: string;
  phone?: string;
  email?: string;
  bankAccount?: string;
  bankName?: string;
  department?: string;
  position?: string;
  baseSalary?: number;
  allowance?: number;
  dependents?: number;
  openingReceivable?: number; // Dư Nợ 131 đầu kỳ
  openingPayable?: number; // Dư Có 331 đầu kỳ
}

export interface BankAccount {
  id: string;
  accountNumber: string;
  bankName: string;
  branch: string;
  currency: string;
  glAccount: string; // mặc định 1121
}

export type InventoryCategory = 'GOODS' | 'MATERIAL' | 'FINISHED' | 'TOOL' | 'SERVICE';

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  unit: string;
  category: InventoryCategory;
  warehouseCode: string;
  accountCode: string; // 156, 152, 153, 155
  revenueAccount: string; // 5111, 5113...
  cogsAccount: string; // 632
  purchasePrice: number;
  salePrice: number;
  vatRate: number; // 0, 5, 8, 10
  openingQty: number;
  openingValue: number;
}

export type VoucherType =
  | 'CASH_RECEIPT' // PT - Phiếu thu
  | 'CASH_PAYMENT' // PC - Phiếu chi
  | 'BANK_RECEIPT' // BC - Thu tiền gửi (Báo Có)
  | 'BANK_PAYMENT' // BN - Chi tiền gửi (Báo Nợ)
  | 'PURCHASE' // MH - Chứng từ mua hàng
  | 'SALE' // BH - Chứng từ bán hàng
  | 'INVENTORY_IN' // NK - Phiếu nhập kho
  | 'INVENTORY_OUT' // XK - Phiếu xuất kho
  | 'DEPRECIATION' // KH - Khấu hao TSCĐ / Phân bổ CCDC
  | 'PAYROLL' // TL - Hạch toán tiền lương & BH
  | 'TAX' // TH - Khấu trừ / Nộp thuế GTGT, TNDN
  | 'CLOSING' // KC - Kết chuyển lãi lỗ cuối kỳ
  | 'ADVANCE_SETTLEMENT' // QTTU - Quyết toán tạm ứng (MISA Tổng hợp)
  | 'GENERAL'; // NVK - Chứng từ nghiệp vụ khác

export type DocumentKind =
  | 'VAT_INVOICE' // Hóa đơn GTGT khấu trừ
  | 'SALES_INVOICE' // Hóa đơn bán hàng thông thường
  | 'BILL_RECEIPT' // Bill / Vé máy bay / Biên lai khách sạn / Taxi
  | 'DELIVERY_NOTE' // Phiếu giao hàng / Biên bản nghiệm thu
  | 'ADVANCE_REQUEST' // Giấy đề nghị tạm ứng / Quyết định công tác
  | 'CONTRACT'; // Hợp đồng / Báo giá

export interface AttachedDocument {
  id: string;
  kind: DocumentKind;
  docSeries?: string;
  docNo: string;
  docDate: string;
  vendorName: string;
  vendorTaxCode?: string;
  direction: 'IN' | 'OUT';
  netAmount: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  expenseAccount?: string;
  note?: string;
}

export type SettlementPeriodMode = 'SAME_PERIOD' | 'CROSS_PERIOD_ACCRUAL' | 'CROSS_PERIOD_INVOICE';

export interface AdvanceSettlementMeta {
  employeeId: string;
  employeeName: string;
  periodMode: SettlementPeriodMode;
  advanceAmount: number;
  settledExpenseTotal: number;
  accruedPriorAmount?: number; // Số đã trích trước trên TK 335 kỳ trước (nếu khác kỳ)
  refundAmount: number; // Tiền nhân viên hoàn lại (>0)
  additionalPayAmount: number; // Tiền công ty chi bổ sung (>0)
  settlementMethodAccount: '1111' | '1121';
}

export interface JournalLine {
  id: string;
  description: string;
  debitAccount: string;
  creditAccount: string;
  amount: number;
  partnerId?: string;
  inventoryItemId?: string;
  quantity?: number;
  unitPrice?: number;
  warehouseCode?: string;
  inventoryDirection?: 'IN' | 'OUT';
}

export interface InvoiceMeta {
  invoiceNo: string;
  invoiceSeries: string;
  invoiceDate: string;
  taxCode: string;
  partnerName: string;
  vatRate: number;
  goodsAmount: number;
  vatAmount: number;
  direction: 'IN' | 'OUT';
}

export interface Voucher {
  id: string;
  voucherNo: string;
  voucherType: VoucherType;
  date: string; // YYYY-MM-DD (Ngày chứng từ)
  postedDate: string; // YYYY-MM-DD (Ngày hạch toán)
  description: string;
  partnerId?: string;
  partnerName?: string;
  bankAccountId?: string;
  status: 'POSTED' | 'DRAFT';
  lines: JournalLine[];
  invoice?: InvoiceMeta;
  attachments?: AttachedDocument[];
  advanceSettlement?: AdvanceSettlementMeta;
  createdAt: string;
}

export type AssetKind = 'TSCD' | 'CCDC';

export interface FixedAsset {
  id: string;
  code: string;
  name: string;
  kind: AssetKind;
  department: string;
  acquisitionDate: string; // YYYY-MM-DD
  originalCost: number;
  usefulLifeMonths: number;
  accumulatedOpening: number; // Đã khấu hao/phân bổ trước năm tài chính
  assetAccount: string; // 211, 213, 242
  depreciationAccount: string; // 2141, 2143, 242
  expenseAccount: string; // 642, 641, 627
  postedMonths: string[]; // ['2026-01', '2026-02']
  status: 'ACTIVE' | 'FULLY_DEPRECIATED' | 'DISPOSED';
}

export interface PayrollRow {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  baseSalary: number;
  allowance: number;
  standardDays: number;
  workDays: number;
  grossSalary: number;
  insuranceBase: number;
  bhxhEmp: number; // 8%
  bhytEmp: number; // 1.5%
  bhtnEmp: number; // 1%
  bhxhCo: number; // 17.5%
  bhytCo: number; // 3%
  bhtnCo: number; // 1%
  kpcdCo: number; // 2%
  dependents: number;
  taxableIncome: number;
  pitTax: number;
  netSalary: number;
  expenseAccount: string; // 6421 hoặc 6411
}

export interface PayrollSheet {
  id: string;
  month: string; // YYYY-MM
  createdAt: string;
  posted: boolean;
  voucherId?: string;
  rows: PayrollRow[];
}

export interface ExpectedEntry {
  debitAccount: string;
  creditAccount: string;
  amount: number;
  note?: string;
}

export type ExerciseDifficulty = 'CO_BAN' | 'TRUNG_BINH' | 'NANG_CAO' | 'TT99_MOI';

export interface PracticeExercise {
  id: string;
  code: string;
  title: string;
  module: string;
  difficulty: ExerciseDifficulty;
  scenario: string;
  hint: string;
  legalBasis: string;
  explanation: string;
  expectedEntries: ExpectedEntry[];
  suggestedVoucherType: VoucherType;
}

export interface ExerciseAttempt {
  exerciseId: string;
  completed: boolean;
  score: number; // 0..100
  lastSubmittedAt: string;
  userEntries: { debitAccount: string; creditAccount: string; amount: number }[];
}

export type UrgentTaskPriority = 'KHAN_CAP' | 'GAP' | 'BINH_THUONG';

export type UrgentTaskCategory =
  | 'TAM_UNG'
  | 'RUT_TIEN'
  | 'NOP_TIEN'
  | 'CHI_NCC'
  | 'THU_KH'
  | 'CHI_PHI'
  | 'QUYET_TOAN'
  | 'BAN_HANG'
  | 'NOP_THUE';

export type UrgentPace = 'NHE' | 'THUC_CHIEN' | 'CAO_DIEM';

export interface UrgentTaskDefinition {
  id: string;
  code: string;
  archetype?: string; // Nhóm nghiệp vụ sinh ngẫu nhiên
  dayNumber: number; // Ngày làm việc (1, 2, 3... vô hạn)
  stepOrder: number; // Thứ tự công việc phát sinh trong ngày (#1, #2, #3...)
  workDate: string; // Ngày hạch toán giả lập (VD: 2026-02-02)
  virtualTime: string; // Giờ hành chính lúc việc phát sinh (VD: 09:17)
  triggerMinute: number; // Phút thực tế trong ngày 30p lúc phát sinh
  sender: string;
  senderRole: string;
  title: string;
  message: string;
  priority: UrgentTaskPriority;
  category: UrgentTaskCategory;
  suggestedVoucherType: VoucherType;
  partnerId?: string;
  amount: number;
  hint: string;
  expectedEntries: ExpectedEntry[];
  requiresAdvanceSettlementModal?: boolean;
}

export interface UrgentTaskState {
  taskId: string;
  status: 'PENDING' | 'COMPLETED' | 'DISMISSED';
  triggeredAt: string;
  completedAt?: string;
  voucherId?: string;
  voucherNo?: string;
  score?: number;
  passedCheck?: boolean;
  feedback?: string;
  task?: UrgentTaskDefinition; // Lưu đầy đủ nội dung nghiệp vụ sinh ngẫu nhiên vào IndexedDB
}

export interface FullBackupPayload {
  version: string;
  exportedAt: string;
  standard: AccountingStandard;
  company: CompanyInfo;
  accounts: Account[];
  partners: Partner[];
  bankAccounts: BankAccount[];
  inventoryItems: InventoryItem[];
  vouchers: Voucher[];
  fixedAssets: FixedAsset[];
  payrollSheets: PayrollSheet[];
  exerciseAttempts: ExerciseAttempt[];
  urgentTaskStates?: UrgentTaskState[];
}

export interface ReconciliationCheck {
  id: string;
  name: string;
  accounts: string;
  subLedgerValue: number;
  generalLedgerValue: number;
  difference: number;
  status: 'OK' | 'WARNING' | 'ERROR';
  detail: string;
  targetModule: ModuleKey;
}

export interface CrossReconciliationReport {
  checks: ReconciliationCheck[];
  allPassed: boolean;
  errorCount: number;
  warningCount: number;
  draftVoucherCount: number;
  negativeStockItems: { code: string; name: string; closingQty: number }[];
}

export type ModuleKey =
  | 'dashboard'
  | 'cash'
  | 'bank'
  | 'purchase'
  | 'sales'
  | 'inventory'
  | 'costing'
  | 'tax'
  | 'assets'
  | 'payroll'
  | 'general'
  | 'reports'
  | 'catalog'
  | 'practice'
  | 'settings';
