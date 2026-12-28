import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
import { db, exportFullBackup, importFullBackup } from '../db/database';
import {
  createBlankDatabase,
  ensureDatabaseInitialized,
  seedSampleDatabase,
} from '../data/sampleData';
import { buildPayrollRow, generateClosingLines } from '../engine/accountingEngine';
import { generateId, getNextVoucherNo } from '../utils/format';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}

interface AccountingContextValue {
  loading: boolean;
  company: CompanyInfo | null;
  accounts: Account[];
  partners: Partner[];
  bankAccounts: BankAccount[];
  inventoryItems: InventoryItem[];
  vouchers: Voucher[];
  fixedAssets: FixedAsset[];
  payrollSheets: PayrollSheet[];
  exerciseAttempts: ExerciseAttempt[];
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  reloadAll: () => Promise<void>;

  updateCompany: (company: CompanyInfo) => Promise<void>;
  saveAccount: (account: Account) => Promise<void>;
  deleteAccount: (code: string) => Promise<void>;
  savePartner: (partner: Partner) => Promise<void>;
  deletePartner: (id: string) => Promise<void>;
  saveBankAccount: (ba: BankAccount) => Promise<void>;
  deleteBankAccount: (id: string) => Promise<void>;
  saveInventoryItem: (item: InventoryItem) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;

  saveVoucher: (voucher: Voucher) => Promise<void>;
  deleteVoucher: (id: string) => Promise<void>;
  toggleVoucherStatus: (id: string) => Promise<void>;

  saveFixedAsset: (asset: FixedAsset) => Promise<void>;
  deleteFixedAsset: (id: string) => Promise<void>;
  postMonthlyDepreciation: (month: string) => Promise<Voucher | null>;

  generatePayrollSheet: (month: string, customWorkDays?: Record<string, number>) => Promise<PayrollSheet>;
  postPayrollSheet: (sheetId: string, payImmediately?: boolean) => Promise<Voucher | null>;
  deletePayrollSheet: (sheetId: string) => Promise<void>;

  postClosingEntry: (asOfDate: string) => Promise<Voucher | null>;
  saveExerciseAttempt: (attempt: ExerciseAttempt) => Promise<void>;

  resetToSample: () => Promise<void>;
  resetToBlank: (companyName?: string) => Promise<void>;
  exportJSON: () => Promise<FullBackupPayload>;
  importJSON: (payload: FullBackupPayload) => Promise<void>;
}

const AccountingContext = createContext<AccountingContextValue | null>(null);

export const AccountingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<CompanyInfo | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [fixedAssets, setFixedAssets] = useState<FixedAsset[]>([]);
  const [payrollSheets, setPayrollSheets] = useState<PayrollSheet[]>([]);
  const [exerciseAttempts, setExerciseAttempts] = useState<ExerciseAttempt[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const reloadAll = useCallback(async () => {
    await ensureDatabaseInitialized();
    const [co, accs, pts, bas, invs, vchs, fas, prs, atts] = await Promise.all([
      db.company.toArray(),
      db.accounts.orderBy('code').toArray(),
      db.partners.orderBy('code').toArray(),
      db.bankAccounts.toArray(),
      db.inventoryItems.orderBy('code').toArray(),
      db.vouchers.toArray(),
      db.fixedAssets.orderBy('code').toArray(),
      db.payrollSheets.orderBy('month').reverse().toArray(),
      db.exerciseAttempts.toArray(),
    ]);

    setCompany(co[0] ?? null);
    setAccounts(accs);
    setPartners(pts);
    setBankAccounts(bas);
    setInventoryItems(invs);
    setVouchers(
      vchs.sort((a, b) => b.postedDate.localeCompare(a.postedDate) || b.voucherNo.localeCompare(a.voucherNo))
    );
    setFixedAssets(fas);
    setPayrollSheets(prs);
    setExerciseAttempts(atts);
    setLoading(false);
  }, []);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  const updateCompany = async (co: CompanyInfo) => {
    await db.company.put(co);
    setCompany(co);
    notify('Đã lưu thông tin doanh nghiệp.');
  };

  const saveAccount = async (account: Account) => {
    await db.accounts.put(account);
    const all = await db.accounts.orderBy('code').toArray();
    setAccounts(all);
    notify(`Đã lưu tài khoản ${account.code} - ${account.name}.`);
  };

  const deleteAccount = async (code: string) => {
    const used = vouchers.some((v) =>
      v.lines.some((l) => l.debitAccount === code || l.creditAccount === code)
    );
    if (used) {
      notify(`Không thể xóa TK ${code} vì đã có chứng từ hạch toán phát sinh.`, 'error');
      return;
    }
    await db.accounts.delete(code);
    setAccounts((prev) => prev.filter((a) => a.code !== code));
    notify(`Đã xóa tài khoản ${code}.`, 'info');
  };

  const savePartner = async (partner: Partner) => {
    await db.partners.put(partner);
    const all = await db.partners.orderBy('code').toArray();
    setPartners(all);
    notify(`Đã lưu đối tượng ${partner.code} - ${partner.name}.`);
  };

  const deletePartner = async (id: string) => {
    await db.partners.delete(id);
    setPartners((prev) => prev.filter((p) => p.id !== id));
    notify('Đã xóa đối tượng.', 'info');
  };

  const saveBankAccount = async (ba: BankAccount) => {
    await db.bankAccounts.put(ba);
    setBankAccounts(await db.bankAccounts.toArray());
    notify(`Đã lưu tài khoản ngân hàng ${ba.accountNumber}.`);
  };

  const deleteBankAccount = async (id: string) => {
    await db.bankAccounts.delete(id);
    setBankAccounts((prev) => prev.filter((b) => b.id !== id));
    notify('Đã xóa tài khoản ngân hàng.', 'info');
  };

  const saveInventoryItem = async (item: InventoryItem) => {
    await db.inventoryItems.put(item);
    setInventoryItems(await db.inventoryItems.orderBy('code').toArray());
    notify(`Đã lưu vật tư/hàng hóa ${item.code}.`);
  };

  const deleteInventoryItem = async (id: string) => {
    await db.inventoryItems.delete(id);
    setInventoryItems((prev) => prev.filter((i) => i.id !== id));
    notify('Đã xóa vật tư/hàng hóa.', 'info');
  };

  const saveVoucher = async (voucher: Voucher) => {
    if (company?.lockedUntil && voucher.postedDate <= company.lockedUntil) {
      notify(`Kỳ kế toán đã khóa sổ đến ${company.lockedUntil}. Không thể ghi sổ chứng từ.`, 'error');
      return;
    }
    await db.vouchers.put(voucher);
    const all = await db.vouchers.toArray();
    setVouchers(
      all.sort((a, b) => b.postedDate.localeCompare(a.postedDate) || b.voucherNo.localeCompare(a.voucherNo))
    );
    notify(`Đã ghi sổ chứng từ ${voucher.voucherNo}.`);
  };

  const deleteVoucher = async (id: string) => {
    const target = vouchers.find((v) => v.id === id);
    if (target && company?.lockedUntil && target.postedDate <= company.lockedUntil) {
      notify(`Kỳ kế toán đã khóa sổ đến ${company.lockedUntil}. Không thể xóa chứng từ.`, 'error');
      return;
    }
    await db.vouchers.delete(id);
    setVouchers((prev) => prev.filter((v) => v.id !== id));
    notify('Đã xóa chứng từ.', 'info');
  };

  const toggleVoucherStatus = async (id: string) => {
    const target = vouchers.find((v) => v.id === id);
    if (!target) return;
    const updated: Voucher = {
      ...target,
      status: target.status === 'POSTED' ? 'DRAFT' : 'POSTED',
    };
    await db.vouchers.put(updated);
    setVouchers((prev) => prev.map((v) => (v.id === id ? updated : v)));
    notify(
      updated.status === 'POSTED'
        ? `Đã ghi sổ chứng từ ${updated.voucherNo}.`
        : `Đã bỏ ghi chứng từ ${updated.voucherNo}.`,
      'info'
    );
  };

  const saveFixedAsset = async (asset: FixedAsset) => {
    await db.fixedAssets.put(asset);
    setFixedAssets(await db.fixedAssets.orderBy('code').toArray());
    notify(`Đã lưu ${asset.kind === 'TSCD' ? 'TSCĐ' : 'CCDC'} ${asset.code}.`);
  };

  const deleteFixedAsset = async (id: string) => {
    await db.fixedAssets.delete(id);
    setFixedAssets((prev) => prev.filter((a) => a.id !== id));
    notify('Đã xóa tài sản/CCDC.', 'info');
  };

  const postMonthlyDepreciation = async (month: string): Promise<Voucher | null> => {
    const eligible = fixedAssets.filter(
      (a) => a.status === 'ACTIVE' && !a.postedMonths.includes(month) && a.usefulLifeMonths > 0
    );
    if (eligible.length === 0) {
      notify(`Tất cả TSCĐ/CCDC đang hoạt động đã được tính khấu hao/phân bổ tháng ${month}.`, 'info');
      return null;
    }

    const [y, m] = month.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    const postDate = `${month}-${String(lastDay).padStart(2, '0')}`;

    const lines = eligible.map((a) => {
      const monthly = Math.round(a.originalCost / a.usefulLifeMonths);
      const alreadyPosted = a.accumulatedOpening + a.postedMonths.length * monthly;
      const remain = Math.max(0, a.originalCost - alreadyPosted);
      const amt = Math.min(monthly, remain);
      return {
        id: generateId('kh'),
        description: `${a.kind === 'TSCD' ? 'Khấu hao' : 'Phân bổ'} ${a.name} (${month})`,
        debitAccount: a.expenseAccount,
        creditAccount: a.depreciationAccount,
        amount: amt,
      };
    }).filter((l) => l.amount > 0);

    if (lines.length === 0) {
      notify('Không còn giá trị còn lại để khấu hao/phân bổ.', 'info');
      return null;
    }

    const voucher: Voucher = {
      id: generateId('vkh'),
      voucherNo: getNextVoucherNo(
        'DEPRECIATION',
        vouchers.map((v) => v.voucherNo)
      ),
      voucherType: 'DEPRECIATION',
      date: postDate,
      postedDate: postDate,
      description: `Trích khấu hao TSCĐ và phân bổ CCDC tháng ${month}`,
      status: 'POSTED',
      lines,
      createdAt: new Date().toISOString(),
    };

    await db.vouchers.put(voucher);
    const updatedAssets = fixedAssets.map((a) => {
      if (!eligible.some((e) => e.id === a.id)) return a;
      const nextMonths = [...a.postedMonths, month];
      const monthly = Math.round(a.originalCost / a.usefulLifeMonths);
      const totalAcc = a.accumulatedOpening + nextMonths.length * monthly;
      return {
        ...a,
        postedMonths: nextMonths,
        status: totalAcc >= a.originalCost ? ('FULLY_DEPRECIATED' as const) : a.status,
      };
    });
    await db.fixedAssets.bulkPut(updatedAssets);
    await reloadAll();
    notify(`Đã hạch toán khấu hao/phân bổ tháng ${month} (${voucher.voucherNo}).`);
    return voucher;
  };

  const generatePayrollSheet = async (
    month: string,
    customWorkDays?: Record<string, number>
  ): Promise<PayrollSheet> => {
    const employees = partners.filter((p) => p.type === 'EMPLOYEE');
    const existing = payrollSheets.find((s) => s.month === month);
    const rows = employees.map((emp) =>
      buildPayrollRow(emp, customWorkDays?.[emp.id] ?? 22, 22)
    );
    const sheet: PayrollSheet = {
      id: existing?.id ?? `pr-${month}`,
      month,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      posted: existing?.posted ?? false,
      voucherId: existing?.voucherId,
      rows,
    };
    await db.payrollSheets.put(sheet);
    setPayrollSheets(await db.payrollSheets.orderBy('month').reverse().toArray());
    notify(`Đã lập bảng lương tháng ${month} cho ${rows.length} nhân viên.`);
    return sheet;
  };

  const postPayrollSheet = async (
    sheetId: string,
    payImmediately = true
  ): Promise<Voucher | null> => {
    const sheet = payrollSheets.find((s) => s.id === sheetId);
    if (!sheet) return null;
    if (sheet.posted) {
      notify(`Bảng lương tháng ${sheet.month} đã được hạch toán trước đó.`, 'info');
      return null;
    }

    const [y, m] = sheet.month.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    const postDate = `${sheet.month}-${String(lastDay).padStart(2, '0')}`;

    const salesGross = sheet.rows
      .filter((r) => r.expenseAccount === '6411')
      .reduce((s, r) => s + r.grossSalary, 0);
    const adminGross = sheet.rows
      .filter((r) => r.expenseAccount === '6421')
      .reduce((s, r) => s + r.grossSalary, 0);
    const coBhxh = sheet.rows.reduce((s, r) => s + r.bhxhCo, 0);
    const coBhyt = sheet.rows.reduce((s, r) => s + r.bhytCo, 0);
    const coBhtn = sheet.rows.reduce((s, r) => s + r.bhtnCo, 0);
    const coKpcd = sheet.rows.reduce((s, r) => s + r.kpcdCo, 0);
    const empBhxh = sheet.rows.reduce((s, r) => s + r.bhxhEmp, 0);
    const empBhyt = sheet.rows.reduce((s, r) => s + r.bhytEmp, 0);
    const empBhtn = sheet.rows.reduce((s, r) => s + r.bhtnEmp, 0);
    const empPit = sheet.rows.reduce((s, r) => s + r.pitTax, 0);
    const totalNet = sheet.rows.reduce((s, r) => s + r.netSalary, 0);

    const lines = [
      adminGross > 0 && {
        id: generateId('tl'),
        description: `Chi phí lương bộ phận Quản lý tháng ${sheet.month}`,
        debitAccount: '6421',
        creditAccount: '334',
        amount: adminGross,
      },
      salesGross > 0 && {
        id: generateId('tl'),
        description: `Chi phí lương bộ phận Kinh doanh tháng ${sheet.month}`,
        debitAccount: '6411',
        creditAccount: '334',
        amount: salesGross,
      },
      coBhxh > 0 && {
        id: generateId('tl'),
        description: `BHXH (17.5%) doanh nghiệp đóng tháng ${sheet.month}`,
        debitAccount: '6421',
        creditAccount: '3383',
        amount: coBhxh,
      },
      coBhyt > 0 && {
        id: generateId('tl'),
        description: `BHYT (3%) doanh nghiệp đóng tháng ${sheet.month}`,
        debitAccount: '6421',
        creditAccount: '3384',
        amount: coBhyt,
      },
      coBhtn > 0 && {
        id: generateId('tl'),
        description: `BHTN (1%) doanh nghiệp đóng tháng ${sheet.month}`,
        debitAccount: '6421',
        creditAccount: '3386',
        amount: coBhtn,
      },
      coKpcd > 0 && {
        id: generateId('tl'),
        description: `Kinh phí công đoàn (2%) doanh nghiệp đóng tháng ${sheet.month}`,
        debitAccount: '6421',
        creditAccount: '3382',
        amount: coKpcd,
      },
      empBhxh > 0 && {
        id: generateId('tl'),
        description: `Khấu trừ BHXH (8%) vào lương NLĐ tháng ${sheet.month}`,
        debitAccount: '334',
        creditAccount: '3383',
        amount: empBhxh,
      },
      empBhyt > 0 && {
        id: generateId('tl'),
        description: `Khấu trừ BHYT (1.5%) vào lương NLĐ tháng ${sheet.month}`,
        debitAccount: '334',
        creditAccount: '3384',
        amount: empBhyt,
      },
      empBhtn > 0 && {
        id: generateId('tl'),
        description: `Khấu trừ BHTN (1%) vào lương NLĐ tháng ${sheet.month}`,
        debitAccount: '334',
        creditAccount: '3386',
        amount: empBhtn,
      },
      empPit > 0 && {
        id: generateId('tl'),
        description: `Khấu trừ Thuế TNCN tháng ${sheet.month}`,
        debitAccount: '334',
        creditAccount: '3335',
        amount: empPit,
      },
      payImmediately &&
        totalNet > 0 && {
          id: generateId('tl'),
          description: `Chuyển khoản trả lương thực lĩnh tháng ${sheet.month}`,
          debitAccount: '334',
          creditAccount: '1121',
          amount: totalNet,
        },
    ].filter(Boolean) as Voucher['lines'];

    const voucher: Voucher = {
      id: generateId('vtl'),
      voucherNo: getNextVoucherNo(
        'PAYROLL',
        vouchers.map((v) => v.voucherNo)
      ),
      voucherType: 'PAYROLL',
      date: postDate,
      postedDate: postDate,
      description: `Hạch toán bảng lương, BHXH/BHYT/BHTN & Thuế TNCN tháng ${sheet.month}`,
      status: 'POSTED',
      lines,
      createdAt: new Date().toISOString(),
    };

    await db.vouchers.put(voucher);
    await db.payrollSheets.put({ ...sheet, posted: true, voucherId: voucher.id });
    await reloadAll();
    notify(`Đã hạch toán lương tháng ${sheet.month} (${voucher.voucherNo}).`);
    return voucher;
  };

  const deletePayrollSheet = async (sheetId: string) => {
    await db.payrollSheets.delete(sheetId);
    setPayrollSheets((prev) => prev.filter((s) => s.id !== sheetId));
    notify('Đã xóa bảng lương.', 'info');
  };

  const postClosingEntry = async (asOfDate: string): Promise<Voucher | null> => {
    const { lines } = generateClosingLines(accounts, vouchers, asOfDate);
    if (lines.length === 0) {
      notify('Không có số dư doanh thu/chi phí cần kết chuyển đến ngày đã chọn.', 'info');
      return null;
    }

    const voucher: Voucher = {
      id: generateId('vkc'),
      voucherNo: getNextVoucherNo(
        'CLOSING',
        vouchers.map((v) => v.voucherNo)
      ),
      voucherType: 'CLOSING',
      date: asOfDate,
      postedDate: asOfDate,
      description: `Kết chuyển lãi lỗ cuối kỳ đến ngày ${asOfDate} (TT99/2025/TT-BTC)`,
      status: 'POSTED',
      lines,
      createdAt: new Date().toISOString(),
    };

    await saveVoucher(voucher);
    return voucher;
  };

  const saveExerciseAttempt = async (attempt: ExerciseAttempt) => {
    await db.exerciseAttempts.put(attempt);
    setExerciseAttempts(await db.exerciseAttempts.toArray());
  };

  const resetToSample = async () => {
    await seedSampleDatabase();
    await reloadAll();
    notify('Đã khôi phục toàn bộ dữ liệu công ty mẫu Minh Anh (TT99/2025/TT-BTC).');
  };

  const resetToBlank = async (companyName?: string) => {
    await createBlankDatabase(companyName);
    await reloadAll();
    notify('Đã tạo bộ dữ liệu kế toán trắng mới theo Thông tư 99/2025/TT-BTC.', 'info');
  };

  const exportJSON = async () => exportFullBackup();

  const importJSON = async (payload: FullBackupPayload) => {
    await importFullBackup(payload);
    await reloadAll();
    notify('Đã khôi phục dữ liệu thành công từ file sao lưu JSON.');
  };

  return (
    <AccountingContext.Provider
      value={{
        loading,
        company,
        accounts,
        partners,
        bankAccounts,
        inventoryItems,
        vouchers,
        fixedAssets,
        payrollSheets,
        exerciseAttempts,
        toasts,
        notify,
        dismissToast,
        reloadAll,
        updateCompany,
        saveAccount,
        deleteAccount,
        savePartner,
        deletePartner,
        saveBankAccount,
        deleteBankAccount,
        saveInventoryItem,
        deleteInventoryItem,
        saveVoucher,
        deleteVoucher,
        toggleVoucherStatus,
        saveFixedAsset,
        deleteFixedAsset,
        postMonthlyDepreciation,
        generatePayrollSheet,
        postPayrollSheet,
        deletePayrollSheet,
        postClosingEntry,
        saveExerciseAttempt,
        resetToSample,
        resetToBlank,
        exportJSON,
        importJSON,
      }}
    >
      {children}
    </AccountingContext.Provider>
  );
};

export function useAccounting() {
  const ctx = useContext(AccountingContext);
  if (!ctx) throw new Error('useAccounting must be used inside AccountingProvider');
  return ctx;
}
