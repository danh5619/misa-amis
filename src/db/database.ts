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
  }
}

export const db = new MisaLocalDB();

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
  ]);

  if (!companies[0]) {
    throw new Error('Không tìm thấy thông tin doanh nghiệp để sao lưu.');
  }

  return {
    version: '1.0.0',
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
  };
}

export async function importFullBackup(payload: FullBackupPayload): Promise<void> {
  if (!payload || !payload.company || !Array.isArray(payload.accounts)) {
    throw new Error('File sao lưu JSON không hợp lệ hoặc bị hỏng cấu trúc.');
  }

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
      ]);

      await db.company.put(payload.company);
      if (payload.accounts.length) await db.accounts.bulkPut(payload.accounts);
      if (payload.partners?.length) await db.partners.bulkPut(payload.partners);
      if (payload.bankAccounts?.length) await db.bankAccounts.bulkPut(payload.bankAccounts);
      if (payload.inventoryItems?.length) await db.inventoryItems.bulkPut(payload.inventoryItems);
      if (payload.vouchers?.length) await db.vouchers.bulkPut(payload.vouchers);
      if (payload.fixedAssets?.length) await db.fixedAssets.bulkPut(payload.fixedAssets);
      if (payload.payrollSheets?.length) await db.payrollSheets.bulkPut(payload.payrollSheets);
      if (payload.exerciseAttempts?.length) await db.exerciseAttempts.bulkPut(payload.exerciseAttempts);
    }
  );
}
