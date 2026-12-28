import { describe, expect, it } from 'vitest';
import {
  buildPayrollRow,
  calculateVietnamPIT,
  computeBalanceSheetB01,
  computeCashFlowB03,
  computeGeneralLedger,
  computeIncomeStatementB02,
  computeInventorySummary,
  computePartnerDebt,
  computeTrialBalance,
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

  it('includes Thông tư 99 new & renamed accounts and excludes removed TT200 accounts', () => {
    const codes = new Set(accounts.map((a) => a.code));
    expect(codes.has('215')).toBe(true);
    expect(codes.has('2414')).toBe(true);
    expect(codes.has('332')).toBe(true);
    expect(codes.has('82112')).toBe(true);
    expect(accounts.find((a) => a.code === '112')?.name).toBe('Tiền gửi không kỳ hạn');
    // Removed from TT200
    expect(codes.has('611')).toBe(false);
    expect(codes.has('631')).toBe(false);
    expect(codes.has('161')).toBe(false);
  });

  it('balances Báo cáo tình hình tài chính B01-DN (Mã 280 === Mã 440) both before and after closing', () => {
    const b01Before = computeBalanceSheetB01(accounts, vouchers);
    expect(b01Before.isBalanced).toBe(true);
    expect(b01Before.totalAssets).toBe(b01Before.totalEquityAndLiabilities);
    expect(b01Before.hasUnclosedPL).toBe(true);

    // Post closing entry and verify B01 still balances with zero unclosed P&L
    const closing = generateClosingLines(accounts, vouchers);
    expect(closing.lines.length).toBeGreaterThan(0);

    const closingVoucher: Voucher = {
      id: 'v-kc-test',
      voucherNo: 'KC0001',
      voucherType: 'CLOSING',
      date: '2026-01-31',
      postedDate: '2026-01-31',
      description: 'Kết chuyển lãi lỗ tháng 01/2026',
      status: 'POSTED',
      createdAt: '2026-01-31T23:00:00Z',
      lines: closing.lines,
    };

    const b01After = computeBalanceSheetB01(accounts, [...vouchers, closingVoucher]);
    expect(b01After.isBalanced).toBe(true);
    expect(b01After.hasUnclosedPL).toBe(false);
    expect(b01After.totalAssets).toBe(b01After.totalEquityAndLiabilities);
  });

  it('computes B02-DN net profit accurately and matches closing entry netProfit', () => {
    const b02 = computeIncomeStatementB02(accounts, vouchers);
    const closing = generateClosingLines(accounts, vouchers);
    expect(b02.netProfit).toBe(closing.netProfit);
    expect(b02.totalRevenue).toBeGreaterThan(500_000_000);
  });

  it('reconciles B03-DN closing cash with Trial Balance cash (111 + 112 + 113)', () => {
    const b03 = computeCashFlowB03(accounts, vouchers);
    const tb = computeTrialBalance(accounts, vouchers);
    const tbCash = tb.rows
      .filter((r) => ['111', '112', '113'].includes(r.code))
      .reduce((s, r) => s + (r.closingDebit - r.closingCredit), 0);
    expect(b03.closingCash).toBe(tbCash);
  });

  it('computes General Ledger, Partner Debt, and Inventory Summary accurately', () => {
    const gl112 = computeGeneralLedger('112', accounts, vouchers);
    expect(gl112.entries.length).toBeGreaterThan(0);
    expect(gl112.openingDebit).toBe(1_450_000_000);

    const debt131 = computePartnerDebt(partners, vouchers, '131');
    expect(debt131.length).toBe(3);

    const inv = computeInventorySummary(inventory, vouchers, 'BQGQ');
    const dell = inv.find((r) => r.item.code === 'LAP-DELL14')!;
    expect(dell.openingQty).toBe(20);
    expect(dell.inQty).toBe(15);
    expect(dell.outQty).toBe(12);
    expect(dell.closingQty).toBe(23);
  });

  it('calculates Vietnam PIT & Payroll correctly', () => {
    expect(calculateVietnamPIT(0)).toBe(0);
    expect(calculateVietnamPIT(5_000_000)).toBe(250_000);
    expect(calculateVietnamPIT(10_000_000)).toBe(750_000);

    const director = partners.find((p) => p.code === 'NV001')!;
    const row = buildPayrollRow(director, 22, 22);
    expect(row.grossSalary).toBe(32_000_000);
    expect(row.bhxhEmp).toBe(2_240_000);
    expect(row.netSalary).toBeLessThan(row.grossSalary);
  });

  it('grades practice exercises accurately regardless of line order', () => {
    const ex6 = PRACTICE_EXERCISES.find((e) => e.code === 'BT06')!;
    const reversed = [...ex6.expectedEntries].reverse();
    const res = gradePracticeSubmission(ex6, reversed);
    expect(res.passed).toBe(true);
    expect(res.score).toBe(100);

    const wrong = gradePracticeSubmission(ex6, [
      { debitAccount: '131', creditAccount: '5111', amount: 100_000_000 },
    ]);
    expect(wrong.passed).toBe(false);
    expect(wrong.score).toBe(0);
  });
});
