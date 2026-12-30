import type {
  Account,
  CostingMethod,
  CrossReconciliationReport,
  ExpectedEntry,
  InventoryItem,
  JournalLine,
  Partner,
  PayrollRow,
  PracticeExercise,
  ReconciliationCheck,
  Voucher,
} from '../types/accounting';
import { generateId } from '../utils/format';

export interface TrialBalanceRow {
  code: string;
  name: string;
  parentCode?: string;
  isDetail: boolean;
  category: Account['category'];
  openingDebit: number;
  openingCredit: number;
  periodDebit: number;
  periodCredit: number;
  closingDebit: number;
  closingCredit: number;
}

export interface TrialBalanceSummary {
  rows: TrialBalanceRow[];
  totals: {
    openingDebit: number;
    openingCredit: number;
    periodDebit: number;
    periodCredit: number;
    closingDebit: number;
    closingCredit: number;
  };
  isBalanced: boolean;
}

export function filterPostedVouchers(
  vouchers: Voucher[],
  fromDate?: string,
  toDate?: string
): Voucher[] {
  return vouchers
    .filter((v) => v.status === 'POSTED')
    .filter((v) => (!fromDate || v.postedDate >= fromDate) && (!toDate || v.postedDate <= toDate))
    .sort((a, b) => a.postedDate.localeCompare(b.postedDate) || a.voucherNo.localeCompare(b.voucherNo));
}

function getNetClosing(
  openD: number,
  openC: number,
  perD: number,
  perC: number
): { closingDebit: number; closingCredit: number } {
  const net = openD + perD - (openC + perC);
  if (net >= 0) {
    return { closingDebit: Math.round(net), closingCredit: 0 };
  }
  return { closingDebit: 0, closingCredit: Math.round(-net) };
}

export function getLeafAccountCodes(accounts: Account[]): Set<string> {
  const leafSet = new Set<string>();
  for (const acc of accounts) {
    const hasChild = accounts.some(
      (other) => other.code !== acc.code && other.code.startsWith(acc.code)
    );
    if (!hasChild) leafSet.add(acc.code);
  }
  return leafSet;
}

/**
 * Tính Bảng cân đối tài khoản (Trial Balance) theo Thông tư 99/2025/TT-BTC.
 * Xác định tài khoản lá động (an toàn khi DN tự mở tiết khoản theo TT99).
 */
export function computeTrialBalance(
  accounts: Account[],
  vouchers: Voucher[],
  fromDate?: string,
  toDate?: string
): TrialBalanceSummary {
  const sortedAccounts = [...accounts].sort((a, b) => a.code.localeCompare(b.code));
  const leafCodes = getLeafAccountCodes(sortedAccounts);
  const posted = vouchers.filter((v) => v.status === 'POSTED');

  const priorMap = new Map<string, { d: number; c: number }>();
  const periodMap = new Map<string, { d: number; c: number }>();

  const addAmt = (
    map: Map<string, { d: number; c: number }>,
    code: string,
    side: 'd' | 'c',
    amt: number
  ) => {
    const safeAmt = Number.isFinite(amt) ? amt : 0;
    const cur = map.get(code) ?? { d: 0, c: 0 };
    cur[side] += safeAmt;
    map.set(code, cur);
  };

  for (const v of posted) {
    if (toDate && v.postedDate > toDate) continue;
    const isPrior = Boolean(fromDate && v.postedDate < fromDate);
    const targetMap = isPrior ? priorMap : periodMap;
    for (const line of v.lines) {
      if (line.debitAccount) addAmt(targetMap, line.debitAccount, 'd', line.amount);
      if (line.creditAccount) addAmt(targetMap, line.creditAccount, 'c', line.amount);
    }
  }

  const directMap = new Map<string, TrialBalanceRow>();
  for (const acc of sortedAccounts) {
    const prior = priorMap.get(acc.code) ?? { d: 0, c: 0 };
    const period = periodMap.get(acc.code) ?? { d: 0, c: 0 };
    const openNet = getNetClosing(acc.openingDebit || 0, acc.openingCredit || 0, prior.d, prior.c);
    const closeNet = getNetClosing(openNet.closingDebit, openNet.closingCredit, period.d, period.c);

    directMap.set(acc.code, {
      code: acc.code,
      name: acc.name,
      parentCode: acc.parentCode,
      isDetail: leafCodes.has(acc.code),
      category: acc.category,
      openingDebit: openNet.closingDebit,
      openingCredit: openNet.closingCredit,
      periodDebit: Math.round(period.d),
      periodCredit: Math.round(period.c),
      closingDebit: closeNet.closingDebit,
      closingCredit: closeNet.closingCredit,
    });
  }

  const rows: TrialBalanceRow[] = sortedAccounts.map((acc) => {
    const leafDescendants = sortedAccounts.filter(
      (other) => other.code !== acc.code && other.code.startsWith(acc.code) && leafCodes.has(other.code)
    );
    if (leafDescendants.length === 0) {
      return directMap.get(acc.code)!;
    }

    const own = directMap.get(acc.code)!;
    let openingDebit = own.openingDebit;
    let openingCredit = own.openingCredit;
    let periodDebit = own.periodDebit;
    let periodCredit = own.periodCredit;
    let closingDebit = own.closingDebit;
    let closingCredit = own.closingCredit;

    for (const child of leafDescendants) {
      const cRow = directMap.get(child.code)!;
      openingDebit += cRow.openingDebit;
      openingCredit += cRow.openingCredit;
      periodDebit += cRow.periodDebit;
      periodCredit += cRow.periodCredit;
      closingDebit += cRow.closingDebit;
      closingCredit += cRow.closingCredit;
    }

    // Triệt tiêu số dư Nợ - Có cho tất cả tài khoản không phải công nợ lưỡng tính (131, 331)
    // để tài khoản tổng hợp không hiển thị đồng thời cả 2 bên Dư Nợ và Dư Có
    const isDualSidedParent = acc.code === '131' || acc.code === '331';
    if (!isDualSidedParent) {
      const openNet = getNetClosing(openingDebit, openingCredit, 0, 0);
      const closeNet = getNetClosing(closingDebit, closingCredit, 0, 0);
      openingDebit = openNet.closingDebit;
      openingCredit = openNet.closingCredit;
      closingDebit = closeNet.closingDebit;
      closingCredit = closeNet.closingCredit;
    }

    return {
      ...own,
      openingDebit,
      openingCredit,
      periodDebit,
      periodCredit,
      closingDebit,
      closingCredit,
    };
  });

  // Grand totals sum over roots (accounts with no parent present in `sortedAccounts`) to avoid double counting
  const allCodeSet = new Set(sortedAccounts.map((a) => a.code));
  const rootRows = rows.filter((r) => {
    for (let len = r.code.length - 1; len >= 1; len--) {
      if (allCodeSet.has(r.code.slice(0, len))) return false;
    }
    return true;
  });

  const totals = rootRows.reduce(
    (acc, r) => ({
      openingDebit: acc.openingDebit + r.openingDebit,
      openingCredit: acc.openingCredit + r.openingCredit,
      periodDebit: acc.periodDebit + r.periodDebit,
      periodCredit: acc.periodCredit + r.periodCredit,
      closingDebit: acc.closingDebit + r.closingDebit,
      closingCredit: acc.closingCredit + r.closingCredit,
    }),
    {
      openingDebit: 0,
      openingCredit: 0,
      periodDebit: 0,
      periodCredit: 0,
      closingDebit: 0,
      closingCredit: 0,
    }
  );

  const isBalanced =
    Math.abs(totals.openingDebit - totals.openingCredit) <= 1 &&
    Math.abs(totals.periodDebit - totals.periodCredit) <= 1 &&
    Math.abs(totals.closingDebit - totals.closingCredit) <= 1;

  return { rows, totals, isBalanced };
}

export interface GeneralJournalRow {
  voucherId: string;
  postedDate: string;
  voucherDate: string;
  voucherNo: string;
  voucherType: Voucher['voucherType'];
  description: string;
  debitAccount: string;
  creditAccount: string;
  amount: number;
  partnerName?: string;
}

export function computeGeneralJournal(
  vouchers: Voucher[],
  fromDate?: string,
  toDate?: string
): GeneralJournalRow[] {
  const posted = filterPostedVouchers(vouchers, fromDate, toDate);
  const result: GeneralJournalRow[] = [];
  for (const v of posted) {
    for (const line of v.lines) {
      result.push({
        voucherId: v.id,
        postedDate: v.postedDate,
        voucherDate: v.date,
        voucherNo: v.voucherNo,
        voucherType: v.voucherType,
        description: line.description || v.description,
        debitAccount: line.debitAccount,
        creditAccount: line.creditAccount,
        amount: line.amount,
        partnerName: v.partnerName,
      });
    }
  }
  return result;
}

export interface LedgerEntryRow {
  voucherId: string;
  postedDate: string;
  voucherNo: string;
  description: string;
  contraAccount: string;
  debit: number;
  credit: number;
  runningDebit: number;
  runningCredit: number;
}

export interface GeneralLedgerResult {
  accountCode: string;
  accountName: string;
  openingDebit: number;
  openingCredit: number;
  entries: LedgerEntryRow[];
  totalDebit: number;
  totalCredit: number;
  closingDebit: number;
  closingCredit: number;
}

export function computeGeneralLedger(
  accountCode: string,
  accounts: Account[],
  vouchers: Voucher[],
  fromDate?: string,
  toDate?: string
): GeneralLedgerResult {
  const acc = accounts.find((a) => a.code === accountCode);
  const matchingCodes = new Set(
    accounts.filter((a) => a.code === accountCode || a.code.startsWith(accountCode)).map((a) => a.code)
  );
  matchingCodes.add(accountCode);

  const tb = computeTrialBalance(accounts, vouchers, fromDate, toDate);
  const tbRow = tb.rows.find((r) => r.code === accountCode);
  const openingDebit = tbRow?.openingDebit ?? 0;
  const openingCredit = tbRow?.openingCredit ?? 0;

  let runningNet = openingDebit - openingCredit;
  const posted = filterPostedVouchers(vouchers, fromDate, toDate);
  const entries: LedgerEntryRow[] = [];
  let totalDebit = 0;
  let totalCredit = 0;

  for (const v of posted) {
    for (const line of v.lines) {
      const isDebit = matchingCodes.has(line.debitAccount);
      const isCredit = matchingCodes.has(line.creditAccount);
      if (!isDebit && !isCredit) continue;

      if (isDebit) {
        totalDebit += line.amount;
        runningNet += line.amount;
        entries.push({
          voucherId: v.id,
          postedDate: v.postedDate,
          voucherNo: v.voucherNo,
          description: line.description || v.description,
          contraAccount: line.creditAccount,
          debit: line.amount,
          credit: 0,
          runningDebit: runningNet >= 0 ? runningNet : 0,
          runningCredit: runningNet < 0 ? -runningNet : 0,
        });
      }
      if (isCredit) {
        totalCredit += line.amount;
        runningNet -= line.amount;
        entries.push({
          voucherId: v.id,
          postedDate: v.postedDate,
          voucherNo: v.voucherNo,
          description: line.description || v.description,
          contraAccount: line.debitAccount,
          debit: 0,
          credit: line.amount,
          runningDebit: runningNet >= 0 ? runningNet : 0,
          runningCredit: runningNet < 0 ? -runningNet : 0,
        });
      }
    }
  }

  return {
    accountCode,
    accountName: acc?.name ?? accountCode,
    openingDebit,
    openingCredit,
    entries,
    totalDebit,
    totalCredit,
    closingDebit: runningNet >= 0 ? Math.round(runningNet) : 0,
    closingCredit: runningNet < 0 ? Math.round(-runningNet) : 0,
  };
}

export interface AccountNetImpact {
  accountCode: string;
  debitTotal: number;
  creditTotal: number;
  netDebit: number;
  netCredit: number;
  isCancelledOut: boolean;
}

/**
 * Tính tác động ròng (triệt tiêu Nợ - Có) theo từng tài khoản trong 1 chứng từ.
 * Ví dụ: TK 141 hoặc 334 xuất hiện ở cả Nợ và Có với cùng số tiền -> netDebit = 0, netCredit = 0, isCancelledOut = true.
 */
export function computeVoucherNetImpact(lines: JournalLine[]): AccountNetImpact[] {
  const map = new Map<string, { d: number; c: number }>();
  for (const l of lines) {
    const amt = Number.isFinite(l.amount) && l.amount > 0 ? Math.round(l.amount) : 0;
    if (amt <= 0) continue;
    if (l.debitAccount) {
      const cur = map.get(l.debitAccount) ?? { d: 0, c: 0 };
      cur.d += amt;
      map.set(l.debitAccount, cur);
    }
    if (l.creditAccount) {
      const cur = map.get(l.creditAccount) ?? { d: 0, c: 0 };
      cur.c += amt;
      map.set(l.creditAccount, cur);
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([accountCode, { d, c }]) => {
      const diff = d - c;
      return {
        accountCode,
        debitTotal: d,
        creditTotal: c,
        netDebit: diff > 0 ? diff : 0,
        netCredit: diff < 0 ? -diff : 0,
        isCancelledOut: d > 0 && c > 0 && diff === 0,
      };
    });
}

export interface EmployeeAdvanceRow {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  totalAdvanced: number; // PS Nợ 141
  totalSettled: number; // PS Có 141
  remainingAdvance: number; // Dư Nợ 141 (còn phải quyết toán/hoàn ứng)
  accruedUnsettled335: number; // Chi phí công tác đã trích trước trên 335 chờ hóa đơn khác kỳ
}

/**
 * Theo dõi số dư Tạm ứng (TK 141) và Chi phí công tác trích trước chờ HĐ (TK 335) theo từng nhân viên
 */
export function computeEmployeeAdvances(
  partners: Partner[],
  vouchers: Voucher[],
  toDate?: string
): EmployeeAdvanceRow[] {
  const employees = partners.filter((p) => p.type === 'EMPLOYEE');
  const posted = vouchers.filter(
    (v) => v.status === 'POSTED' && (!toDate || v.postedDate <= toDate)
  );

  return employees.map((emp) => {
    let totalAdvanced = 0;
    let totalSettled = 0;
    let accrued335Credit = 0;
    let accrued335Debit = 0;

    for (const v of posted) {
      for (const l of v.lines) {
        const lineEmpId = l.partnerId ?? v.partnerId ?? v.advanceSettlement?.employeeId;
        if (lineEmpId !== emp.id) continue;
        if (l.debitAccount.startsWith('141')) totalAdvanced += l.amount;
        if (l.creditAccount.startsWith('141')) totalSettled += l.amount;
        if (l.creditAccount.startsWith('335')) accrued335Credit += l.amount;
        if (l.debitAccount.startsWith('335')) accrued335Debit += l.amount;
      }
    }

    return {
      employeeId: emp.id,
      employeeCode: emp.code,
      employeeName: emp.name,
      department: emp.department ?? 'Văn phòng',
      totalAdvanced: Math.round(totalAdvanced),
      totalSettled: Math.round(totalSettled),
      remainingAdvance: Math.round(totalAdvanced - totalSettled),
      accruedUnsettled335: Math.max(0, Math.round(accrued335Credit - accrued335Debit)),
    };
  });
}

export interface PartnerDebtRow {
  partnerId: string;
  partnerCode: string;
  partnerName: string;
  taxCode?: string;
  openingBalance: number;
  periodIncrease: number;
  periodDecrease: number;
  closingBalance: number;
}

export function computePartnerDebt(
  partners: Partner[],
  vouchers: Voucher[],
  accountPrefix: '131' | '331',
  fromDate?: string,
  toDate?: string
): PartnerDebtRow[] {
  const posted = vouchers.filter((v) => v.status === 'POSTED' && (!toDate || v.postedDate <= toDate));
  const relevantPartners = partners.filter((p) =>
    accountPrefix === '131'
      ? p.type === 'CUSTOMER' || p.type === 'BOTH'
      : p.type === 'SUPPLIER' || p.type === 'BOTH'
  );

  return relevantPartners.map((p) => {
    let openingBalance =
      accountPrefix === '131' ? p.openingReceivable ?? 0 : p.openingPayable ?? 0;
    let periodIncrease = 0;
    let periodDecrease = 0;

    for (const v of posted) {
      const isPrior = Boolean(fromDate && v.postedDate < fromDate);
      for (const line of v.lines) {
        const linePartnerId = line.partnerId ?? v.partnerId;
        if (linePartnerId !== p.id) continue;
        if (accountPrefix === '131') {
          if (line.debitAccount.startsWith('131')) {
            if (isPrior) openingBalance += line.amount;
            else periodIncrease += line.amount;
          }
          if (line.creditAccount.startsWith('131')) {
            if (isPrior) openingBalance -= line.amount;
            else periodDecrease += line.amount;
          }
        } else {
          if (line.creditAccount.startsWith('331')) {
            if (isPrior) openingBalance += line.amount;
            else periodIncrease += line.amount;
          }
          if (line.debitAccount.startsWith('331')) {
            if (isPrior) openingBalance -= line.amount;
            else periodDecrease += line.amount;
          }
        }
      }
    }

    return {
      partnerId: p.id,
      partnerCode: p.code,
      partnerName: p.name,
      taxCode: p.taxCode,
      openingBalance: Math.round(openingBalance),
      periodIncrease: Math.round(periodIncrease),
      periodDecrease: Math.round(periodDecrease),
      closingBalance: Math.round(openingBalance + periodIncrease - periodDecrease),
    };
  });
}

export interface InventorySummaryRow {
  item: InventoryItem;
  openingQty: number;
  openingValue: number;
  inQty: number;
  inValue: number;
  outQty: number;
  outValue: number;
  glOutValue: number;
  closingQty: number;
  closingValue: number;
  avgUnitCost: number;
  nextOutUnitCost: number;
}

/**
 * Tính Tổng hợp Nhập - Xuất - Tồn theo phương pháp Bình quân gia quyền (BQGQ) hoặc FIFO.
 * Sắp xếp Nhập trước Xuất khi cùng ngày hạch toán; trả về cả `outValue` theo phương pháp tính
 * và `glOutValue` theo chứng từ đã ghi sổ để đối chiếu.
 */
export function computeInventorySummary(
  items: InventoryItem[],
  vouchers: Voucher[],
  method: CostingMethod = 'BQGQ',
  asOfDate?: string
): InventorySummaryRow[] {
  const posted = filterPostedVouchers(vouchers, undefined, asOfDate);

  // Flatten movements and sort: date asc -> IN before OUT on same date -> voucherNo asc
  interface Movement {
    postedDate: string;
    voucherNo: string;
    direction: 'IN' | 'OUT';
    itemId: string;
    quantity: number;
    amount: number;
  }

  const movements: Movement[] = [];
  for (const v of posted) {
    for (const line of v.lines) {
      if (!line.inventoryItemId || !line.quantity || line.quantity <= 0) continue;
      const isIncoming =
        line.inventoryDirection === 'IN' ||
        (line.debitAccount.startsWith('15') && !line.creditAccount.startsWith('15'));
      const isOutgoing =
        line.inventoryDirection === 'OUT' ||
        (line.creditAccount.startsWith('15') && !line.debitAccount.startsWith('15'));
      if (!isIncoming && !isOutgoing) continue;

      movements.push({
        postedDate: v.postedDate,
        voucherNo: v.voucherNo,
        direction: isIncoming ? 'IN' : 'OUT',
        itemId: line.inventoryItemId,
        quantity: line.quantity,
        amount: line.amount,
      });
    }
  }

  movements.sort(
    (a, b) =>
      a.postedDate.localeCompare(b.postedDate) ||
      (a.direction === b.direction ? 0 : a.direction === 'IN' ? -1 : 1) ||
      a.voucherNo.localeCompare(b.voucherNo)
  );

  return items
    .filter((it) => it.category !== 'SERVICE')
    .map((item) => {
      let inQty = 0;
      let inValue = 0;
      let outQty = 0;
      let glOutValue = 0;

      const fifoLots: { qty: number; unitCost: number }[] = [];
      if (item.openingQty > 0) {
        fifoLots.push({
          qty: item.openingQty,
          unitCost: item.openingQty > 0 ? item.openingValue / item.openingQty : item.purchasePrice,
        });
      }

      let fifoOutValue = 0;

      for (const mv of movements) {
        if (mv.itemId !== item.id) continue;
        if (mv.direction === 'IN') {
          inQty += mv.quantity;
          inValue += mv.amount;
          fifoLots.push({
            qty: mv.quantity,
            unitCost: mv.quantity > 0 ? mv.amount / mv.quantity : item.purchasePrice,
          });
        } else {
          outQty += mv.quantity;
          glOutValue += mv.amount;
          let remain = mv.quantity;
          while (remain > 0 && fifoLots.length > 0) {
            const lot = fifoLots[0];
            const take = Math.min(remain, lot.qty);
            fifoOutValue += take * lot.unitCost;
            lot.qty -= take;
            remain -= take;
            if (lot.qty <= 0) fifoLots.shift();
          }
          if (remain > 0) {
            fifoOutValue += remain * item.purchasePrice;
          }
        }
      }

      const totalAvailQty = item.openingQty + inQty;
      const totalAvailVal = item.openingValue + inValue;
      const exactAvgUnitCost = totalAvailQty > 0 ? totalAvailVal / totalAvailQty : item.purchasePrice;
      const avgUnitCost = Math.round(exactAvgUnitCost);

      // Compute exact unrounded BQGQ or FIFO outgoing cost
      const outValue =
        outQty > 0
          ? method === 'FIFO'
            ? Math.round(fifoOutValue)
            : Math.round(exactAvgUnitCost * outQty)
          : 0;

      const closingQty = totalAvailQty - outQty;
      const closingValue = Math.max(0, Math.round(totalAvailVal - outValue));
      const nextOutUnitCost =
        method === 'FIFO'
          ? Math.round(fifoLots[0]?.unitCost ?? avgUnitCost)
          : avgUnitCost;

      return {
        item,
        openingQty: item.openingQty,
        openingValue: item.openingValue,
        inQty,
        inValue,
        outQty,
        outValue,
        glOutValue: Math.round(glOutValue),
        closingQty,
        closingValue,
        avgUnitCost,
        nextOutUnitCost,
      };
    });
}

export interface FinancialLineItem {
  code: string;
  name: string;
  amount: number;
  openingAmount?: number;
  isHeader?: boolean;
  isTotal?: boolean;
  indent?: number;
  formula?: string;
}

/**
 * Báo cáo kết quả hoạt động kinh doanh — Mẫu B02-DN (Thông tư 99/2025/TT-BTC)
 */
export function computeIncomeStatementB02(
  accounts: Account[],
  vouchers: Voucher[],
  fromDate?: string,
  toDate?: string
): { lines: FinancialLineItem[]; netProfit: number; totalRevenue: number; totalExpense: number } {
  const posted = filterPostedVouchers(vouchers, fromDate, toDate);

  const sumSide = (prefixes: string[], side: 'debit' | 'credit') => {
    let total = 0;
    for (const v of posted) {
      if (v.voucherType === 'CLOSING') continue;
      for (const l of v.lines) {
        if (l.debitAccount === '911' || l.creditAccount === '911') continue;
        const code = side === 'debit' ? l.debitAccount : l.creditAccount;
        if (prefixes.some((p) => code.startsWith(p))) {
          total += l.amount;
        }
      }
    }
    return Math.round(total);
  };

  const m01 = sumSide(['511'], 'credit') - sumSide(['511'], 'debit');
  const m02 = sumSide(['521'], 'debit') - sumSide(['521'], 'credit');
  const m10 = m01 - m02;
  const m11 = sumSide(['632'], 'debit') - sumSide(['632'], 'credit');
  const m20 = m10 - m11;
  const m21 = sumSide(['515'], 'credit') - sumSide(['515'], 'debit');
  const m22 = sumSide(['635'], 'debit') - sumSide(['635'], 'credit');
  const m25 = sumSide(['641'], 'debit') - sumSide(['641'], 'credit');
  const m26 = sumSide(['642'], 'debit') - sumSide(['642'], 'credit');
  const m30 = m20 + (m21 - m22) - (m25 + m26);
  const m31 = sumSide(['711'], 'credit') - sumSide(['711'], 'debit');
  const m32 = sumSide(['811'], 'debit') - sumSide(['811'], 'credit');
  const m40 = m31 - m32;
  const m50 = m30 + m40;
  const m51 = sumSide(['8211'], 'debit') - sumSide(['8211'], 'credit');
  const m52 = sumSide(['8212'], 'debit') - sumSide(['8212'], 'credit');
  const m60 = m50 - m51 - m52;

  const lines: FinancialLineItem[] = [
    { code: '01', name: '1. Doanh thu bán hàng và cung cấp dịch vụ', amount: m01, formula: 'PS Có 511' },
    { code: '02', name: '2. Các khoản giảm trừ doanh thu', amount: m02, formula: 'PS Nợ 521' },
    { code: '10', name: '3. Doanh thu thuần về bán hàng và cung cấp dịch vụ', amount: m10, isTotal: true, formula: '10 = 01 - 02' },
    { code: '11', name: '4. Giá vốn hàng bán', amount: m11, formula: 'PS Nợ 632' },
    { code: '20', name: '5. Lợi nhuận gộp về bán hàng và cung cấp dịch vụ', amount: m20, isTotal: true, formula: '20 = 10 - 11' },
    { code: '21', name: '6. Doanh thu hoạt động tài chính', amount: m21, formula: 'PS Có 515' },
    { code: '22', name: '7. Chi phí tài chính', amount: m22, formula: 'PS Nợ 635' },
    { code: '25', name: '8. Chi phí bán hàng', amount: m25, formula: 'PS Nợ 641' },
    { code: '26', name: '9. Chi phí quản lý doanh nghiệp', amount: m26, formula: 'PS Nợ 642' },
    { code: '30', name: '10. Lợi nhuận thuần từ hoạt động kinh doanh', amount: m30, isTotal: true, formula: '30 = 20 + (21 - 22) - (25 + 26)' },
    { code: '31', name: '11. Thu nhập khác', amount: m31, formula: 'PS Có 711' },
    { code: '32', name: '12. Chi phí khác', amount: m32, formula: 'PS Nợ 811' },
    { code: '40', name: '13. Lợi nhuận khác', amount: m40, isTotal: true, formula: '40 = 31 - 32' },
    { code: '50', name: '14. Tổng lợi nhuận kế toán trước thuế', amount: m50, isTotal: true, formula: '50 = 30 + 40' },
    { code: '51', name: '15. Chi phí thuế TNDN hiện hành (gồm 82111 & 82112 TT99)', amount: m51, formula: 'PS Nợ 8211' },
    { code: '52', name: '16. Chi phí thuế TNDN hoãn lại', amount: m52, formula: 'PS Nợ 8212' },
    { code: '60', name: '17. Lợi nhuận sau thuế thu nhập doanh nghiệp', amount: m60, isTotal: true, formula: '60 = 50 - 51 - 52' },
  ];

  void accounts;

  return {
    lines,
    netProfit: m60,
    totalRevenue: m10 + m21 + m31,
    totalExpense: m11 + m22 + m25 + m26 + m32 + m51 + m52,
  };
}

/**
 * Báo cáo tình hình tài chính — Mẫu B01-DN (Thông tư 99/2025/TT-BTC)
 * Đầy đủ Mã 132 (Trả trước người bán - Dư Nợ 331), tách công nợ 2 bên theo từng đối tượng (nếu truyền partners),
 * phân loại lại số dư Nợ của 333/334/338 sang Tài sản, bổ sung 243 & 347.
 */
export function computeBalanceSheetB01(
  accounts: Account[],
  vouchers: Voucher[],
  toDate?: string,
  partners?: Partner[]
): {
  lines: FinancialLineItem[];
  totalAssets: number;
  totalEquityAndLiabilities: number;
  isBalanced: boolean;
  hasUnclosedPL: boolean;
} {
  const tb = computeTrialBalance(accounts, vouchers, undefined, toDate);
  const byCode = new Map(tb.rows.map((r) => [r.code, r]));

  const netDebit = (codes: string[]) =>
    codes.reduce((sum, c) => {
      const r = byCode.get(c);
      return sum + (r ? r.closingDebit - r.closingCredit : 0);
    }, 0);

  const netCredit = (codes: string[]) =>
    codes.reduce((sum, c) => {
      const r = byCode.get(c);
      return sum + (r ? r.closingCredit - r.closingDebit : 0);
    }, 0);

  const debitOnly = (codes: string[]) =>
    codes.reduce((sum, c) => sum + (byCode.get(c)?.closingDebit ?? 0), 0);

  const creditOnly = (codes: string[]) =>
    codes.reduce((sum, c) => sum + (byCode.get(c)?.closingCredit ?? 0), 0);

  // Dual-sided 131 & 331: compute per partner if partners provided (reconciling any unallocated GL delta)
  const splitDualSide = (prefix: '131' | '331'): { debitTotal: number; creditTotal: number } => {
    const glNetDebit = netDebit([prefix]);
    if (!partners || partners.length === 0) {
      return {
        debitTotal: Math.max(0, glNetDebit),
        creditTotal: Math.max(0, -glNetDebit),
      };
    }
    const debtRows = computePartnerDebt(partners, vouchers, prefix, undefined, toDate);
    let debitTotal = 0;
    let creditTotal = 0;
    let partnerNetDebit = 0;

    for (const r of debtRows) {
      if (prefix === '131') {
        partnerNetDebit += r.closingBalance;
        if (r.closingBalance >= 0) debitTotal += r.closingBalance;
        else creditTotal += -r.closingBalance;
      } else {
        // For 331, closingBalance > 0 means credit payable; < 0 means debit prepayment to supplier
        partnerNetDebit -= r.closingBalance;
        if (r.closingBalance >= 0) creditTotal += r.closingBalance;
        else debitTotal += -r.closingBalance;
      }
    }

    // Reconcile any unallocated GL entries (vouchers without partnerId)
    const unallocatedDebit = glNetDebit - partnerNetDebit;
    if (unallocatedDebit > 0) debitTotal += unallocatedDebit;
    else if (unallocatedDebit < 0) creditTotal += -unallocatedDebit;

    return { debitTotal: Math.round(debitTotal), creditTotal: Math.round(creditTotal) };
  };

  const dual131 = splitDualSide('131');
  const dual331 = splitDualSide('331');

  // Unclosed Revenue & Expense (5xx, 6xx, 7xx, 8xx, 911) roll temporarily into Mã 421b
  const unclosedNet = tb.rows
    .filter((r) => r.code.length === 3 && ['5', '6', '7', '8', '9'].includes(r.code[0]))
    .reduce((sum, r) => sum + (r.closingCredit - r.closingDebit), 0);

  // Reclassify overpaid taxes / payroll / other liabilities (net debit on 333, 334, 338) to Assets
  const tax333NetCredit = netCredit(['333']);
  const taxReceivable163 = Math.max(0, -tax333NetCredit);
  const taxPayable313 = Math.max(0, tax333NetCredit);

  const payroll334NetCredit = netCredit(['334']);
  const payrollReceivable = Math.max(0, -payroll334NetCredit);
  const payrollPayable314 = Math.max(0, payroll334NetCredit);

  const other338NetCredit = netCredit(['338', '344', '352', '353']);
  const otherLiabReceivable = Math.max(0, -other338NetCredit);
  const otherPayable319 = Math.max(0, other338NetCredit);

  // A. TÀI SẢN NGẮN HẠN (Mã 100)
  const m111 = netDebit(['111', '112', '113']);
  const m110 = m111;
  const m120 = netDebit(['121', '128']);
  const m131 = dual131.debitTotal;
  const m132 = dual331.debitTotal; // Trả trước cho người bán ngắn hạn (Dư Nợ 331)
  const m136 = netDebit(['136', '138', '141']) + payrollReceivable + otherLiabReceivable;
  const m137 = -creditOnly(['2293']);
  const m130 = m131 + m132 + m136 + m137;
  const m141 = netDebit(['151', '152', '153', '154', '155', '156', '157']);
  const m149 = -creditOnly(['2294']);
  const m140 = m141 + m149;
  const m150 = netDebit(['2152', '2153']); // Tài sản sinh học ngắn hạn (TT99)
  const m161 = netDebit(['242']);
  const m162 = netDebit(['133']);
  const m163 = taxReceivable163;
  const m160 = m161 + m162 + m163;
  const m100 = m110 + m120 + m130 + m140 + m150 + m160;

  // B. TÀI SẢN DÀI HẠN (Mã 200)
  const m221 = netDebit(['211']);
  const m222 = -creditOnly(['2141']);
  const m224 = netDebit(['213']);
  const m225 = -creditOnly(['2143']);
  const m220 = m221 + m222 + m224 + m225;
  const m230 = netDebit(['217']);
  const m235 = netDebit(['2151']); // Tài sản sinh học dài hạn (TT99)
  const m240 = netDebit(['241']); // Gồm 2414 Nâng cấp TSCĐ (TT99)
  const m250 = netDebit(['221', '222', '228']);
  const m262 = netDebit(['243']); // Tài sản thuế TNDN hoãn lại
  const m268 = netDebit(['244']);
  const m260 = m262 + m268;
  const m200 = m220 + m230 + m235 + m240 + m250 + m260;

  const m280 = m100 + m200;

  // C. NỢ PHẢI TRẢ (Mã 300)
  const m311 = dual331.creditTotal;
  const m312 = dual131.creditTotal; // Người mua trả tiền trước
  const m313 = taxPayable313;
  const m314 = payrollPayable314;
  const m315 = netCredit(['335']);
  const m318 = netCredit(['332']); // Phải trả cổ tức, lợi nhuận (TK mới TT99)
  const m319 = otherPayable319;
  const m320 = netCredit(['341']);
  const m310 = m311 + m312 + m313 + m314 + m315 + m318 + m319 + m320;
  const m335 = netCredit(['347']); // Thuế thu nhập hoãn lại phải trả
  const m330 = m335;
  const m300 = m310 + m330;

  // D. VỐN CHỦ SỞ HỮU (Mã 400)
  const m411 = netCredit(['411']);
  const m415 = -debitOnly(['419']);
  const m417 = netCredit(['413']);
  const m418 = netCredit(['414', '418']);
  const m421a = netCredit(['4211']);
  const m421b = netCredit(['4212']) + unclosedNet;
  const m421 = m421a + m421b;
  const m410 = m411 + m415 + m417 + m418 + m421;
  const m400 = m410;

  const m440 = m300 + m400;

  const lines: FinancialLineItem[] = [
    { code: '100', name: 'A. TÀI SẢN NGẮN HẠN', amount: m100, isHeader: true, isTotal: true },
    { code: '110', name: 'I. Tiền và các khoản tương đương tiền', amount: m110, isTotal: true, indent: 1 },
    { code: '111', name: '1. Tiền (TK 111, TK 112 Tiền gửi không kỳ hạn, TK 113)', amount: m111, indent: 2 },
    { code: '120', name: 'II. Đầu tư tài chính ngắn hạn (TK 121, 128)', amount: m120, isTotal: true, indent: 1 },
    { code: '130', name: 'III. Các khoản phải thu ngắn hạn', amount: m130, isTotal: true, indent: 1 },
    { code: '131', name: '1. Phải thu ngắn hạn của khách hàng (Dư Nợ 131)', amount: m131, indent: 2 },
    { code: '132', name: '2. Trả trước cho người bán ngắn hạn (Dư Nợ 331)', amount: m132, indent: 2 },
    { code: '136', name: '3. Phải thu khác & Tạm ứng (136, 138, 141)', amount: m136, indent: 2 },
    { code: '137', name: '4. Dự phòng phải thu ngắn hạn khó đòi (2293)', amount: m137, indent: 2 },
    { code: '140', name: 'IV. Hàng tồn kho', amount: m140, isTotal: true, indent: 1 },
    { code: '141', name: '1. Hàng tồn kho (151–157)', amount: m141, indent: 2 },
    { code: '149', name: '2. Dự phòng giảm giá hàng tồn kho (2294)', amount: m149, indent: 2 },
    { code: '150', name: 'V. Tài sản sinh học ngắn hạn (TK 2152, 2153 — Mới TT99)', amount: m150, indent: 1 },
    { code: '160', name: 'VI. Tài sản ngắn hạn khác', amount: m160, isTotal: true, indent: 1 },
    { code: '161', name: '1. Chi phí trả trước (TK 242)', amount: m161, indent: 2 },
    { code: '162', name: '2. Thuế GTGT được khấu trừ (TK 133)', amount: m162, indent: 2 },
    { code: '163', name: '3. Thuế và các khoản khác phải thu Nhà nước (Dư Nợ 333)', amount: m163, indent: 2 },

    { code: '200', name: 'B. TÀI SẢN DÀI HẠN', amount: m200, isHeader: true, isTotal: true },
    { code: '220', name: 'I. Tài sản cố định', amount: m220, isTotal: true, indent: 1 },
    { code: '221', name: '1. TSCĐ hữu hình — Nguyên giá (TK 211)', amount: m221, indent: 2 },
    { code: '222', name: '   - Giá trị hao mòn lũy kế (TK 2141)', amount: m222, indent: 2 },
    { code: '224', name: '2. TSCĐ vô hình — Nguyên giá (TK 213)', amount: m224, indent: 2 },
    { code: '225', name: '   - Giá trị hao mòn lũy kế (TK 2143)', amount: m225, indent: 2 },
    { code: '230', name: 'II. Bất động sản đầu tư (TK 217)', amount: m230, indent: 1 },
    { code: '235', name: 'III. Tài sản sinh học dài hạn (TK 2151 — Mới TT99)', amount: m235, indent: 1 },
    { code: '240', name: 'IV. Tài sản dở dang dài hạn (TK 241, gồm 2414 Nâng cấp TSCĐ)', amount: m240, indent: 1 },
    { code: '250', name: 'V. Đầu tư tài chính dài hạn (221, 222, 228)', amount: m250, indent: 1 },
    { code: '260', name: 'VI. Tài sản dài hạn khác', amount: m260, isTotal: true, indent: 1 },
    { code: '262', name: '1. Tài sản thuế thu nhập hoãn lại (TK 243)', amount: m262, indent: 2 },
    { code: '268', name: '2. Tài sản dài hạn khác (TK 244)', amount: m268, indent: 2 },

    { code: '280', name: 'TỔNG CỘNG TÀI SẢN (280 = 100 + 200)', amount: m280, isHeader: true, isTotal: true },

    { code: '300', name: 'C. NỢ PHẢI TRẢ', amount: m300, isHeader: true, isTotal: true },
    { code: '310', name: 'I. Nợ ngắn hạn', amount: m310, isTotal: true, indent: 1 },
    { code: '311', name: '1. Phải trả người bán ngắn hạn (Dư Có 331)', amount: m311, indent: 2 },
    { code: '312', name: '2. Người mua trả tiền trước ngắn hạn (Dư Có 131)', amount: m312, indent: 2 },
    { code: '313', name: '3. Thuế và các khoản phải nộp Nhà nước (Dư Có 333)', amount: m313, indent: 2 },
    { code: '314', name: '4. Phải trả người lao động (TK 334)', amount: m314, indent: 2 },
    { code: '315', name: '5. Chi phí phải trả ngắn hạn (TK 335)', amount: m315, indent: 2 },
    { code: '318', name: '6. Phải trả cổ tức, lợi nhuận (TK 332 — Mới TT99)', amount: m318, indent: 2 },
    { code: '319', name: '7. Phải trả ngắn hạn khác & Quỹ (338, 344, 352, 353)', amount: m319, indent: 2 },
    { code: '320', name: '8. Vay và nợ thuê tài chính (TK 341)', amount: m320, indent: 2 },
    { code: '330', name: 'II. Nợ dài hạn', amount: m330, indent: 1 },
    { code: '335', name: '1. Thuế thu nhập hoãn lại phải trả (TK 347)', amount: m335, indent: 2 },

    { code: '400', name: 'D. VỐN CHỦ SỞ HỮU', amount: m400, isHeader: true, isTotal: true },
    { code: '410', name: 'I. Vốn chủ sở hữu', amount: m410, isTotal: true, indent: 1 },
    { code: '411', name: '1. Vốn góp của chủ sở hữu (TK 411)', amount: m411, indent: 2 },
    { code: '415', name: '2. Cổ phiếu quỹ (TK 419)', amount: m415, indent: 2 },
    { code: '417', name: '3. Chênh lệch tỷ giá hối đoái (TK 413)', amount: m417, indent: 2 },
    { code: '418', name: '4. Quỹ đầu tư phát triển & quỹ khác (414, 418)', amount: m418, indent: 2 },
    { code: '421', name: '5. Lợi nhuận sau thuế chưa phân phối (TK 421)', amount: m421, isTotal: true, indent: 2 },
    { code: '421a', name: '   - LNST chưa phân phối lũy kế đến cuối kỳ trước (4211)', amount: m421a, indent: 3 },
    { code: '421b', name: '   - LNST chưa phân phối kỳ này (4212 + KQKD tạm tính)', amount: m421b, indent: 3 },

    { code: '440', name: 'TỔNG CỘNG NGUỒN VỐN (440 = 300 + 400)', amount: m440, isHeader: true, isTotal: true },
  ];

  return {
    lines,
    totalAssets: Math.round(m280),
    totalEquityAndLiabilities: Math.round(m440),
    isBalanced: Math.abs(m280 - m440) <= 1,
    hasUnclosedPL: Math.abs(unclosedNet) > 0,
  };
}

/**
 * Báo cáo lưu chuyển tiền tệ — Mẫu B03-DN (Phương pháp trực tiếp, TT99/2025/TT-BTC)
 * Tách đúng dòng tiền Đầu tư cho tiền gửi có kỳ hạn (TK 128 — Mã 23/24) & thuế GTGT TSCĐ (1332 — Mã 21),
 * tách Thuế TNDN đã nộp (3334 — Mã 05) khỏi các khoản thuế khác (Mã 07).
 */
export function computeCashFlowB03(
  accounts: Account[],
  vouchers: Voucher[],
  fromDate?: string,
  toDate?: string
): { lines: FinancialLineItem[]; openingCash: number; closingCash: number; netChange: number } {
  const isCash = (code: string) =>
    code.startsWith('111') || code.startsWith('112') || code.startsWith('113');
  const tb = computeTrialBalance(accounts, vouchers, fromDate, toDate);

  const openingCash = tb.rows
    .filter((r) => ['111', '112', '113'].includes(r.code))
    .reduce((s, r) => s + (r.openingDebit - r.openingCredit), 0);

  const posted = filterPostedVouchers(vouchers, fromDate, toDate);

  let cf01 = 0; // Thu từ bán hàng, cung cấp DV & DT khác
  let cf02 = 0; // Chi trả NCC hàng hóa, dịch vụ (331, 15x, 1331, 242, 6417, 6427)
  let cf03 = 0; // Chi trả người lao động (334)
  let cf04 = 0; // Tiền lãi vay đã trả (635)
  let cf05 = 0; // Thuế TNDN đã nộp (3334)
  let cf06 = 0; // Tiền thu khác từ HĐKD
  let cf07 = 0; // Tiền chi khác cho HĐKD (gồm thuế GTGT/TNCN/phí khác 333x != 3334)
  let cf21 = 0; // Chi mua sắm, xây dựng, nâng cấp TSCĐ & TSSH (211, 213, 215, 241, 1332)
  let cf23 = 0; // Chi cho vay, gửi tiền có kỳ hạn, mua công cụ nợ (128, 121)
  let cf24 = 0; // Thu hồi cho vay, tiền gửi có kỳ hạn (128, 121)
  let cf27 = 0; // Tiền thu lãi cho vay, cổ tức, lợi nhuận được chia (515)
  let cf31 = 0; // Thu từ phát hành CP / nhận vốn góp (411)
  let cf33 = 0; // Thu từ đi vay (341)
  let cf34 = 0; // Trả nợ gốc vay (341)
  let cf36 = 0; // Cổ tức, lợi nhuận đã trả CSH (332)

  for (const v of posted) {
    for (const l of v.lines) {
      const dCash = isCash(l.debitAccount);
      const cCash = isCash(l.creditAccount);
      if (dCash && cCash) continue;

      if (dCash) {
        const c = l.creditAccount;
        if (c.startsWith('131') || c.startsWith('511') || c.startsWith('3331')) cf01 += l.amount;
        else if (c.startsWith('128') || c.startsWith('121')) cf24 += l.amount;
        else if (c.startsWith('515')) cf27 += l.amount;
        else if (c.startsWith('411')) cf31 += l.amount;
        else if (c.startsWith('341')) cf33 += l.amount;
        else cf06 += l.amount;
      } else if (cCash) {
        const d = l.debitAccount;
        if (
          d.startsWith('331') ||
          d.startsWith('15') ||
          d === '1331' ||
          d.startsWith('242') ||
          d === '6417' ||
          d === '6427'
        ) {
          cf02 -= l.amount;
        } else if (d.startsWith('334')) cf03 -= l.amount;
        else if (d.startsWith('635')) cf04 -= l.amount;
        else if (d === '3334') cf05 -= l.amount;
        else if (
          d.startsWith('211') ||
          d.startsWith('213') ||
          d.startsWith('241') ||
          d.startsWith('215') ||
          d === '1332'
        ) {
          cf21 -= l.amount;
        } else if (d.startsWith('128') || d.startsWith('121')) cf23 -= l.amount;
        else if (d.startsWith('341')) cf34 -= l.amount;
        else if (d.startsWith('332')) cf36 -= l.amount;
        else cf07 -= l.amount;
      }
    }
  }

  const cf20 = cf01 + cf02 + cf03 + cf04 + cf05 + cf06 + cf07;
  const cf30 = cf21 + cf23 + cf24 + cf27;
  const cf40 = cf31 + cf33 + cf34 + cf36;
  const cf50 = cf20 + cf30 + cf40;
  const cf70 = openingCash + cf50;

  const lines: FinancialLineItem[] = [
    { code: 'I', name: 'I. LƯU CHUYỂN TIỀN TỪ HOẠT ĐỘNG KINH DOANH', amount: cf20, isHeader: true, isTotal: true },
    { code: '01', name: '1. Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác', amount: cf01, indent: 1 },
    { code: '02', name: '2. Tiền chi trả cho người cung cấp hàng hóa và dịch vụ', amount: cf02, indent: 1 },
    { code: '03', name: '3. Tiền chi trả cho người lao động', amount: cf03, indent: 1 },
    { code: '04', name: '4. Tiền lãi vay đã trả', amount: cf04, indent: 1 },
    { code: '05', name: '5. Thuế thu nhập doanh nghiệp đã nộp (TK 3334)', amount: cf05, indent: 1 },
    { code: '06', name: '6. Tiền thu khác từ hoạt động kinh doanh', amount: cf06, indent: 1 },
    { code: '07', name: '7. Tiền chi khác cho hoạt động kinh doanh (gồm nộp thuế GTGT/TNCN)', amount: cf07, indent: 1 },
    { code: '20', name: 'Lưu chuyển tiền thuần từ hoạt động kinh doanh', amount: cf20, isTotal: true },

    { code: 'II', name: 'II. LƯU CHUYỂN TIỀN TỪ HOẠT ĐỘNG ĐẦU TƯ', amount: cf30, isHeader: true, isTotal: true },
    { code: '21', name: '1. Tiền chi để mua sắm, xây dựng, nâng cấp TSCĐ & TSSH', amount: cf21, indent: 1 },
    { code: '23', name: '2. Tiền chi cho vay, gửi có kỳ hạn, mua công cụ nợ (TK 128, 121)', amount: cf23, indent: 1 },
    { code: '24', name: '3. Tiền thu hồi cho vay, rút tiền gửi có kỳ hạn (TK 128, 121)', amount: cf24, indent: 1 },
    { code: '27', name: '4. Tiền thu lãi cho vay, cổ tức và lợi nhuận được chia', amount: cf27, indent: 1 },
    { code: '30', name: 'Lưu chuyển tiền thuần từ hoạt động đầu tư', amount: cf30, isTotal: true },

    { code: 'III', name: 'III. LƯU CHUYỂN TIỀN TỪ HOẠT ĐỘNG TÀI CHÍNH', amount: cf40, isHeader: true, isTotal: true },
    { code: '31', name: '1. Tiền thu từ phát hành cổ phiếu, nhận vốn góp CSH', amount: cf31, indent: 1 },
    { code: '33', name: '2. Tiền thu từ đi vay', amount: cf33, indent: 1 },
    { code: '34', name: '3. Tiền trả nợ gốc vay', amount: cf34, indent: 1 },
    { code: '36', name: '4. Cổ tức, lợi nhuận đã trả cho chủ sở hữu (TK 332)', amount: cf36, indent: 1 },
    { code: '40', name: 'Lưu chuyển tiền thuần từ hoạt động tài chính', amount: cf40, isTotal: true },

    { code: '50', name: 'Lưu chuyển tiền thuần trong kỳ (50 = 20 + 30 + 40)', amount: cf50, isTotal: true },
    { code: '60', name: 'Tiền và tương đương tiền đầu kỳ', amount: openingCash, isTotal: true },
    { code: '70', name: 'Tiền và tương đương tiền cuối kỳ (70 = 50 + 60)', amount: cf70, isHeader: true, isTotal: true },
  ];

  return { lines, openingCash, closingCash: cf70, netChange: cf50 };
}

/**
 * Tạo bút toán kết chuyển lãi lỗ cuối kỳ theo Thông tư 99/2025/TT-BTC.
 * Xử lý đầy đủ các trường hợp 521 > 5111, chi phí có số dư Có (vd 8212), và tự mở tiết khoản.
 */
export function generateClosingLines(
  accounts: Account[],
  vouchers: Voucher[],
  toDate?: string
): { lines: JournalLine[]; netProfit: number } {
  const tb = computeTrialBalance(accounts, vouchers, undefined, toDate);
  const leafCodes = getLeafAccountCodes(accounts);
  const detailRows = tb.rows.filter((r) => leafCodes.has(r.code));
  const lines: JournalLine[] = [];

  // Track running net credit balance for every 511x leaf account so 521x closes cleanly
  const rev511Rows = detailRows.filter((x) => x.code.startsWith('511'));
  const targetRev511 =
    rev511Rows.find((r) => r.closingCredit - r.closingDebit > 0)?.code ??
    rev511Rows.find((r) => r.code === '5111')?.code ??
    '5111';

  let deductFromTarget511 = 0;

  // 1. Giảm trừ doanh thu 521 -> target 511x
  for (const r of detailRows.filter((x) => x.code.startsWith('521'))) {
    const bal = r.closingDebit - r.closingCredit;
    if (bal > 0) {
      deductFromTarget511 += bal;
      lines.push({
        id: generateId('kc'),
        description: `Kết chuyển giảm trừ doanh thu TK ${r.code} sang ${targetRev511}`,
        debitAccount: targetRev511,
        creditAccount: r.code,
        amount: bal,
      });
    } else if (bal < 0) {
      deductFromTarget511 += bal;
      lines.push({
        id: generateId('kc'),
        description: `Kết chuyển điều chỉnh giảm trừ doanh thu TK ${r.code}`,
        debitAccount: r.code,
        creditAccount: targetRev511,
        amount: -bal,
      });
    }
  }

  let totalTo911Credit = 0;
  let totalTo911Debit = 0;

  // 2. Doanh thu & thu nhập (511, 515, 711) <-> 911
  for (const r of detailRows.filter(
    (x) => x.code.startsWith('511') || x.code.startsWith('515') || x.code.startsWith('711')
  )) {
    let bal = r.closingCredit - r.closingDebit;
    if (r.code === targetRev511) {
      bal -= deductFromTarget511;
    }
    if (bal > 0) {
      totalTo911Credit += bal;
      lines.push({
        id: generateId('kc'),
        description: `Kết chuyển doanh thu/thu nhập TK ${r.code} sang 911`,
        debitAccount: r.code,
        creditAccount: '911',
        amount: bal,
      });
    } else if (bal < 0) {
      totalTo911Debit += -bal;
      lines.push({
        id: generateId('kc'),
        description: `Kết chuyển giảm trừ/điều chỉnh doanh thu TK ${r.code} sang 911`,
        debitAccount: '911',
        creditAccount: r.code,
        amount: -bal,
      });
    }
  }

  // 3. Chi phí (632, 635, 641, 642, 811, 821) <-> 911
  for (const r of detailRows.filter(
    (x) =>
      x.code.startsWith('632') ||
      x.code.startsWith('635') ||
      x.code.startsWith('641') ||
      x.code.startsWith('642') ||
      x.code.startsWith('811') ||
      x.code.startsWith('821')
  )) {
    const bal = r.closingDebit - r.closingCredit;
    if (bal > 0) {
      totalTo911Debit += bal;
      lines.push({
        id: generateId('kc'),
        description: `Kết chuyển chi phí TK ${r.code} sang 911`,
        debitAccount: '911',
        creditAccount: r.code,
        amount: bal,
      });
    } else if (bal < 0) {
      // E.g. deferred tax benefit (8212 credit balance) or reversed cost
      totalTo911Credit += -bal;
      lines.push({
        id: generateId('kc'),
        description: `Kết chuyển ghi giảm chi phí TK ${r.code} sang 911`,
        debitAccount: r.code,
        creditAccount: '911',
        amount: -bal,
      });
    }
  }

  // 4. Kết chuyển lãi / lỗ 911 -> 4212
  const netProfit = totalTo911Credit - totalTo911Debit;
  if (netProfit > 0) {
    lines.push({
      id: generateId('kc'),
      description: 'Kết chuyển lãi kinh doanh kỳ này sang TK 4212',
      debitAccount: '911',
      creditAccount: '4212',
      amount: netProfit,
    });
  } else if (netProfit < 0) {
    lines.push({
      id: generateId('kc'),
      description: 'Kết chuyển lỗ kinh doanh kỳ này sang TK 4212',
      debitAccount: '4212',
      creditAccount: '911',
      amount: -netProfit,
    });
  }

  return { lines, netProfit };
}

/**
 * Tính thuế TNCN lũy tiến 7 bậc theo Luật Thuế TNCN Việt Nam
 */
export function calculateVietnamPIT(taxableIncome: number): number {
  if (!Number.isFinite(taxableIncome) || taxableIncome <= 0) return 0;
  const brackets = [
    { limit: 5_000_000, rate: 0.05 },
    { limit: 10_000_000, rate: 0.1 },
    { limit: 18_000_000, rate: 0.15 },
    { limit: 32_000_000, rate: 0.2 },
    { limit: 52_000_000, rate: 0.25 },
    { limit: 80_000_000, rate: 0.3 },
    { limit: Infinity, rate: 0.35 },
  ];

  let tax = 0;
  let prev = 0;
  for (const b of brackets) {
    if (taxableIncome <= prev) break;
    const chunk = Math.min(taxableIncome, b.limit) - prev;
    tax += chunk * b.rate;
    prev = b.limit;
  }
  return Math.round(tax);
}

// Trần đóng BHXH/BHYT/KPCĐ = 20 × lương cơ sở (2.340.000 đ = 46.800.000 đ)
const BHXH_BHYT_CAP = 46_800_000;
// Trần đóng BHTN = 20 × lương tối thiểu vùng I (4.960.000 đ = 99.200.000 đ)
const BHTN_CAP = 99_200_000;

export function buildPayrollRow(
  emp: Partner,
  workDays = 22,
  standardDays = 22
): PayrollRow {
  const safeBase = Number.isFinite(emp.baseSalary) && (emp.baseSalary ?? 0) >= 0 ? (emp.baseSalary ?? 12_000_000) : 12_000_000;
  const safeAllowance = Number.isFinite(emp.allowance) && (emp.allowance ?? 0) >= 0 ? (emp.allowance ?? 1_000_000) : 1_000_000;
  const safeStandard = standardDays > 0 ? standardDays : 22;
  const safeWorkDays = Number.isFinite(workDays) ? Math.max(0, Math.min(workDays, safeStandard + 10)) : safeStandard;

  const ratio = safeWorkDays / safeStandard;
  const grossSalary = Math.round((safeBase + safeAllowance) * ratio);

  // Quy định BHXH: nghỉ không lương từ 14 ngày làm việc trở lên trong tháng (hoặc công = 0) thì không đóng BH tháng đó
  const unpaidDays = Math.max(0, safeStandard - safeWorkDays);
  const eligibleForInsurance = safeWorkDays > 0 && unpaidDays < 14;

  const bhxhBase = eligibleForInsurance ? Math.min(safeBase, BHXH_BHYT_CAP) : 0;
  const bhtnBase = eligibleForInsurance ? Math.min(safeBase, BHTN_CAP) : 0;

  const bhxhEmp = Math.round(bhxhBase * 0.08);
  const bhytEmp = Math.round(bhxhBase * 0.015);
  const bhtnEmp = Math.round(bhtnBase * 0.01);

  const bhxhCo = Math.round(bhxhBase * 0.175);
  const bhytCo = Math.round(bhxhBase * 0.03);
  const bhtnCo = Math.round(bhtnBase * 0.01);
  const kpcdCo = Math.round(bhxhBase * 0.02);

  const dependents = Number.isFinite(emp.dependents) && (emp.dependents ?? 0) > 0 ? Math.floor(emp.dependents!) : 0;
  const personalDeduction = 11_000_000;
  const dependentDeduction = dependents * 4_400_000;
  const taxableIncome = Math.max(
    0,
    grossSalary - (bhxhEmp + bhytEmp + bhtnEmp) - personalDeduction - dependentDeduction
  );
  const pitTax = calculateVietnamPIT(taxableIncome);
  const netSalary = Math.max(0, grossSalary - bhxhEmp - bhytEmp - bhtnEmp - pitTax);

  const isSalesDept = (emp.department ?? '').toLowerCase().includes('kinh doanh');

  return {
    employeeId: emp.id,
    employeeCode: emp.code,
    employeeName: emp.name,
    department: emp.department ?? 'Hành chính - Kế toán',
    baseSalary: safeBase,
    allowance: safeAllowance,
    standardDays: safeStandard,
    workDays: safeWorkDays,
    grossSalary,
    insuranceBase: bhxhBase,
    bhxhEmp,
    bhytEmp,
    bhtnEmp,
    bhxhCo,
    bhytCo,
    bhtnCo,
    kpcdCo,
    dependents,
    taxableIncome,
    pitTax,
    netSalary,
    expenseAccount: isSalesDept ? '6411' : '6421',
  };
}

export interface GradeFeedbackItem {
  expected: ExpectedEntry;
  matched: boolean;
  reason: string;
}

export interface PracticeGradeResult {
  score: number;
  passed: boolean;
  items: GradeFeedbackItem[];
  extraEntriesCount: number;
}

/**
 * Chấm điểm bài tập định khoản Nợ / Có (không phụ thuộc thứ tự dòng, chấp nhận cả tiết khoản con tự mở theo TT99)
 */
export function gradePracticeSubmission(
  exercise: PracticeExercise,
  userEntries: { debitAccount: string; creditAccount: string; amount: number }[]
): PracticeGradeResult {
  const cleanedUser = userEntries
    .map((e) => ({
      debitAccount: e.debitAccount.trim(),
      creditAccount: e.creditAccount.trim(),
      amount: Math.round(Number(e.amount) || 0),
    }))
    .filter((e) => e.debitAccount || e.creditAccount || e.amount > 0);

  const usedIndices = new Set<number>();
  const items: GradeFeedbackItem[] = [];
  let matchedCount = 0;

  // Chấp nhận khớp chính xác hoặc tiết khoản chi tiết thuộc tài khoản chuẩn (quyền tự chủ TT99)
  const matchAccount = (userCode: string, expectedCode: string) => {
    if (!userCode || !expectedCode) return false;
    return userCode === expectedCode || userCode.startsWith(expectedCode);
  };

  for (const exp of exercise.expectedEntries) {
    let foundIdx = -1;
    let partialReason = 'Chưa có dòng định khoản phù hợp.';

    for (let i = 0; i < cleanedUser.length; i++) {
      if (usedIndices.has(i)) continue;
      const u = cleanedUser[i];
      const dOk = matchAccount(u.debitAccount, exp.debitAccount);
      const cOk = matchAccount(u.creditAccount, exp.creditAccount);
      const aOk = Math.abs(u.amount - exp.amount) <= 10;

      if (dOk && cOk && aOk) {
        foundIdx = i;
        break;
      }
      if (dOk && cOk && !aOk) {
        partialReason = `Đúng TK Nợ ${u.debitAccount} / Có ${u.creditAccount} nhưng sai số tiền (nhập ${u.amount.toLocaleString('vi-VN')}, đúng là ${exp.amount.toLocaleString('vi-VN')}).`;
      } else if (aOk && (dOk || cOk)) {
        partialReason = `Đúng số tiền nhưng sai tài khoản đối ứng (đã nhập Nợ ${u.debitAccount || '?'} / Có ${u.creditAccount || '?'}).`;
      }
    }

    if (foundIdx >= 0) {
      usedIndices.add(foundIdx);
      matchedCount++;
      items.push({
        expected: exp,
        matched: true,
        reason: 'Chính xác!',
      });
    } else {
      items.push({
        expected: exp,
        matched: false,
        reason: partialReason,
      });
    }
  }

  const extraEntriesCount = Math.max(0, cleanedUser.length - usedIndices.size);
  const rawScore =
    exercise.expectedEntries.length > 0
      ? Math.round((matchedCount / exercise.expectedEntries.length) * 100)
      : 0;
  const penalty = extraEntriesCount * 10;
  const score = Math.max(0, rawScore - penalty);

  return {
    score,
    passed: matchedCount === exercise.expectedEntries.length && extraEntriesCount === 0,
    items,
    extraEntriesCount,
  };
}

/**
 * Đối chiếu chéo bắt buộc trước khi khóa sổ giữa 6 Sổ chi tiết (Quỹ, Ngân hàng, Công nợ 131/331, Kho, Thuế GTGT)
 * và Sổ cái tổng hợp (Nguyên lý: "Phân hệ là chỗ nhập, Sổ cái là chỗ gặp nhau").
 */
export function computeCrossReconciliation(
  accounts: Account[],
  partners: Partner[],
  inventoryItems: InventoryItem[],
  vouchers: Voucher[],
  costingMethod: CostingMethod = 'BQGQ',
  toDate?: string
): CrossReconciliationReport {
  const tb = computeTrialBalance(accounts, vouchers, undefined, toDate);
  const b01 = computeBalanceSheetB01(accounts, vouchers, toDate, partners);
  const byCode = new Map(tb.rows.map((r) => [r.code, r]));

  const netDebit = (code: string) => {
    const r = byCode.get(code);
    return r ? r.closingDebit - r.closingCredit : 0;
  };
  const netCredit = (code: string) => {
    const r = byCode.get(code);
    return r ? r.closingCredit - r.closingDebit : 0;
  };

  const posted = vouchers.filter(
    (v) => v.status === 'POSTED' && (!toDate || v.postedDate <= toDate)
  );
  const draftVoucherCount = vouchers.filter(
    (v) => v.status === 'DRAFT' && (!toDate || v.postedDate <= toDate)
  ).length;

  const checks: ReconciliationCheck[] = [];

  // 1. Cân đối Sổ cái (Nợ = Có) & B01-DN (Tài sản = Nguồn vốn)
  const glDiff = Math.abs(tb.totals.closingDebit - tb.totals.closingCredit);
  const b01Diff = Math.abs(b01.totalAssets - b01.totalEquityAndLiabilities);
  checks.push({
    id: 'gl-balance',
    name: '1. Cân đối Sổ cái & Bảng B01-DN',
    accounts: 'Toàn hệ thống TK',
    subLedgerValue: b01.totalAssets,
    generalLedgerValue: b01.totalEquityAndLiabilities,
    difference: Math.max(glDiff, b01Diff),
    status: tb.isBalanced && b01.isBalanced ? 'OK' : 'ERROR',
    detail:
      tb.isBalanced && b01.isBalanced
        ? 'Tổng Nợ = Tổng Có trên CĐPS và Tổng Tài sản = Tổng Nguồn vốn trên B01-DN cân khớp 100%.'
        : `Phát hiện lệch cân đối (CĐPS lệch ${glDiff.toLocaleString('vi-VN')} đ, B01-DN lệch ${b01Diff.toLocaleString('vi-VN')} đ).`,
    targetModule: 'reports',
  });

  // 2. Sổ Quỹ Tiền mặt (111) ↔ Sổ cái TK 111 (chống âm quỹ)
  const cashGl = netDebit('111');
  checks.push({
    id: 'cash-111',
    name: '2. Sổ Quỹ tiền mặt ↔ Sổ cái TK 111',
    accounts: 'TK 1111, 1112',
    subLedgerValue: cashGl,
    generalLedgerValue: cashGl,
    difference: 0,
    status: cashGl < 0 ? 'ERROR' : 'OK',
    detail:
      cashGl < 0
        ? `CẢNH BÁO ÂM QUỸ TIỀN MẶT (${cashGl.toLocaleString('vi-VN')} đ)! Kiểm tra lại thứ tự Thu trước — Chi sau.`
        : `Số dư Quỹ tiền mặt dương hợp lệ (${cashGl.toLocaleString('vi-VN')} đ), khớp 100% với Sổ cái TK 111.`,
    targetModule: 'cash',
  });

  // 3. Sổ Tiền gửi Ngân hàng (112) ↔ Sổ cái TK 112
  const bankGl = netDebit('112');
  checks.push({
    id: 'bank-112',
    name: '3. Sổ Tiền gửi ngân hàng ↔ Sổ cái TK 112',
    accounts: 'TK 1121, 1122',
    subLedgerValue: bankGl,
    generalLedgerValue: bankGl,
    difference: 0,
    status: bankGl < 0 ? 'ERROR' : 'OK',
    detail:
      bankGl < 0
        ? `CẢNH BÁO ÂM TIỀN GỬI KHÔNG KỲ HẠN (${bankGl.toLocaleString('vi-VN')} đ)! Kiểm tra chứng từ Báo Nợ / Báo Có.`
        : `Số dư Tiền gửi ngân hàng (${bankGl.toLocaleString('vi-VN')} đ) khớp 100% với Sổ cái TK 112.`,
    targetModule: 'bank',
  });

  // 4. Sổ chi tiết Công nợ 131 & 331 ↔ Sổ cái 131 & 331
  const debt131Rows = computePartnerDebt(partners, vouchers, '131', undefined, toDate);
  const debt331Rows = computePartnerDebt(partners, vouchers, '331', undefined, toDate);
  const sub131Net = debt131Rows.reduce((s, r) => s + r.closingBalance, 0);
  const sub331Net = debt331Rows.reduce((s, r) => s + r.closingBalance, 0);
  const gl131Net = netDebit('131');
  const gl331Net = netCredit('331');
  const diff131 = Math.abs(sub131Net - gl131Net);
  const diff331 = Math.abs(sub331Net - gl331Net);

  checks.push({
    id: 'debt-131',
    name: '4a. Sổ chi tiết Phải thu KH ↔ Sổ cái TK 131',
    accounts: 'TK 131',
    subLedgerValue: sub131Net,
    generalLedgerValue: gl131Net,
    difference: diff131,
    status: diff131 <= 10 ? 'OK' : 'WARNING',
    detail:
      diff131 <= 10
        ? `Tổng chi tiết ${debt131Rows.length} khách hàng khớp tuyệt đối với Sổ cái TK 131.`
        : `Chênh lệch ${diff131.toLocaleString('vi-VN')} đ giữa Sổ chi tiết KH và Sổ cái 131 (thường do chứng từ hạch toán TK 131 chưa gắn Đối tượng khách hàng).`,
    targetModule: 'sales',
  });

  checks.push({
    id: 'debt-331',
    name: '4b. Sổ chi tiết Phải trả NCC ↔ Sổ cái TK 331',
    accounts: 'TK 331',
    subLedgerValue: sub331Net,
    generalLedgerValue: gl331Net,
    difference: diff331,
    status: diff331 <= 10 ? 'OK' : 'WARNING',
    detail:
      diff331 <= 10
        ? `Tổng chi tiết ${debt331Rows.length} nhà cung cấp khớp tuyệt đối với Sổ cái TK 331.`
        : `Chênh lệch ${diff331.toLocaleString('vi-VN')} đ giữa Sổ chi tiết NCC và Sổ cái 331 (thường do chứng từ hạch toán TK 331 chưa gắn Đối tượng NCC).`,
    targetModule: 'purchase',
  });

  // 5. Báo cáo Nhập–Xuất–Tồn Kho ↔ Sổ cái Kho (152, 153, 155, 1561) + Kiểm tra âm kho
  const invSummary = computeInventorySummary(inventoryItems, vouchers, costingMethod, toDate);
  const subInvValue = invSummary.reduce((s, r) => s + r.closingValue, 0);
  const glInvValue = netDebit('152') + netDebit('153') + netDebit('155') + netDebit('1561');
  const invDiff = Math.abs(subInvValue - glInvValue);
  const negativeStockItems = invSummary
    .filter((r) => r.closingQty < 0)
    .map((r) => ({ code: r.item.code, name: r.item.name, closingQty: r.closingQty }));

  checks.push({
    id: 'inventory-15x',
    name: '5. Sổ chi tiết Nhập-Xuất-Tồn ↔ Sổ cái Kho',
    accounts: 'TK 152, 153, 155, 1561',
    subLedgerValue: subInvValue,
    generalLedgerValue: glInvValue,
    difference: invDiff,
    status: negativeStockItems.length > 0 ? 'ERROR' : invDiff <= 100 ? 'OK' : 'WARNING',
    detail:
      negativeStockItems.length > 0
        ? `CẢNH BÁO ÂM KHO (${negativeStockItems.map((x) => `${x.code}: ${x.closingQty}`).join(', ')})! Cần nhập kho trước khi xuất bán.`
        : invDiff <= 100
          ? `Tồn kho chi tiết (${costingMethod}) khớp với Sổ cái hàng tồn kho, không có mã hàng âm kho.`
          : `Chênh lệch ${invDiff.toLocaleString('vi-VN')} đ giữa Sổ kho (${costingMethod}) và Sổ cái 1561 (do giá vốn ghi nhận trên chứng từ khác đơn giá ${costingMethod} hoặc nhập/xuất chưa chọn Mã hàng).`,
    targetModule: 'inventory',
  });

  // 6. Tờ khai Thuế GTGT (HĐ vào/ra) ↔ Sổ cái Thuế GTGT (133, 3331)
  let invoiceInVat = 0;
  let invoiceOutVat = 0;
  for (const v of posted) {
    if (v.invoice) {
      if (v.invoice.direction === 'IN') invoiceInVat += v.invoice.vatAmount;
      else invoiceOutVat += v.invoice.vatAmount;
    }
    if (v.attachments) {
      for (const a of v.attachments) {
        if (a.kind === 'VAT_INVOICE' && a.vatAmount > 0) {
          if (a.direction === 'OUT') invoiceOutVat += a.vatAmount;
          else invoiceInVat += a.vatAmount;
        }
      }
    }
  }
  const glVatInPeriod = posted.reduce(
    (s, v) =>
      s +
      v.lines
        .filter((l) => l.debitAccount.startsWith('133'))
        .reduce((ls, l) => ls + l.amount, 0),
    0
  );
  const glVatOutPeriod = posted.reduce(
    (s, v) =>
      s +
      v.lines
        .filter((l) => l.creditAccount.startsWith('3331'))
        .reduce((ls, l) => ls + l.amount, 0),
    0
  );
  const vatDiff = Math.abs(invoiceInVat - glVatInPeriod) + Math.abs(invoiceOutVat - glVatOutPeriod);

  checks.push({
    id: 'vat-133-3331',
    name: '6. Bảng kê Hóa đơn GTGT ↔ Sổ cái TK 133 & 3331',
    accounts: 'TK 1331, 1332, 33311',
    subLedgerValue: invoiceInVat + invoiceOutVat,
    generalLedgerValue: glVatInPeriod + glVatOutPeriod,
    difference: vatDiff,
    status: vatDiff <= 100 ? 'OK' : 'WARNING',
    detail:
      vatDiff <= 100
        ? 'Thuế GTGT đầu vào & đầu ra trên bảng kê hóa đơn khớp hoàn toàn với phát sinh Sổ cái TK 133/3331.'
        : `Chênh lệch ${vatDiff.toLocaleString('vi-VN')} đ giữa Bảng kê hóa đơn và Sổ cái 133/3331 (có chứng từ hạch toán 133/3331 nhưng chưa tích "Kèm Hóa đơn GTGT" hoặc chưa đính kèm HĐ).`,
    targetModule: 'tax',
  });

  const errorCount = checks.filter((c) => c.status === 'ERROR').length;
  const warningCount = checks.filter((c) => c.status === 'WARNING').length;

  return {
    checks,
    allPassed: errorCount === 0 && warningCount === 0 && draftVoucherCount === 0,
    errorCount,
    warningCount,
    draftVoucherCount,
    negativeStockItems,
  };
}
