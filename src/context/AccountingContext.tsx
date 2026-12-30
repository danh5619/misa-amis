import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
  UrgentPace,
  UrgentTaskState,
  Voucher,
} from '../types/accounting';
import { db, exportFullBackup, importFullBackup } from '../db/database';
import {
  createBlankDatabase,
  ensureDatabaseInitialized,
  seedSampleDatabase,
} from '../data/sampleData';
import {
  generateRandomUrgentTask,
  getRandomNextDelaySec,
  getSimDayTitle,
  URGENT_TASKS,
} from '../data/urgentTasks';
import {
  buildPayrollRow,
  generateClosingLines,
  gradePracticeSubmission,
} from '../engine/accountingEngine';
import {
  formatVirtualOfficeTime,
  generateId,
  getMonthEndISO,
  getNextVoucherNo,
} from '../utils/format';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}

interface AccountingContextValue {
  loading: boolean;
  initError: string | null;
  company: CompanyInfo | null;
  accounts: Account[];
  partners: Partner[];
  bankAccounts: BankAccount[];
  inventoryItems: InventoryItem[];
  vouchers: Voucher[];
  fixedAssets: FixedAsset[];
  payrollSheets: PayrollSheet[];
  exerciseAttempts: ExerciseAttempt[];
  urgentTaskStates: UrgentTaskState[];
  activePopupTaskId: string | null;
  simDay: number;
  simElapsedSec: number;
  simDayDurationMin: number;
  simRunning: boolean;
  urgentPace: UrgentPace;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  reloadAll: () => Promise<void>;

  spawnRandomTasks: (count?: number, showPopup?: boolean) => Promise<UrgentTaskState[]>;
  advanceToNextDay: () => Promise<void>;
  dismissUrgentPopup: () => void;
  dismissUrgentTask: (taskId: string) => Promise<void>;
  completeUrgentTaskWithVoucher: (taskId: string, voucher: Voucher) => Promise<void>;
  resetUrgentTasks: () => Promise<void>;
  setUrgentSimConfig: (
    enabled: boolean,
    dayDurationMin?: number,
    pace?: UrgentPace
  ) => Promise<void>;

  updateCompany: (company: CompanyInfo) => Promise<void>;
  saveAccount: (account: Account, isCreate?: boolean) => Promise<boolean>;
  deleteAccount: (code: string) => Promise<void>;
  savePartner: (partner: Partner) => Promise<void>;
  deletePartner: (id: string) => Promise<void>;
  saveBankAccount: (ba: BankAccount) => Promise<void>;
  deleteBankAccount: (id: string) => Promise<void>;
  saveInventoryItem: (item: InventoryItem) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;

  saveVoucher: (voucher: Voucher) => Promise<boolean>;
  deleteVoucher: (id: string) => Promise<void>;
  toggleVoucherStatus: (id: string) => Promise<void>;

  saveFixedAsset: (asset: FixedAsset) => Promise<void>;
  deleteFixedAsset: (id: string) => Promise<void>;
  postMonthlyDepreciation: (month: string) => Promise<Voucher | null>;

  generatePayrollSheet: (month: string, customWorkDays?: Record<string, number>) => Promise<PayrollSheet | null>;
  updatePayrollSheetRows: (sheet: PayrollSheet) => Promise<void>;
  postPayrollSheet: (sheetId: string, payImmediately?: boolean) => Promise<Voucher | null>;
  deletePayrollSheet: (sheetId: string) => Promise<void>;

  postClosingEntry: (asOfDate: string) => Promise<Voucher | null>;
  saveExerciseAttempt: (attempt: ExerciseAttempt) => Promise<void>;

  resetToSample: () => Promise<void>;
  resetToBlank: (companyName?: string) => Promise<void>;
  exportJSON: () => Promise<FullBackupPayload>;
  importJSON: (payload: unknown) => Promise<void>;
}

const AccountingContext = createContext<AccountingContextValue | null>(null);

export const AccountingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [company, setCompany] = useState<CompanyInfo | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [fixedAssets, setFixedAssets] = useState<FixedAsset[]>([]);
  const [payrollSheets, setPayrollSheets] = useState<PayrollSheet[]>([]);
  const [exerciseAttempts, setExerciseAttempts] = useState<ExerciseAttempt[]>([]);
  const [urgentTaskStates, setUrgentTaskStates] = useState<UrgentTaskState[]>([]);
  const [activePopupTaskId, setActivePopupTaskId] = useState<string | null>(null);
  const [simDay, setSimDay] = useState<number>(1);
  const [simElapsedSec, setSimElapsedSec] = useState<number>(0);
  const [simDayDurationMin, setSimDayDurationMin] = useState<number>(30);
  const [simRunning, setSimRunning] = useState<boolean>(true);
  const [urgentPace, setUrgentPace] = useState<UrgentPace>('THUC_CHIEN');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const partnersRef = useRef<Partner[]>([]);
  const inventoryRef = useRef<InventoryItem[]>([]);
  const bankAccountsRef = useRef<BankAccount[]>([]);
  const simElapsedRef = useRef<number>(0);
  const bootstrapInFlightRef = useRef<boolean>(false);

  partnersRef.current = partners;
  inventoryRef.current = inventoryItems;
  bankAccountsRef.current = bankAccounts;
  simElapsedRef.current = simElapsedSec;

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const reloadAll = useCallback(async () => {
    try {
      setInitError(null);
      await ensureDatabaseInitialized();
      const [co, accs, pts, bas, invs, vchs, fas, prs, atts, uts] = await Promise.all([
        db.company.toArray(),
        db.accounts.orderBy('code').toArray(),
        db.partners.orderBy('code').toArray(),
        db.bankAccounts.toArray(),
        db.inventoryItems.orderBy('code').toArray(),
        db.vouchers.toArray(),
        db.fixedAssets.orderBy('code').toArray(),
        db.payrollSheets.orderBy('month').reverse().toArray(),
        db.exerciseAttempts.toArray(),
        db.urgentTaskStates.toArray(),
      ]);

      const loadedCo = co[0] ?? null;
      setCompany(loadedCo);
      setSimDay(loadedCo?.simDay && loadedCo.simDay >= 1 ? loadedCo.simDay : 1);
      setSimElapsedSec(
        loadedCo?.simElapsedSec && loadedCo.simElapsedSec >= 0 ? loadedCo.simElapsedSec : 0
      );
      setSimDayDurationMin(
        loadedCo?.simDayDurationMin && loadedCo.simDayDurationMin >= 5
          ? loadedCo.simDayDurationMin
          : 30
      );
      setSimRunning(loadedCo?.urgentSimEnabled ?? true);
      setUrgentPace(loadedCo?.urgentPace ?? 'THUC_CHIEN');
      setAccounts(accs);
      setPartners(pts);
      setBankAccounts(bas);
      setInventoryItems(invs);
      setVouchers(
        vchs.sort(
          (a, b) =>
            (b.postedDate ?? '').localeCompare(a.postedDate ?? '') ||
            (b.voucherNo ?? '').localeCompare(a.voucherNo ?? '')
        )
      );
      setFixedAssets(fas);
      setPayrollSheets(prs);
      setExerciseAttempts(atts);
      // Hydrate or keep only states that have an embedded task definition (drop legacy pre-generator IDs)
      const fallbackMap = new Map(URGENT_TASKS.map((t) => [t.id, t]));
      const hydrated = uts
        .map((u) => (u.task ? u : fallbackMap.has(u.taskId) ? { ...u, task: fallbackMap.get(u.taskId) } : null))
        .filter((u): u is UrgentTaskState => Boolean(u && u.task))
        .sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt));
      setUrgentTaskStates(hydrated);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể khởi tạo cơ sở dữ liệu IndexedDB trên trình duyệt.';
      setInitError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  const updateCompany = async (co: CompanyInfo) => {
    try {
      await db.company.put(co);
      setCompany(co);
      notify('Đã lưu thông tin doanh nghiệp.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi khi lưu thông tin doanh nghiệp.', 'error');
    }
  };

  const saveAccount = async (account: Account, isCreate = false): Promise<boolean> => {
    try {
      const trimmedCode = account.code.trim();
      if (!trimmedCode || !account.name.trim()) {
        notify('Vui lòng nhập đầy đủ Số tài khoản và Tên tài khoản.', 'error');
        return false;
      }

      if (isCreate && accounts.some((a) => a.code === trimmedCode)) {
        notify(`Tài khoản ${trimmedCode} đã tồn tại trong danh mục.`, 'error');
        return false;
      }

      // Derive longest existing parent prefix for custom sub-accounts
      let derivedParent = account.parentCode;
      if (!derivedParent && trimmedCode.length > 3) {
        for (let len = trimmedCode.length - 1; len >= 3; len--) {
          const candidate = trimmedCode.slice(0, len);
          if (accounts.some((a) => a.code === candidate)) {
            derivedParent = candidate;
            break;
          }
        }
      }

      // Triệt tiêu số dư Nợ - Có đầu kỳ cho tài khoản không phải công nợ lưỡng tính (131/331)
      let openD = Number.isFinite(account.openingDebit) ? Math.max(0, account.openingDebit) : 0;
      let openC = Number.isFinite(account.openingCredit) ? Math.max(0, account.openingCredit) : 0;
      if (trimmedCode !== '131' && trimmedCode !== '331' && openD > 0 && openC > 0) {
        if (openD >= openC) {
          openD = openD - openC;
          openC = 0;
        } else {
          openC = openC - openD;
          openD = 0;
        }
      }

      const toSave: Account = {
        ...account,
        code: trimmedCode,
        parentCode: derivedParent,
        openingDebit: openD,
        openingCredit: openC,
      };

      await db.transaction('rw', [db.accounts], async () => {
        await db.accounts.put(toSave);
        if (derivedParent) {
          const parentAcc = await db.accounts.get(derivedParent);
          if (parentAcc && parentAcc.isDetail) {
            await db.accounts.put({ ...parentAcc, isDetail: false });
          }
        }
      });

      const all = await db.accounts.orderBy('code').toArray();
      setAccounts(all);
      notify(`Đã lưu tài khoản ${toSave.code} - ${toSave.name}.`);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi khi lưu tài khoản.', 'error');
      return false;
    }
  };

  const deleteAccount = async (code: string) => {
    const hasChildren = accounts.some((a) => a.parentCode === code || (a.code !== code && a.code.startsWith(code)));
    if (hasChildren) {
      notify(`Không thể xóa TK ${code} vì đang có tài khoản con chi tiết.`, 'error');
      return;
    }
    const acc = accounts.find((a) => a.code === code);
    if (acc && (acc.openingDebit > 0 || acc.openingCredit > 0)) {
      notify(`Không thể xóa TK ${code} khi còn số dư đầu kỳ khác 0.`, 'error');
      return;
    }
    const usedInVouchers = vouchers.some((v) =>
      v.lines.some((l) => l.debitAccount === code || l.creditAccount === code)
    );
    const usedInAssets = fixedAssets.some(
      (a) => a.assetAccount === code || a.depreciationAccount === code || a.expenseAccount === code
    );
    const usedInItems = inventoryItems.some(
      (i) => i.accountCode === code || i.revenueAccount === code || i.cogsAccount === code
    );
    const usedInBanks = bankAccounts.some((b) => b.glAccount === code);

    if (usedInVouchers || usedInAssets || usedInItems || usedInBanks) {
      notify(`Không thể xóa TK ${code} vì đang được sử dụng trong chứng từ hoặc danh mục.`, 'error');
      return;
    }

    await db.transaction('rw', [db.accounts], async () => {
      await db.accounts.delete(code);
      if (acc?.parentCode) {
        const siblings = await db.accounts.where('parentCode').equals(acc.parentCode).count();
        if (siblings === 0) {
          const parentAcc = await db.accounts.get(acc.parentCode);
          if (parentAcc) await db.accounts.put({ ...parentAcc, isDetail: true });
        }
      }
    });
    setAccounts(await db.accounts.orderBy('code').toArray());
    notify(`Đã xóa tài khoản ${code}.`, 'info');
  };

  const savePartner = async (partner: Partner) => {
    try {
      await db.partners.put(partner);
      setPartners(await db.partners.orderBy('code').toArray());
      notify(`Đã lưu đối tượng ${partner.code} - ${partner.name}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi khi lưu đối tượng.', 'error');
    }
  };

  const deletePartner = async (id: string) => {
    const usedInVouchers = vouchers.some(
      (v) => v.partnerId === id || v.lines.some((l) => l.partnerId === id)
    );
    const usedInPayroll = payrollSheets.some((s) => s.rows.some((r) => r.employeeId === id));
    if (usedInVouchers || usedInPayroll) {
      notify('Không thể xóa đối tượng vì đã phát sinh chứng từ hoặc bảng lương liên quan.', 'error');
      return;
    }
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
    if (vouchers.some((v) => v.bankAccountId === id)) {
      notify('Không thể xóa tài khoản ngân hàng vì đã có chứng từ giao dịch.', 'error');
      return;
    }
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
    if (vouchers.some((v) => v.lines.some((l) => l.inventoryItemId === id))) {
      notify('Không thể xóa hàng hóa vì đã phát sinh chứng từ nhập/xuất kho.', 'error');
      return;
    }
    await db.inventoryItems.delete(id);
    setInventoryItems((prev) => prev.filter((i) => i.id !== id));
    notify('Đã xóa vật tư/hàng hóa.', 'info');
  };

  const saveVoucher = async (voucher: Voucher): Promise<boolean> => {
    try {
      const existing = vouchers.find((v) => v.id === voucher.id);
      if (company?.lockedUntil) {
        if (existing && existing.postedDate <= company.lockedUntil) {
          notify(
            `Chứng từ ${existing.voucherNo} thuộc kỳ đã khóa sổ (đến ${company.lockedUntil}). Không thể sửa.`,
            'error'
          );
          return false;
        }
        if (voucher.postedDate <= company.lockedUntil) {
          notify(
            `Kỳ kế toán đã khóa sổ đến ${company.lockedUntil}. Không thể ghi sổ vào ngày ${voucher.postedDate}.`,
            'error'
          );
          return false;
        }
      }

      const duplicate = vouchers.find(
        (v) => v.id !== voucher.id && v.voucherNo.toLowerCase() === voucher.voucherNo.toLowerCase()
      );
      if (duplicate) {
        notify(`Số chứng từ "${voucher.voucherNo}" đã tồn tại. Vui lòng dùng số khác.`, 'error');
        return false;
      }

      await db.vouchers.put(voucher);
      const all = await db.vouchers.toArray();
      setVouchers(
        all.sort((a, b) => b.postedDate.localeCompare(a.postedDate) || b.voucherNo.localeCompare(a.voucherNo))
      );
      notify(`Đã lưu chứng từ ${voucher.voucherNo}.`);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi khi lưu chứng từ.', 'error');
      return false;
    }
  };

  const deleteVoucher = async (id: string) => {
    const target = vouchers.find((v) => v.id === id);
    if (!target) return;
    if (company?.lockedUntil && target.postedDate <= company.lockedUntil) {
      notify(`Kỳ kế toán đã khóa sổ đến ${company.lockedUntil}. Không thể xóa chứng từ.`, 'error');
      return;
    }

    await db.transaction('rw', [db.vouchers, db.payrollSheets, db.fixedAssets], async () => {
      await db.vouchers.delete(id);

      // Revert linked payroll sheet status if a PAYROLL voucher is deleted
      if (target.voucherType === 'PAYROLL') {
        const linkedSheets = await db.payrollSheets.toArray();
        for (const s of linkedSheets) {
          if (s.voucherId === id) {
            await db.payrollSheets.put({ ...s, posted: false, voucherId: undefined });
          }
        }
      }

      // Revert linked depreciation month on fixed assets if a DEPRECIATION voucher is deleted
      if (target.voucherType === 'DEPRECIATION') {
        const month = target.postedDate.slice(0, 7);
        const allAssets = await db.fixedAssets.toArray();
        const updated = allAssets
          .filter((a) => a.postedMonths.includes(month))
          .map((a) => ({
            ...a,
            postedMonths: a.postedMonths.filter((m) => m !== month),
            status: 'ACTIVE' as const,
          }));
        if (updated.length > 0) await db.fixedAssets.bulkPut(updated);
      }
    });

    await reloadAll();
    notify(`Đã xóa chứng từ ${target.voucherNo}.`, 'info');
  };

  const toggleVoucherStatus = async (id: string) => {
    const target = vouchers.find((v) => v.id === id);
    if (!target) return;
    if (company?.lockedUntil && target.postedDate <= company.lockedUntil) {
      notify(`Kỳ kế toán đã khóa sổ đến ${company.lockedUntil}. Không thể ghi/bỏ ghi chứng từ.`, 'error');
      return;
    }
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
    const postDate = getMonthEndISO(month);
    if (!postDate) {
      notify('Kỳ tính khấu hao không hợp lệ (định dạng YYYY-MM).', 'error');
      return null;
    }
    if (company?.lockedUntil && postDate <= company.lockedUntil) {
      notify(`Kỳ kế toán đã khóa sổ đến ${company.lockedUntil}. Không thể hạch toán khấu hao tháng ${month}.`, 'error');
      return null;
    }

    let createdVoucher: Voucher | null = null;
    await db.transaction('rw', [db.vouchers, db.fixedAssets], async () => {
      const currentAssets = await db.fixedAssets.toArray();
      const currentVouchers = await db.vouchers.toArray();

      const eligible = currentAssets.filter(
        (a) =>
          a.status === 'ACTIVE' &&
          a.usefulLifeMonths > 0 &&
          a.acquisitionDate.slice(0, 7) <= month &&
          !a.postedMonths.includes(month)
      );
      if (eligible.length === 0) return;

      const lines = eligible
        .map((a) => {
          const monthly = Math.round(a.originalCost / a.usefulLifeMonths);
          const alreadyPosted = a.accumulatedOpening + a.postedMonths.length * monthly;
          const remain = Math.max(0, a.originalCost - alreadyPosted);
          // On the final month of useful life, take exact remaining book value to prevent rounding drift
          const isFinalMonth = a.postedMonths.length + 1 >= a.usefulLifeMonths;
          const amt = isFinalMonth ? remain : Math.min(monthly, remain);
          return {
            assetId: a.id,
            line: {
              id: generateId('kh'),
              description: `${a.kind === 'TSCD' ? 'Khấu hao' : 'Phân bổ'} ${a.name} (${month})`,
              debitAccount: a.expenseAccount,
              creditAccount: a.depreciationAccount,
              amount: amt,
            },
            fullyDepreciated: remain - amt <= 0 || isFinalMonth,
          };
        })
        .filter((x) => x.line.amount > 0);

      if (lines.length === 0) return;

      const voucher: Voucher = {
        id: generateId('vkh'),
        voucherNo: getNextVoucherNo(
          'DEPRECIATION',
          currentVouchers.map((v) => v.voucherNo)
        ),
        voucherType: 'DEPRECIATION',
        date: postDate,
        postedDate: postDate,
        description: `Trích khấu hao TSCĐ và phân bổ CCDC tháng ${month}`,
        status: 'POSTED',
        lines: lines.map((x) => x.line),
        createdAt: new Date().toISOString(),
      };

      const fullyMap = new Map(lines.map((x) => [x.assetId, x.fullyDepreciated]));
      const updatedAssets = currentAssets
        .filter((a) => fullyMap.has(a.id))
        .map((a) => ({
          ...a,
          postedMonths: [...a.postedMonths, month],
          status: fullyMap.get(a.id) ? ('FULLY_DEPRECIATED' as const) : a.status,
        }));

      await db.vouchers.put(voucher);
      await db.fixedAssets.bulkPut(updatedAssets);
      createdVoucher = voucher;
    });

    if (!createdVoucher) {
      notify(
        `Không có TSCĐ/CCDC hợp lệ cần trích khấu hao tháng ${month} (đã trích hoặc chưa tới ngày ghi tăng).`,
        'info'
      );
      return null;
    }

    await reloadAll();
    notify(`Đã hạch toán khấu hao/phân bổ tháng ${month} (${(createdVoucher as Voucher).voucherNo}).`);
    return createdVoucher;
  };

  const generatePayrollSheet = async (
    month: string,
    customWorkDays?: Record<string, number>
  ): Promise<PayrollSheet | null> => {
    if (!getMonthEndISO(month)) {
      notify('Vui lòng chọn tháng bảng lương hợp lệ (YYYY-MM).', 'error');
      return null;
    }
    const existing = payrollSheets.find((s) => s.month === month);
    if (existing?.posted) {
      notify(`Bảng lương tháng ${month} đã hạch toán vào sổ cái, không thể tạo đè.`, 'error');
      return existing;
    }

    const employees = partners.filter((p) => p.type === 'EMPLOYEE');
    if (employees.length === 0) {
      notify('Chưa có nhân viên nào trong Danh mục để lập bảng lương.', 'error');
      return null;
    }

    const rows = employees.map((emp) =>
      buildPayrollRow(emp, customWorkDays?.[emp.id] ?? 22, 22)
    );
    const sheet: PayrollSheet = {
      id: existing?.id ?? `pr-${month}`,
      month,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      posted: false,
      rows,
    };
    await db.payrollSheets.put(sheet);
    setPayrollSheets(await db.payrollSheets.orderBy('month').reverse().toArray());
    notify(`Đã lập bảng lương tháng ${month} cho ${rows.length} nhân viên.`);
    return sheet;
  };

  const updatePayrollSheetRows = async (sheet: PayrollSheet) => {
    if (sheet.posted) return;
    await db.payrollSheets.put(sheet);
    setPayrollSheets(await db.payrollSheets.orderBy('month').reverse().toArray());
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
    const postDate = getMonthEndISO(sheet.month);
    if (!postDate) {
      notify('Tháng bảng lương không hợp lệ.', 'error');
      return null;
    }
    if (company?.lockedUntil && postDate <= company.lockedUntil) {
      notify(`Kỳ kế toán đã khóa sổ đến ${company.lockedUntil}. Không thể hạch toán lương tháng ${sheet.month}.`, 'error');
      return null;
    }

    let createdVoucher: Voucher | null = null;
    await db.transaction('rw', [db.vouchers, db.payrollSheets], async () => {
      const freshSheet = await db.payrollSheets.get(sheetId);
      if (!freshSheet || freshSheet.posted) return;
      const currentVouchers = await db.vouchers.toArray();

      const salesRows = freshSheet.rows.filter((r) => r.expenseAccount === '6411');
      const adminRows = freshSheet.rows.filter((r) => r.expenseAccount !== '6411');

      const salesGross = salesRows.reduce((s, r) => s + r.grossSalary, 0);
      const adminGross = adminRows.reduce((s, r) => s + r.grossSalary, 0);

      const sumCo = (rows: typeof freshSheet.rows) => ({
        bhxh: rows.reduce((s, r) => s + r.bhxhCo, 0),
        bhyt: rows.reduce((s, r) => s + r.bhytCo, 0),
        bhtn: rows.reduce((s, r) => s + r.bhtnCo, 0),
        kpcd: rows.reduce((s, r) => s + r.kpcdCo, 0),
      });
      const adminCo = sumCo(adminRows);
      const salesCo = sumCo(salesRows);

      const empBhxh = freshSheet.rows.reduce((s, r) => s + r.bhxhEmp, 0);
      const empBhyt = freshSheet.rows.reduce((s, r) => s + r.bhytEmp, 0);
      const empBhtn = freshSheet.rows.reduce((s, r) => s + r.bhtnEmp, 0);
      const empPit = freshSheet.rows.reduce((s, r) => s + r.pitTax, 0);
      const totalNet = freshSheet.rows.reduce((s, r) => s + r.netSalary, 0);

      const makeCoLines = (
        deptLabel: string,
        expenseAcc: string,
        co: { bhxh: number; bhyt: number; bhtn: number; kpcd: number }
      ) =>
        [
          co.bhxh > 0 && {
            id: generateId('tl'),
            description: `BHXH (17.5%) DN đóng — ${deptLabel} (${freshSheet.month})`,
            debitAccount: expenseAcc,
            creditAccount: '3383',
            amount: co.bhxh,
          },
          co.bhyt > 0 && {
            id: generateId('tl'),
            description: `BHYT (3%) DN đóng — ${deptLabel} (${freshSheet.month})`,
            debitAccount: expenseAcc,
            creditAccount: '3384',
            amount: co.bhyt,
          },
          co.bhtn > 0 && {
            id: generateId('tl'),
            description: `BHTN (1%) DN đóng — ${deptLabel} (${freshSheet.month})`,
            debitAccount: expenseAcc,
            creditAccount: '3386',
            amount: co.bhtn,
          },
          co.kpcd > 0 && {
            id: generateId('tl'),
            description: `KPCĐ (2%) DN đóng — ${deptLabel} (${freshSheet.month})`,
            debitAccount: expenseAcc,
            creditAccount: '3382',
            amount: co.kpcd,
          },
        ].filter(Boolean) as Voucher['lines'];

      const lines = [
        adminGross > 0 && {
          id: generateId('tl'),
          description: `Chi phí lương bộ phận Quản lý tháng ${freshSheet.month}`,
          debitAccount: '6421',
          creditAccount: '334',
          amount: adminGross,
        },
        salesGross > 0 && {
          id: generateId('tl'),
          description: `Chi phí lương bộ phận Kinh doanh tháng ${freshSheet.month}`,
          debitAccount: '6411',
          creditAccount: '334',
          amount: salesGross,
        },
        ...makeCoLines('Bộ phận Quản lý', '6421', adminCo),
        ...makeCoLines('Bộ phận Kinh doanh', '6411', salesCo),
        empBhxh > 0 && {
          id: generateId('tl'),
          description: `Khấu trừ BHXH (8%) vào lương NLĐ tháng ${freshSheet.month}`,
          debitAccount: '334',
          creditAccount: '3383',
          amount: empBhxh,
        },
        empBhyt > 0 && {
          id: generateId('tl'),
          description: `Khấu trừ BHYT (1.5%) vào lương NLĐ tháng ${freshSheet.month}`,
          debitAccount: '334',
          creditAccount: '3384',
          amount: empBhyt,
        },
        empBhtn > 0 && {
          id: generateId('tl'),
          description: `Khấu trừ BHTN (1%) vào lương NLĐ tháng ${freshSheet.month}`,
          debitAccount: '334',
          creditAccount: '3386',
          amount: empBhtn,
        },
        empPit > 0 && {
          id: generateId('tl'),
          description: `Khấu trừ Thuế TNCN tháng ${freshSheet.month}`,
          debitAccount: '334',
          creditAccount: '3335',
          amount: empPit,
        },
        payImmediately &&
          totalNet > 0 && {
            id: generateId('tl'),
            description: `Chuyển khoản trả lương thực lĩnh tháng ${freshSheet.month}`,
            debitAccount: '334',
            creditAccount: '1121',
            amount: totalNet,
          },
      ].filter(Boolean) as Voucher['lines'];

      const voucher: Voucher = {
        id: generateId('vtl'),
        voucherNo: getNextVoucherNo(
          'PAYROLL',
          currentVouchers.map((v) => v.voucherNo)
        ),
        voucherType: 'PAYROLL',
        date: postDate,
        postedDate: postDate,
        description: `Hạch toán bảng lương, BHXH/BHYT/BHTN & Thuế TNCN tháng ${freshSheet.month}`,
        status: 'POSTED',
        lines,
        createdAt: new Date().toISOString(),
      };

      await db.vouchers.put(voucher);
      await db.payrollSheets.put({ ...freshSheet, posted: true, voucherId: voucher.id });
      createdVoucher = voucher;
    });

    if (!createdVoucher) return null;
    await reloadAll();
    notify(`Đã hạch toán lương tháng ${sheet.month} (${(createdVoucher as Voucher).voucherNo}).`);
    return createdVoucher;
  };

  const deletePayrollSheet = async (sheetId: string) => {
    const target = payrollSheets.find((s) => s.id === sheetId);
    if (target?.posted) {
      notify('Không thể xóa bảng lương đã hạch toán. Hãy xóa chứng từ lương (TL) trước.', 'error');
      return;
    }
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

    const ok = await saveVoucher(voucher);
    return ok ? voucher : null;
  };

  const saveExerciseAttempt = async (attempt: ExerciseAttempt) => {
    await db.exerciseAttempts.put(attempt);
    setExerciseAttempts(await db.exerciseAttempts.toArray());
  };

  const persistClockState = useCallback(
    async (
      nextDay: number,
      nextElapsedSec: number,
      nextEnabled?: boolean,
      nextDurationMin?: number,
      nextPace?: UrgentPace
    ) => {
      const currentCo = (await db.company.toArray())[0];
      if (!currentCo) return;
      const updated: CompanyInfo = {
        ...currentCo,
        simDay: nextDay,
        simElapsedSec: nextElapsedSec,
        urgentSimEnabled: nextEnabled ?? currentCo.urgentSimEnabled ?? true,
        simDayDurationMin: nextDurationMin ?? currentCo.simDayDurationMin ?? 30,
        urgentPace: nextPace ?? currentCo.urgentPace ?? 'THUC_CHIEN',
      };
      await db.company.put(updated);
      setCompany(updated);
    },
    []
  );

  const spawnRandomTasksForDay = useCallback(
    async (
      targetDay: number,
      count = 1,
      showPopup = true,
      elapsedOverride?: number
    ): Promise<UrgentTaskState[]> => {
      const existingAll = (await db.urgentTaskStates.toArray()).filter((u) => Boolean(u.task));
      const sameDayTasks = existingAll.filter((u) => u.task?.dayNumber === targetDay);
      let nextOrder = sameDayTasks.reduce((m, u) => Math.max(m, u.task?.stepOrder ?? 0), 0);

      // Avoid repeating the 6 most recently generated archetypes
      const recentArchetypes = existingAll
        .sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt))
        .slice(0, 6)
        .map((u) => u.task?.archetype)
        .filter((a): a is string => Boolean(a));

      const elapsed = elapsedOverride ?? simElapsedRef.current;
      const virtualTime = formatVirtualOfficeTime(elapsed, simDayDurationMin);
      const triggerMinute = Math.round((elapsed / Math.max(60, simDayDurationMin * 60)) * 30);

      const created: UrgentTaskState[] = [];
      const baseTime = Date.now();
      for (let i = 0; i < count; i++) {
        nextOrder += 1;
        const def = generateRandomUrgentTask({
          dayNumber: targetDay,
          stepOrder: nextOrder,
          virtualTime,
          triggerMinute,
          partners: partnersRef.current,
          inventoryItems: inventoryRef.current,
          bankAccounts: bankAccountsRef.current,
          recentArchetypes,
        });
        if (def.archetype) {
          recentArchetypes.unshift(def.archetype);
          if (recentArchetypes.length > 6) recentArchetypes.pop();
        }
        created.push({
          taskId: def.id,
          status: 'PENDING',
          triggeredAt: new Date(baseTime + i).toISOString(),
          task: def,
        });
      }

      await db.urgentTaskStates.bulkPut(created);
      const all = (await db.urgentTaskStates.toArray())
        .filter((u) => Boolean(u.task))
        .sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt));
      setUrgentTaskStates(all);

      if (showPopup && created.length > 0) {
        setActivePopupTaskId(created[created.length - 1].taskId);
      }
      return created;
    },
    [simDayDurationMin]
  );

  const spawnRandomTasks = useCallback(
    async (count = 1, showPopup = true): Promise<UrgentTaskState[]> => {
      const created = await spawnRandomTasksForDay(simDay, count, showPopup);
      if (count > 1) {
        notify(`🔥 Đã phát sinh thêm ${created.length} nghiệp vụ ngẫu nhiên cho Ngày ${simDay}!`, 'info');
      }
      return created;
    },
    [simDay, spawnRandomTasksForDay, notify]
  );

  const advanceToNextDay = useCallback(async () => {
    const nextDay = simDay + 1;
    setSimDay(nextDay);
    setSimElapsedSec(0);
    await persistClockState(nextDay, 0);
    await spawnRandomTasksForDay(nextDay, 5, true, 0);
    notify(
      `☀️ Chuyển sang ${getSimDayTitle(nextDay)}! Đã phát sinh 5 nghiệp vụ đầu ngày và tiếp tục phát sinh ngẫu nhiên trong 30 phút.`,
      'info'
    );
  }, [simDay, persistClockState, spawnRandomTasksForDay, notify]);

  const dismissUrgentPopup = useCallback(() => {
    setActivePopupTaskId(null);
  }, []);

  const dismissUrgentTask = async (taskId: string) => {
    const existing = await db.urgentTaskStates.get(taskId);
    if (!existing) return;
    await db.urgentTaskStates.put({ ...existing, status: 'DISMISSED' });
    const updated = (await db.urgentTaskStates.toArray())
      .filter((u) => Boolean(u.task))
      .sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt));
    setUrgentTaskStates(updated);
    setActivePopupTaskId((prev) => (prev === taskId ? null : prev));
    notify('Đã bỏ qua công việc này.', 'info');
  };

  const completeUrgentTaskWithVoucher = async (taskId: string, voucher: Voucher) => {
    const existing = await db.urgentTaskStates.get(taskId);
    const def = existing?.task ?? URGENT_TASKS.find((t) => t.id === taskId);
    if (!def) return;

    let score = 100;
    let passedCheck = true;
    let feedback = `Đã hạch toán chuẩn nghiệp vụ và ghi sổ chứng từ ${voucher.voucherNo}!`;

    if (def.expectedEntries.length > 0) {
      const res = gradePracticeSubmission(
        {
          id: def.id,
          code: def.code,
          title: def.title,
          module: def.category,
          difficulty: 'TRUNG_BINH',
          scenario: def.message,
          hint: def.hint,
          legalBasis: 'Thông tư 99/2025/TT-BTC',
          explanation: def.hint,
          expectedEntries: def.expectedEntries,
          suggestedVoucherType: def.suggestedVoucherType,
        },
        voucher.lines.map((l) => ({
          debitAccount: l.debitAccount,
          creditAccount: l.creditAccount,
          amount: l.amount,
        }))
      );
      score = res.score;
      passedCheck = res.passed;
      if (!res.passed) {
        const wrongLines = res.items
          .filter((it) => !it.matched)
          .map((it) => it.reason)
          .join(' ');
        feedback = `Đạt ${score}/100đ (${voucher.voucherNo}). ${wrongLines} Gợi ý: ${def.hint}`;
      }
    }

    const next: UrgentTaskState = {
      taskId,
      status: passedCheck ? 'COMPLETED' : 'PENDING',
      triggeredAt: existing?.triggeredAt ?? new Date().toISOString(),
      completedAt: passedCheck ? new Date().toISOString() : undefined,
      voucherId: voucher.id,
      voucherNo: voucher.voucherNo,
      score,
      passedCheck,
      feedback,
      task: def,
    };

    await db.urgentTaskStates.put(next);
    const updated = (await db.urgentTaskStates.toArray())
      .filter((u) => Boolean(u.task))
      .sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt));
    setUrgentTaskStates(updated);
    setActivePopupTaskId((prev) => (prev === taskId ? null : prev));

    if (passedCheck) {
      notify(
        `🎉 Chuẩn nghiệp vụ! Hoàn thành ${def.code} (Ngày ${def.dayNumber} • Việc #${def.stepOrder}) với ${voucher.voucherNo}.`,
        'success'
      );
    } else {
      notify(
        `⚠️ Đã lưu ${voucher.voucherNo} nhưng ${def.code} mới đạt ${score}/100đ — mở Hộp việc hôm nay để xem góp ý & sửa lại!`,
        'info'
      );
    }
  };

  const resetUrgentTasks = async () => {
    await db.urgentTaskStates.clear();
    setUrgentTaskStates([]);
    setActivePopupTaskId(null);
    setSimDay(1);
    setSimElapsedSec(0);
    await persistClockState(1, 0, true, simDayDurationMin, urgentPace);
    await spawnRandomTasksForDay(1, 5, true, 0);
    notify('Đã làm mới về Ngày 1 và nạp 5 nghiệp vụ ngẫu nhiên đầu ngày!', 'info');
  };

  const setUrgentSimConfig = async (
    enabled: boolean,
    dayDurationMin?: number,
    pace?: UrgentPace
  ) => {
    const nextDur = dayDurationMin ?? simDayDurationMin;
    const nextPace = pace ?? urgentPace;
    setSimRunning(enabled);
    setSimDayDurationMin(nextDur);
    setUrgentPace(nextPace);
    await persistClockState(simDay, simElapsedSec, enabled, nextDur, nextPace);
    notify(
      enabled
        ? `Đồng hồ ngày làm việc đang chạy (${nextDur} phút/ngày — phát sinh ngẫu nhiên).`
        : 'Đã tạm dừng đồng hồ & tự động phát sinh (vẫn có thể bấm Phát sinh thủ công).',
      'info'
    );
  };

  // Initial morning desk: ensure the current day always starts with 5 random tasks right away
  useEffect(() => {
    if (loading || !company) return;
    const hasCurrentDayTasks = urgentTaskStates.some((u) => u.task?.dayNumber === simDay);
    if (!hasCurrentDayTasks && !bootstrapInFlightRef.current) {
      bootstrapInFlightRef.current = true;
      void spawnRandomTasksForDay(simDay, 5, true, simElapsedRef.current).finally(() => {
        bootstrapInFlightRef.current = false;
      });
    }
  }, [loading, company, simDay, urgentTaskStates, spawnRandomTasksForDay]);

  // 1-second Virtual Workday Clock (default 30 real minutes = 1 accounting day, unlimited days)
  useEffect(() => {
    if (loading || !company || !simRunning) return;
    const totalDaySec = Math.max(60, simDayDurationMin * 60);

    const interval = window.setInterval(() => {
      setSimElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= totalDaySec) {
          const nextDay = simDay + 1;
          setSimDay(nextDay);
          void persistClockState(nextDay, 0);
          void spawnRandomTasksForDay(nextDay, 5, true, 0);
          notify(
            `☀️ Hết ${simDayDurationMin} phút — Sang ${getSimDayTitle(nextDay)} với 5 việc đầu ngày mới!`,
            'info'
          );
          return 0;
        }
        if (next % 15 === 0) {
          void persistClockState(simDay, next);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [loading, company, simRunning, simDay, simDayDurationMin, persistClockState, spawnRandomTasksForDay, notify]);

  // Unpredictable Random Task Spawner (no fixed time slots, scales by urgentPace)
  useEffect(() => {
    if (loading || !company || !simRunning) return;
    let cancelled = false;
    let timerId: number | undefined;

    const scheduleNext = () => {
      const delayMs = getRandomNextDelaySec(urgentPace) * 1000;
      timerId = window.setTimeout(async () => {
        if (cancelled) return;
        const pendingNow = (await db.urgentTaskStates.toArray()).filter(
          (u) => u.task && u.status === 'PENDING'
        ).length;
        // Cap auto-spawn only if 45+ unread tasks piled up (manual button still always works)
        if (pendingNow < 45) {
          await spawnRandomTasksForDay(simDay, 1, true);
        }
        if (!cancelled) scheduleNext();
      }, delayMs);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [loading, company, simRunning, simDay, urgentPace, spawnRandomTasksForDay]);

  const resetToSample = async () => {
    try {
      await seedSampleDatabase();
      await reloadAll();
      notify('Đã khôi phục toàn bộ dữ liệu công ty mẫu Minh Anh (TT99/2025/TT-BTC).');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi khi khôi phục dữ liệu mẫu.', 'error');
    }
  };

  const resetToBlank = async (companyName?: string) => {
    try {
      await createBlankDatabase(companyName);
      await reloadAll();
      notify('Đã tạo bộ dữ liệu kế toán trắng mới theo Thông tư 99/2025/TT-BTC.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi khi tạo dữ liệu trắng.', 'error');
    }
  };

  const exportJSON = async () => exportFullBackup();

  const importJSON = async (payload: unknown) => {
    await importFullBackup(payload);
    await reloadAll();
    notify('Đã khôi phục dữ liệu thành công từ file sao lưu JSON.');
  };

  return (
    <AccountingContext.Provider
      value={{
        loading,
        initError,
        company,
        accounts,
        partners,
        bankAccounts,
        inventoryItems,
        vouchers,
        fixedAssets,
        payrollSheets,
        exerciseAttempts,
        urgentTaskStates,
        activePopupTaskId,
        simDay,
        simElapsedSec,
        simDayDurationMin,
        simRunning,
        urgentPace,
        toasts,
        notify,
        dismissToast,
        reloadAll,
        spawnRandomTasks,
        advanceToNextDay,
        dismissUrgentPopup,
        dismissUrgentTask,
        completeUrgentTaskWithVoucher,
        resetUrgentTasks,
        setUrgentSimConfig,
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
        updatePayrollSheetRows,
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
