import Dexie, { type Table } from 'dexie';
import type {
  Account,
  BankAccount,
  CompanyInfo,
  ExerciseAttempt,
  FixedAsset,
  FullBackupPayload,
  InventoryItem,
  Partner,
  PayrollSheet,
  UrgentTaskState,
  Voucher,
} from '../types/accounting';

export class MisaLocalDB extends Dexie {
  company!: Table<CompanyInfo, string>;
  accounts!: Table<Account, string>;
  partners!: Table<Partner, string>;
  bankAccounts!: Table<BankAccount, string>;
  inventoryItems!: Table<InventoryItem, string>;
  vouchers!: Table<Voucher, string>;
  fixedAssets!: Table<FixedAsset, string>;
  payrollSheets!: Table<PayrollSheet, string>;
  exerciseAttempts!: Table<ExerciseAttempt, string>;
  urgentTaskStates!: Table<UrgentTaskState, string>;

  constructor() {
    super('MisaAmisLocalTT99DB');
    this.version(1).stores({
      company: 'id',
      accounts: 'code, category, parentCode',
      partners: 'id, code, type',
      bankAccounts: 'id, accountNumber',
      inventoryItems: 'id, code, category',
      vouchers: 'id, voucherNo, voucherType, date, postedDate, status',
      fixedAssets: 'id, code, kind, status',
      payrollSheets: 'id, month, posted',
      exerciseAttempts: 'exerciseId, completed',
    });
    this.version(2).stores({
      company: 'id',
      accounts: 'code, category, parentCode',
      partners: 'id, code, type',
      bankAccounts: 'id, accountNumber',
      inventoryItems: 'id, code, category',
      vouchers: 'id, voucherNo, voucherType, date, postedDate, status',
      fixedAssets: 'id, code, kind, status',
      payrollSheets: 'id, month, posted',
      exerciseAttempts: 'exerciseId, completed',
      urgentTaskStates: 'taskId, status',
    });
  }
}

export const db = new MisaLocalDB();

export function validateBackupPayload(raw: unknown): FullBackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('File sao lưu không phải định dạng JSON đối tượng hợp lệ.');
  }
  const p = raw as Partial<FullBackupPayload>;

  if (
    !p.company ||
    typeof p.company !== 'object' ||
    typeof p.company.id !== 'string' ||
    !p.company.id.trim() ||
    typeof p.company.name !== 'string' ||
    !p.company.name.trim()
  ) {
    throw new Error('Thiếu thông tin doanh nghiệp hợp lệ (company.id, company.name) trong file sao lưu.');
  }

  if (!Array.isArray(p.accounts) || p.accounts.length === 0) {
    throw new Error('Danh mục hệ thống tài khoản (accounts) trống hoặc không hợp lệ.');
  }
  for (const a of p.accounts) {
    if (!a || typeof a.code !== 'string' || !a.code.trim() || typeof a.name !== 'string') {
      throw new Error('Phát hiện tài khoản kế toán không hợp lệ trong file sao lưu.');
    }
    if (!Number.isFinite(a.openingDebit) || !Number.isFinite(a.openingCredit)) {
      throw new Error(`Số dư đầu kỳ không hợp lệ ở tài khoản ${a.code}.`);
    }
  }

  const ensureArray = <T>(arr: unknown, fieldName: string): T[] => {
    if (arr === undefined) return [];
    if (!Array.isArray(arr)) {
      throw new Error(`Trường "${fieldName}" trong file sao lưu không phải mảng hợp lệ.`);
    }
    return arr as T[];
  };

  const partners = ensureArray<Partner>(p.partners, 'partners');
  for (const pt of partners) {
    if (!pt || typeof pt.id !== 'string' || !pt.id.trim() || typeof pt.name !== 'string') {
      throw new Error('Phát hiện đối tượng (partners) thiếu id hoặc tên.');
    }
  }

  const bankAccounts = ensureArray<BankAccount>(p.bankAccounts, 'bankAccounts');
  for (const ba of bankAccounts) {
    if (!ba || typeof ba.id !== 'string' || !ba.id.trim()) {
      throw new Error('Phát hiện tài khoản ngân hàng thiếu id.');
    }
  }

  const inventoryItems = ensureArray<InventoryItem>(p.inventoryItems, 'inventoryItems');
  for (const it of inventoryItems) {
    if (!it || typeof it.id !== 'string' || !it.id.trim() || typeof it.code !== 'string') {
      throw new Error('Phát hiện vật tư hàng hóa thiếu id hoặc mã.');
    }
  }

  const vouchers = ensureArray<Voucher>(p.vouchers, 'vouchers');
  for (const v of vouchers) {
    if (
      !v ||
      typeof v.id !== 'string' ||
      !v.id.trim() ||
      typeof v.voucherNo !== 'string' ||
      typeof v.postedDate !== 'string' ||
      !Array.isArray(v.lines)
    ) {
      throw new Error('Phát hiện chứng từ kế toán sai cấu trúc (thiếu id/voucherNo/postedDate/lines).');
    }
    for (const l of v.lines) {
      if (!l || !Number.isFinite(l.amount)) {
        throw new Error(`Chứng từ ${v.voucherNo} có dòng hạch toán với số tiền không hợp lệ.`);
      }
    }
  }

  const fixedAssets = ensureArray<FixedAsset>(p.fixedAssets, 'fixedAssets');
  for (const fa of fixedAssets) {
    if (!fa || typeof fa.id !== 'string' || !fa.id.trim() || !Array.isArray(fa.postedMonths)) {
      throw new Error('Phát hiện TSCĐ/CCDC sai cấu trúc trong file sao lưu.');
    }
  }

  const payrollSheets = ensureArray<PayrollSheet>(p.payrollSheets, 'payrollSheets');
  for (const ps of payrollSheets) {
    if (!ps || typeof ps.id !== 'string' || !ps.id.trim() || !Array.isArray(ps.rows)) {
      throw new Error('Phát hiện bảng lương sai cấu trúc trong file sao lưu.');
    }
  }

  const exerciseAttempts = ensureArray<ExerciseAttempt>(p.exerciseAttempts, 'exerciseAttempts');
  for (const ea of exerciseAttempts) {
    if (!ea || typeof ea.exerciseId !== 'string' || !ea.exerciseId.trim()) {
      throw new Error('Phát hiện lịch sử bài tập thiếu exerciseId.');
    }
  }

  const urgentTaskStates = ensureArray<UrgentTaskState>(p.urgentTaskStates, 'urgentTaskStates');

  return {
    version: typeof p.version === 'string' ? p.version : '1.0.0',
    exportedAt: typeof p.exportedAt === 'string' ? p.exportedAt : new Date().toISOString(),
    standard: 'TT99/2025/TT-BTC',
    company: {
      ...p.company,
      fiscalYear: Number.isFinite(p.company.fiscalYear) ? p.company.fiscalYear : 2026,
      standard: 'TT99/2025/TT-BTC',
      costingMethod: p.company.costingMethod === 'FIFO' ? 'FIFO' : 'BQGQ',
      vatMethod: p.company.vatMethod === 'TRUC_TIEP' ? 'TRUC_TIEP' : 'KHAU_TRU',
      currency: p.company.currency || 'VND',
    },
    accounts: p.accounts,
    partners,
    bankAccounts,
    inventoryItems,
    vouchers,
    fixedAssets,
    payrollSheets,
    exerciseAttempts,
    urgentTaskStates,
  };
}

export async function exportFullBackup(): Promise<FullBackupPayload> {
  const [
    companies,
    accounts,
    partners,
    bankAccounts,
    inventoryItems,
    vouchers,
    fixedAssets,
    payrollSheets,
    exerciseAttempts,
    urgentTaskStates,
  ] = await Promise.all([
    db.company.toArray(),
    db.accounts.toArray(),
    db.partners.toArray(),
    db.bankAccounts.toArray(),
    db.inventoryItems.toArray(),
    db.vouchers.toArray(),
    db.fixedAssets.toArray(),
    db.payrollSheets.toArray(),
    db.exerciseAttempts.toArray(),
    db.urgentTaskStates.toArray(),
  ]);

  if (!companies[0]) {
    throw new Error('Không tìm thấy thông tin doanh nghiệp để sao lưu.');
  }

  return {
    version: '1.2.0',
    exportedAt: new Date().toISOString(),
    standard: 'TT99/2025/TT-BTC',
    company: companies[0],
    accounts,
    partners,
    bankAccounts,
    inventoryItems,
    vouchers,
    fixedAssets,
    payrollSheets,
    exerciseAttempts,
    urgentTaskStates,
  };
}

export async function importFullBackup(rawPayload: unknown): Promise<void> {
  const payload = validateBackupPayload(rawPayload);

  await db.transaction(
    'rw',
    [
      db.company,
      db.accounts,
      db.partners,
      db.bankAccounts,
      db.inventoryItems,
      db.vouchers,
      db.fixedAssets,
      db.payrollSheets,
      db.exerciseAttempts,
      db.urgentTaskStates,
    ],
    async () => {
      await Promise.all([
        db.company.clear(),
        db.accounts.clear(),
        db.partners.clear(),
        db.bankAccounts.clear(),
        db.inventoryItems.clear(),
        db.vouchers.clear(),
        db.fixedAssets.clear(),
        db.payrollSheets.clear(),
        db.exerciseAttempts.clear(),
        db.urgentTaskStates.clear(),
      ]);

      await db.company.put(payload.company);
      if (payload.accounts.length) await db.accounts.bulkPut(payload.accounts);
      if (payload.partners.length) await db.partners.bulkPut(payload.partners);
      if (payload.bankAccounts.length) await db.bankAccounts.bulkPut(payload.bankAccounts);
      if (payload.inventoryItems.length) await db.inventoryItems.bulkPut(payload.inventoryItems);
      if (payload.vouchers.length) await db.vouchers.bulkPut(payload.vouchers);
      if (payload.fixedAssets.length) await db.fixedAssets.bulkPut(payload.fixedAssets);
      if (payload.payrollSheets.length) await db.payrollSheets.bulkPut(payload.payrollSheets);
      if (payload.exerciseAttempts.length) await db.exerciseAttempts.bulkPut(payload.exerciseAttempts);
      if (payload.urgentTaskStates?.length) await db.urgentTaskStates.bulkPut(payload.urgentTaskStates);
    }
  );
}
