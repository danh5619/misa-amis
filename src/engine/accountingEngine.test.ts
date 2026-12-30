import { describe, expect, it } from 'vitest';
import {
  buildPayrollRow,
  calculateVietnamPIT,
  computeBalanceSheetB01,
  computeCashFlowB03,
  computeCrossReconciliation,
  computeEmployeeAdvances,
  computeGeneralLedger,
  computeIncomeStatementB02,
  computeInventorySummary,
  computePartnerDebt,
  computeTrialBalance,
  computeVoucherNetImpact,
  generateClosingLines,
  gradePracticeSubmission,
} from './accountingEngine';
import {
  createSampleAccounts,
  createSampleInventory,
  createSamplePartners,
  createSamplePayrollSheets,
  createSampleVouchers,
} from '../data/sampleData';
import { PRACTICE_EXERCISES } from '../data/practiceExercises';
import {
  generateRandomUrgentTask,
  getWorkDateForSimDay,
  URGENT_ARCHETYPE_KEYS,
} from '../data/urgentTasks';
import { getMonthEndISO, sanitizeCsvCell } from '../utils/format';
import { validateBackupPayload } from '../db/database';
import type { Voucher } from '../types/accounting';

describe('Thông tư 99/2025/TT-BTC Accounting Engine', () => {
  const accounts = createSampleAccounts();
  const partners = createSamplePartners();
  const inventory = createSampleInventory();
  const payrollSheets = createSamplePayrollSheets(partners);
  const vouchers = createSampleVouchers(payrollSheets);

  it('has balanced opening balances and balanced Trial Balance on sample data', () => {
    const tb = computeTrialBalance(accounts, vouchers);
    expect(tb.isBalanced).toBe(true);
    expect(tb.totals.openingDebit).toBe(4_460_000_000);
    expect(tb.totals.openingCredit).toBe(4_460_000_000);
    expect(tb.totals.periodDebit).toBe(tb.totals.periodCredit);
    expect(tb.totals.closingDebit).toBe(tb.totals.closingCredit);
  });

  it('includes Thông tư 99 new & renamed accounts (incl. 243, 347, 6426) and excludes removed TT200 accounts', () => {
    const codes = new Set(accounts.map((a) => a.code));
    expect(codes.has('215')).toBe(true);
    expect(codes.has('2414')).toBe(true);
    expect(codes.has('243')).toBe(true);
    expect(codes.has('332')).toBe(true);
    expect(codes.has('347')).toBe(true);
    expect(codes.has('6426')).toBe(true);
    expect(codes.has('82112')).toBe(true);
    expect(accounts.find((a) => a.code === '112')?.name).toBe('Tiền gửi không kỳ hạn');
    expect(codes.has('611')).toBe(false);
    expect(codes.has('631')).toBe(false);
    expect(codes.has('161')).toBe(false);
  });

  it('balances B01-DN (Mã 280 === Mã 440) before and after closing, with supplier advances (Mã 132) & dual-sided 131', () => {
    const b01Before = computeBalanceSheetB01(accounts, vouchers, undefined, partners);
    expect(b01Before.isBalanced).toBe(true);
    expect(b01Before.totalAssets).toBe(b01Before.totalEquityAndLiabilities);
    expect(b01Before.hasUnclosedPL).toBe(true);

    // Supplier prepayment creating Dư Nợ 331 on ncc-03 + Customer prepayment on kh-03
    const advanceVouchers: Voucher[] = [
      ...vouchers,
      {
        id: 'v-adv-ncc',
        voucherNo: 'BN9001',
        voucherType: 'BANK_PAYMENT',
        date: '2026-02-01',
        postedDate: '2026-02-01',
        description: 'Ứng trước tiền cho NCC 03',
        partnerId: 'ncc-03',
        status: 'POSTED',
        createdAt: '2026-02-01T00:00:00Z',
        lines: [
          {
            id: 'l-adv1',
            description: 'Ứng trước NCC 03',
            debitAccount: '331',
            creditAccount: '1121',
            amount: 50_000_000,
            partnerId: 'ncc-03',
          },
        ],
      },
      {
        id: 'v-adv-kh',
        voucherNo: 'BC9001',
        voucherType: 'BANK_RECEIPT',
        date: '2026-02-02',
        postedDate: '2026-02-02',
        description: 'Khách hàng 02 trả thừa tiền hàng',
        partnerId: 'kh-02',
        status: 'POSTED',
        createdAt: '2026-02-02T00:00:00Z',
        lines: [
          {
            id: 'l-adv2',
            description: 'KH02 ứng trước',
            debitAccount: '1121',
            creditAccount: '131',
            amount: 90_000_000,
            partnerId: 'kh-02',
          },
        ],
      },
    ];

    const b01Adv = computeBalanceSheetB01(accounts, advanceVouchers, undefined, partners);
    expect(b01Adv.isBalanced).toBe(true);
    expect(b01Adv.lines.find((l) => l.code === '132')?.amount).toBe(50_000_000);
    expect(b01Adv.lines.find((l) => l.code === '312')?.amount).toBe(35_000_000); // KH02: 100M open - 45M PT0001 - 90M BC9001 = -35M

    // Post closing entry and verify B01 still balances with zero unclosed P&L
    const closing = generateClosingLines(accounts, advanceVouchers);
    const closingVoucher: Voucher = {
      id: 'v-kc-test',
      voucherNo: 'KC0001',
      voucherType: 'CLOSING',
      date: '2026-02-28',
      postedDate: '2026-02-28',
      description: 'Kết chuyển lãi lỗ',
      status: 'POSTED',
      createdAt: '2026-02-28T23:00:00Z',
      lines: closing.lines,
    };

    const b01After = computeBalanceSheetB01(accounts, [...advanceVouchers, closingVoucher], undefined, partners);
    expect(b01After.isBalanced).toBe(true);
    expect(b01After.hasUnclosedPL).toBe(false);
    expect(b01After.totalAssets).toBe(b01After.totalEquityAndLiabilities);
  });

  it('closes 521 > 5111 and credit-balance 8212 accurately so B02.netProfit === closing.netProfit', () => {
    const edgeVouchers: Voucher[] = [
      ...vouchers,
      {
        id: 'v-edge',
        voucherNo: 'NVK9001',
        voucherType: 'GENERAL',
        date: '2026-02-05',
        postedDate: '2026-02-05',
        description: 'Ghi nhận thu nhập thuế hoãn lại (Có 8212) & giảm trừ DT 5212',
        status: 'POSTED',
        createdAt: '2026-02-05T00:00:00Z',
        lines: [
          { id: 'le1', description: 'Hàng trả lại', debitAccount: '5212', creditAccount: '131', amount: 10_000_000 },
          { id: 'le2', description: 'Thuế hoãn lại', debitAccount: '243', creditAccount: '8212', amount: 5_000_000 },
        ],
      },
    ];
    const b02 = computeIncomeStatementB02(accounts, edgeVouchers);
    const closing = generateClosingLines(accounts, edgeVouchers);
    expect(b02.netProfit).toBe(closing.netProfit);
  });

  it('reconciles B03-DN closing cash with Trial Balance cash (111 + 112 + 113) and routes TK 128 to Investing', () => {
    const withTermDeposit: Voucher[] = [
      ...vouchers,
      {
        id: 'v-td',
        voucherNo: 'NVK9002',
        voucherType: 'GENERAL',
        date: '2026-02-06',
        postedDate: '2026-02-06',
        description: 'Gửi tiền có kỳ hạn 1281',
        status: 'POSTED',
        createdAt: '2026-02-06T00:00:00Z',
        lines: [
          { id: 'ltd1', description: 'Gửi kỳ hạn 6 tháng', debitAccount: '1281', creditAccount: '1121', amount: 100_000_000 },
        ],
      },
    ];
    const b03 = computeCashFlowB03(accounts, withTermDeposit);
    const tb = computeTrialBalance(accounts, withTermDeposit);
    const tbCash = tb.rows
      .filter((r) => ['111', '112', '113'].includes(r.code))
      .reduce((s, r) => s + (r.closingDebit - r.closingCredit), 0);
    expect(b03.closingCash).toBe(tbCash);
    expect(b03.lines.find((l) => l.code === '23')?.amount).toBe(-100_000_000);
  });

  it('computes distinct BQGQ vs FIFO inventory outgoing values accurately', () => {
    const bqgq = computeInventorySummary(inventory, vouchers, 'BQGQ');
    const fifo = computeInventorySummary(inventory, vouchers, 'FIFO');

    const dellBq = bqgq.find((r) => r.item.code === 'LAP-DELL14')!;
    const dellFifo = fifo.find((r) => r.item.code === 'LAP-DELL14')!;

    expect(dellBq.closingQty).toBe(23);
    expect(dellFifo.closingQty).toBe(23);
    // Opening: 20 @ 18M; MH0001: 15 @ 18.5M; BH0001 out 12:
    // FIFO = 12 * 18M = 216,000,000; BQGQ = round((637.5M / 35) * 12) = 218,571,429
    expect(dellFifo.outValue).toBe(216_000_000);
    expect(dellBq.outValue).toBe(218_571_429);
    expect(dellFifo.closingValue).not.toBe(dellBq.closingValue);

    const gl112 = computeGeneralLedger('112', accounts, vouchers);
    expect(gl112.openingDebit).toBe(1_450_000_000);

    const debt131 = computePartnerDebt(partners, vouchers, '131');
    expect(debt131.length).toBe(7);
  });

  it('nets/cancels out debit & credit balances on intermediate accounts (141, 335, parent accounts) and tracks employee advances', () => {
    // 1. Same-account transfer & intermediate account cancellation
    const impacts = computeVoucherNetImpact([
      { id: '1', description: 'Chuyển nội bộ VCB->TCB', debitAccount: '1121', creditAccount: '1121', amount: 50_000_000 },
      { id: '2', description: 'Tạm ứng', debitAccount: '141', creditAccount: '1111', amount: 15_000_000 },
      { id: '3', description: 'Quyết toán hết', debitAccount: '6417', creditAccount: '141', amount: 15_000_000 },
    ]);
    expect(impacts.find((i) => i.accountCode === '1121')?.isCancelledOut).toBe(true);
    expect(impacts.find((i) => i.accountCode === '141')?.isCancelledOut).toBe(true);
    expect(impacts.find((i) => i.accountCode === '141')?.netDebit).toBe(0);
    expect(impacts.find((i) => i.accountCode === '141')?.netCredit).toBe(0);

    // 2. Parent account netting in Trial Balance (e.g., 4211 credit + 4212 debit net cleanly on 421)
    const lossVoucher: Voucher = {
      id: 'v-loss',
      voucherNo: 'NVK8888',
      voucherType: 'GENERAL',
      date: '2026-02-01',
      postedDate: '2026-02-01',
      description: 'Test lỗ 4212',
      status: 'POSTED',
      createdAt: '2026-02-01T00:00:00Z',
      lines: [{ id: 'll1', description: 'Lỗ kỳ này', debitAccount: '4212', creditAccount: '911', amount: 25_000_000 }],
    };
    const tb = computeTrialBalance(accounts, [...vouchers, lossVoucher]);
    const row421 = tb.rows.find((r) => r.code === '421')!;
    expect(row421.closingDebit).toBe(0);
    expect(row421.closingCredit).toBe(400_000_000); // 525M - 100M(NVK0001) - 25M(loss) = 400M net Credit

    // 3. Employee advances: NV003 (same-period settled = 0), NV006 (cross-period draft QTTU0003 -> 0 once posted)
    const advBefore = computeEmployeeAdvances(partners, vouchers);
    expect(advBefore.find((e) => e.employeeId === 'nv-03')?.remainingAdvance).toBe(0);
    const nv6Before = advBefore.find((e) => e.employeeId === 'nv-06')!;
    expect(nv6Before.remainingAdvance).toBe(12_000_000);
    expect(nv6Before.accruedUnsettled335).toBe(8_500_000);

    const postedAll = vouchers.map((v) =>
      v.voucherNo === 'QTTU0003' ? { ...v, status: 'POSTED' as const } : v
    );
    const advAfter = computeEmployeeAdvances(partners, postedAll);
    const nv6After = advAfter.find((e) => e.employeeId === 'nv-06')!;
    expect(nv6After.remainingAdvance).toBe(0);
    expect(nv6After.accruedUnsettled335).toBe(0);
  });

  it('calculates Vietnam PIT, BHXH cap (46.8M), and zero-workday payroll safely', () => {
    expect(calculateVietnamPIT(0)).toBe(0);
    expect(calculateVietnamPIT(NaN)).toBe(0);
    expect(calculateVietnamPIT(5_000_000)).toBe(250_000);
    expect(calculateVietnamPIT(10_000_000)).toBe(750_000);

    const director = partners.find((p) => p.code === 'NV001')!;
    const zeroDays = buildPayrollRow(director, 0, 22);
    expect(zeroDays.grossSalary).toBe(0);
    expect(zeroDays.bhxhEmp).toBe(0);
    expect(zeroDays.netSalary).toBe(0);

    const highEarner = buildPayrollRow({ ...director, baseSalary: 60_000_000 }, 22, 22);
    expect(highEarner.insuranceBase).toBe(46_800_000);
    expect(highEarner.bhxhEmp).toBe(Math.round(46_800_000 * 0.08));
  });

  it('grades practice exercises accurately including custom TT99 sub-accounts and BT18 (6426/2293)', () => {
    const ex6 = PRACTICE_EXERCISES.find((e) => e.code === 'BT06')!;
    const reversed = [...ex6.expectedEntries].reverse();
    expect(gradePracticeSubmission(ex6, reversed).passed).toBe(true);

    const ex1 = PRACTICE_EXERCISES.find((e) => e.code === 'BT01')!;
    // Custom level-3 sub-account 11211 under 1121 should be accepted
    expect(
      gradePracticeSubmission(ex1, [
        { debitAccount: '11211', creditAccount: '4111', amount: 500_000_000 },
      ]).passed
    ).toBe(true);

    const ex18 = PRACTICE_EXERCISES.find((e) => e.code === 'BT18')!;
    expect(ex18.expectedEntries[0].debitAccount).toBe('6426');

    expect(PRACTICE_EXERCISES.length).toBe(26);
    const ex25 = PRACTICE_EXERCISES.find((e) => e.code === 'BT25')!;
    expect(gradePracticeSubmission(ex25, ex25.expectedEntries).passed).toBe(true);
  });

  it('sanitizes CSV formula injection, validates month strings, and rejects corrupt JSON backups', () => {
    expect(sanitizeCsvCell('=SUM(A1:A5)')).toBe(`"'=SUM(A1:A5)"`);
    expect(sanitizeCsvCell('+cmd|"/C calc"', false)).toBe(`"'+cmd|""/C calc"""`);
    expect(sanitizeCsvCell('-1000', true)).toBe(`"-1000"`);

    expect(getMonthEndISO('2026-02')).toBe('2026-02-28');
    expect(getMonthEndISO('')).toBeNull();
    expect(getMonthEndISO('2026-13')).toBeNull();

    expect(() => validateBackupPayload(null)).toThrow();
    expect(() => validateBackupPayload({ company: { id: 'x', name: 'A' }, accounts: [] })).toThrow();
  });

  it('generates unlimited random TT99 accounting tasks across all 28 archetypes with valid accounts and accurate grading', () => {
    const accCodes = new Set(accounts.map((a) => a.code));
    expect(URGENT_ARCHETYPE_KEYS.length).toBeGreaterThanOrEqual(28);

    // 1. Test every single archetype explicitly with real partners/inventory/banks
    for (let idx = 0; idx < URGENT_ARCHETYPE_KEYS.length; idx++) {
      const key = URGENT_ARCHETYPE_KEYS[idx];
      const t = generateRandomUrgentTask(
        {
          dayNumber: (idx % 7) + 1,
          stepOrder: idx + 1,
          virtualTime: '10:15',
          triggerMinute: 9,
          partners,
          inventoryItems: inventory,
          bankAccounts: [],
        },
        key
      );
      expect(t.code).toBeTruthy();
      expect(t.workDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(t.message.length).toBeGreaterThan(20);
      expect(t.amount).toBeGreaterThan(0);
      expect(t.expectedEntries.length).toBeGreaterThan(0);
      for (const exp of t.expectedEntries) {
        expect(accCodes.has(exp.debitAccount)).toBe(true);
        expect(accCodes.has(exp.creditAccount)).toBe(true);
        expect(exp.amount).toBeGreaterThan(0);
      }
      const grade = gradePracticeSubmission(
        {
          id: t.id,
          code: t.code,
          title: t.title,
          module: t.category,
          difficulty: 'TRUNG_BINH',
          scenario: t.message,
          hint: t.hint,
          legalBasis: 'TT99/2025/TT-BTC',
          explanation: t.hint,
          expectedEntries: t.expectedEntries,
          suggestedVoucherType: t.suggestedVoucherType,
        },
        t.expectedEntries
      );
      expect(grade.passed).toBe(true);
    }

    // 2. Verify weekend skipping for unlimited days (Day 1 = Mon 2026-02-02, Day 6 = Mon 2026-02-09)
    expect(getWorkDateForSimDay(1)).toBe('2026-02-02');
    expect(getWorkDateForSimDay(5)).toBe('2026-02-06');
    expect(getWorkDateForSimDay(6)).toBe('2026-02-09');
  });

  it('runs 6-ledger cross-reconciliation accurately and catches negative stock & negative cash', () => {
    const recon = computeCrossReconciliation(accounts, partners, inventory, vouchers, 'BQGQ');
    expect(recon.checks.length).toBe(7); // GL, Cash, Bank, AR 131, AP 331, Inventory, VAT
    expect(recon.errorCount).toBe(0);
    expect(recon.negativeStockItems.length).toBe(0);
    expect(recon.checks.find((c) => c.id === 'gl-balance')?.status).toBe('OK');
    expect(recon.checks.find((c) => c.id === 'cash-111')?.status).toBe('OK');
    expect(recon.checks.find((c) => c.id === 'bank-112')?.status).toBe('OK');

    // Out-of-order massive stock export should trigger ERROR in inventory cross-reconciliation
    const badExport: Voucher = {
      id: 'v-neg-stock',
      voucherNo: 'XK9999',
      voucherType: 'INVENTORY_OUT',
      date: '2026-02-10',
      postedDate: '2026-02-10',
      description: 'Xuất vượt tồn kho test',
      status: 'POSTED',
      createdAt: '2026-02-10T00:00:00Z',
      lines: [
        {
          id: 'l-neg-1',
          description: 'Xuất 500 Laptop Dell',
          debitAccount: '632',
          creditAccount: '1561',
          amount: 9_000_000_000,
          inventoryItemId: 'hh-01',
          quantity: 500,
          unitPrice: 18_000_000,
          inventoryDirection: 'OUT',
        },
      ],
    };
    const badRecon = computeCrossReconciliation(
      accounts,
      partners,
      inventory,
      [...vouchers, badExport],
      'BQGQ'
    );
    expect(badRecon.negativeStockItems.length).toBe(1);
    expect(badRecon.checks.find((c) => c.id === 'inventory-15x')?.status).toBe('ERROR');
    expect(badRecon.errorCount).toBeGreaterThanOrEqual(1);
  });
});
