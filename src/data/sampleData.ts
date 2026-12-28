import type {
  Account,
  BankAccount,
  CompanyInfo,
  FixedAsset,
  InventoryItem,
  Partner,
  PayrollSheet,
  Voucher,
} from '../types/accounting';
import { createTT99Accounts } from './tt99Accounts';
import { buildPayrollRow } from '../engine/accountingEngine';
import { db } from '../db/database';

export function createSampleCompany(): CompanyInfo {
  return {
    id: 'default-company',
    name: 'CÔNG TY TNHH THƯƠNG MẠI & CÔNG NGHỆ MINH ANH',
    taxCode: '0109876543',
    address: 'Tầng 8, Tòa nhà Cầu Giấy Center, 110 Cầu Giấy, Hà Nội',
    director: 'Nguyễn Minh Tuấn',
    chiefAccountant: 'Trần Thu Hà',
    preparer: 'Lê Hoàng Nam',
    fiscalYear: 2026,
    standard: 'TT99/2025/TT-BTC',
    costingMethod: 'BQGQ',
    vatMethod: 'KHAU_TRU',
    currency: 'VND',
  };
}

export function createSampleAccounts(): Account[] {
  const accounts = createTT99Accounts();
  const openingMap: Record<string, { d?: number; c?: number }> = {
    '1111': { d: 320_000_000 },
    '1121': { d: 1_450_000_000 },
    '1281': { d: 500_000_000 },
    '131': { d: 280_000_000 },
    '1561': { d: 650_000_000 },
    '2112': { d: 480_000_000 },
    '2113': { d: 720_000_000 },
    '242': { d: 60_000_000 },
    // Tổng Dư Nợ đầu kỳ = 4,460,000,000
    '2141': { c: 180_000_000 },
    '331': { c: 310_000_000 },
    '33311': { c: 45_000_000 },
    '3411': { c: 400_000_000 },
    '4111': { c: 3_000_000_000 },
    '4211': { c: 525_000_000 },
    // Tổng Dư Có đầu kỳ = 4,460,000,000
  };

  return accounts.map((acc) => {
    const o = openingMap[acc.code];
    return o ? { ...acc, openingDebit: o.d ?? 0, openingCredit: o.c ?? 0 } : acc;
  });
}

export function createSamplePartners(): Partner[] {
  return [
    {
      id: 'kh-01',
      code: 'KH001',
      name: 'Công ty CP Giải pháp Số Sao Việt',
      type: 'CUSTOMER',
      taxCode: '0108123456',
      address: '25 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội',
      phone: '024-3911-2233',
      openingReceivable: 180_000_000,
    },
    {
      id: 'kh-02',
      code: 'KH002',
      name: 'Công ty TNHH Thương mại Hoàng Gia',
      type: 'CUSTOMER',
      taxCode: '0312456789',
      address: '88 Nguyễn Huệ, Quận 1, TP. HCM',
      phone: '028-3822-9988',
      openingReceivable: 100_000_000,
    },
    {
      id: 'kh-03',
      code: 'KH003',
      name: 'Trường Đại học Công nghệ Phương Đông',
      type: 'CUSTOMER',
      taxCode: '0105566778',
      address: '171 Trung Kính, Cầu Giấy, Hà Nội',
      phone: '024-3784-5566',
      openingReceivable: 0,
    },
    {
      id: 'ncc-01',
      code: 'NCC001',
      name: 'Công ty TNHH Phân phối FPT Synnex',
      type: 'SUPPLIER',
      taxCode: '0101234999',
      address: '10 Phạm Văn Bạch, Cầu Giấy, Hà Nội',
      phone: '024-7300-8888',
      bankAccount: '0011009988776',
      bankName: 'Vietcombank',
      openingPayable: 210_000_000,
    },
    {
      id: 'ncc-02',
      code: 'NCC002',
      name: 'Công ty CP Thiết bị Văn phòng Digiworld',
      type: 'SUPPLIER',
      taxCode: '0302861742',
      address: '201 Cách Mạng Tháng 8, Quận 3, TP. HCM',
      phone: '028-3929-0059',
      bankAccount: '1903344556677',
      bankName: 'Techcombank',
      openingPayable: 100_000_000,
    },
    {
      id: 'ncc-03',
      code: 'NCC003',
      name: 'Công ty Điện lực Cầu Giấy & Viễn thông VNPT',
      type: 'SUPPLIER',
      taxCode: '0100101112',
      address: 'Quận Cầu Giấy, Hà Nội',
      openingPayable: 0,
    },
    {
      id: 'nv-01',
      code: 'NV001',
      name: 'Nguyễn Minh Tuấn',
      type: 'EMPLOYEE',
      department: 'Ban Giám đốc',
      position: 'Giám đốc',
      baseSalary: 28_000_000,
      allowance: 4_000_000,
      dependents: 2,
    },
    {
      id: 'nv-02',
      code: 'NV002',
      name: 'Trần Thu Hà',
      type: 'EMPLOYEE',
      department: 'Phòng Kế toán',
      position: 'Kế toán trưởng',
      baseSalary: 20_000_000,
      allowance: 2_500_000,
      dependents: 1,
    },
    {
      id: 'nv-03',
      code: 'NV003',
      name: 'Phạm Quốc Bảo',
      type: 'EMPLOYEE',
      department: 'Phòng Kinh doanh',
      position: 'Trưởng nhóm Kinh doanh',
      baseSalary: 16_000_000,
      allowance: 3_000_000,
      dependents: 1,
    },
    {
      id: 'nv-04',
      code: 'NV004',
      name: 'Lê Thị Mai Anh',
      type: 'EMPLOYEE',
      department: 'Phòng Kinh doanh',
      position: 'Chuyên viên Kinh doanh',
      baseSalary: 12_000_000,
      allowance: 1_500_000,
      dependents: 0,
    },
    {
      id: 'nv-05',
      code: 'NV005',
      name: 'Đỗ Văn Hùng',
      type: 'EMPLOYEE',
      department: 'Hành chính - Kho vận',
      position: 'Nhân viên Kho & Giao vận',
      baseSalary: 10_000_000,
      allowance: 1_200_000,
      dependents: 0,
    },
  ];
}

export function createSampleBankAccounts(): BankAccount[] {
  return [
    {
      id: 'bank-vcb',
      accountNumber: '0451000488999',
      bankName: 'Vietcombank (VCB)',
      branch: 'Chi nhánh Thành Công - Hà Nội',
      currency: 'VND',
      glAccount: '1121',
    },
    {
      id: 'bank-tcb',
      accountNumber: '19036888999011',
      bankName: 'Techcombank (TCB)',
      branch: 'Chi nhánh Cầu Giấy',
      currency: 'VND',
      glAccount: '1121',
    },
  ];
}

export function createSampleInventory(): InventoryItem[] {
  return [
    {
      id: 'hh-01',
      code: 'LAP-DELL14',
      name: 'Laptop Dell Latitude 5440 i5/16GB/512GB',
      unit: 'Chiếc',
      category: 'GOODS',
      warehouseCode: 'KHO_CHINH',
      accountCode: '1561',
      revenueAccount: '5111',
      cogsAccount: '632',
      purchasePrice: 18_000_000,
      salePrice: 23_500_000,
      vatRate: 10,
      openingQty: 20,
      openingValue: 360_000_000,
    },
    {
      id: 'hh-02',
      code: 'MON-LG27',
      name: 'Màn hình LG UltraFine 27 inch 4K',
      unit: 'Chiếc',
      category: 'GOODS',
      warehouseCode: 'KHO_CHINH',
      accountCode: '1561',
      revenueAccount: '5111',
      cogsAccount: '632',
      purchasePrice: 6_500_000,
      salePrice: 8_900_000,
      vatRate: 10,
      openingQty: 20,
      openingValue: 130_000_000,
    },
    {
      id: 'hh-03',
      code: 'PRN-CANON',
      name: 'Máy in Laser Canon LBP 2900',
      unit: 'Chiếc',
      category: 'GOODS',
      warehouseCode: 'KHO_CHINH',
      accountCode: '1561',
      revenueAccount: '5111',
      cogsAccount: '632',
      purchasePrice: 3_200_000,
      salePrice: 4_500_000,
      vatRate: 10,
      openingQty: 25,
      openingValue: 80_000_000,
    },
    {
      id: 'hh-04',
      code: 'NET-ARUBA',
      name: 'Bộ phát Wi-Fi Doanh nghiệp Aruba Instant On',
      unit: 'Bộ',
      category: 'GOODS',
      warehouseCode: 'KHO_CHINH',
      accountCode: '1561',
      revenueAccount: '5111',
      cogsAccount: '632',
      purchasePrice: 4_000_000,
      salePrice: 5_800_000,
      vatRate: 10,
      openingQty: 20,
      openingValue: 80_000_000,
    },
    {
      id: 'dv-01',
      code: 'DV-TRIENGKHAI',
      name: 'Dịch vụ triển khai hạ tầng mạng & bảo trì IT',
      unit: 'Gói',
      category: 'SERVICE',
      warehouseCode: 'KHO_CHINH',
      accountCode: '154',
      revenueAccount: '5113',
      cogsAccount: '632',
      purchasePrice: 0,
      salePrice: 25_000_000,
      vatRate: 8,
      openingQty: 0,
      openingValue: 0,
    },
  ];
  // Opening inventory value = 360 + 130 + 80 + 80 = 650,000,000 -> matches TK 1561 exactly!
}

export function createSampleFixedAssets(): FixedAsset[] {
  return [
    {
      id: 'fa-01',
      code: 'TSCD-001',
      name: 'Hệ thống Máy chủ Dell PowerEdge R750 & Tủ Rack',
      kind: 'TSCD',
      department: 'Phòng Quản lý & IT',
      acquisitionDate: '2025-01-01',
      originalCost: 480_000_000,
      usefulLifeMonths: 60,
      accumulatedOpening: 96_000_000,
      assetAccount: '2112',
      depreciationAccount: '2141',
      expenseAccount: '6424',
      postedMonths: ['2026-01'],
      status: 'ACTIVE',
    },
    {
      id: 'fa-02',
      code: 'TSCD-002',
      name: 'Xe ô tô bán tải Ford Ranger giao hàng',
      kind: 'TSCD',
      department: 'Phòng Kinh doanh',
      acquisitionDate: '2025-03-01',
      originalCost: 720_000_000,
      usefulLifeMonths: 72,
      accumulatedOpening: 84_000_000,
      assetAccount: '2113',
      depreciationAccount: '2141',
      expenseAccount: '6414',
      postedMonths: ['2026-01'],
      status: 'ACTIVE',
    },
    {
      id: 'ccdc-01',
      code: 'CCDC-001',
      name: 'Bộ nội thất văn phòng & máy chiếu phòng họp',
      kind: 'CCDC',
      department: 'Phòng Quản lý',
      acquisitionDate: '2025-10-01',
      originalCost: 60_000_000,
      usefulLifeMonths: 24,
      accumulatedOpening: 0,
      assetAccount: '242',
      depreciationAccount: '242',
      expenseAccount: '6423',
      postedMonths: ['2026-01'],
      status: 'ACTIVE',
    },
  ];
}

export function createSamplePayrollSheets(partners: Partner[]): PayrollSheet[] {
  const employees = partners.filter((p) => p.type === 'EMPLOYEE');
  const rows = employees.map((e) => buildPayrollRow(e, 22, 22));
  return [
    {
      id: 'pr-2026-01',
      month: '2026-01',
      createdAt: '2026-01-31T09:00:00Z',
      posted: true,
      voucherId: 'v-tl-0001',
      rows,
    },
  ];
}

export function createSampleVouchers(payrollSheets: PayrollSheet[]): Voucher[] {
  const janPayroll = payrollSheets[0];
  const salesRows = janPayroll.rows.filter((r) => r.expenseAccount === '6411');
  const adminRows = janPayroll.rows.filter((r) => r.expenseAccount === '6421');
  const salesGross = salesRows.reduce((s, r) => s + r.grossSalary, 0);
  const adminGross = adminRows.reduce((s, r) => s + r.grossSalary, 0);
  const sumCo = (rows: typeof janPayroll.rows) => ({
    bhxh: rows.reduce((s, r) => s + r.bhxhCo, 0),
    bhyt: rows.reduce((s, r) => s + r.bhytCo, 0),
    bhtn: rows.reduce((s, r) => s + r.bhtnCo, 0),
    kpcd: rows.reduce((s, r) => s + r.kpcdCo, 0),
  });
  const adminCo = sumCo(adminRows);
  const salesCo = sumCo(salesRows);
  const empBhxh = janPayroll.rows.reduce((s, r) => s + r.bhxhEmp, 0);
  const empBhyt = janPayroll.rows.reduce((s, r) => s + r.bhytEmp, 0);
  const empBhtn = janPayroll.rows.reduce((s, r) => s + r.bhtnEmp, 0);
  const empPit = janPayroll.rows.reduce((s, r) => s + r.pitTax, 0);
  const totalNet = janPayroll.rows.reduce((s, r) => s + r.netSalary, 0);

  return [
    {
      id: 'v-bn-0001',
      voucherNo: 'BN0001',
      voucherType: 'BANK_PAYMENT',
      date: '2026-01-05',
      postedDate: '2026-01-05',
      description: 'Nộp thuế GTGT kỳ trước vào NSNN và gia hạn phí chữ ký số năm 2026',
      bankAccountId: 'bank-vcb',
      status: 'POSTED',
      createdAt: '2026-01-05T08:30:00Z',
      lines: [
        {
          id: 'l-bn1-1',
          description: 'Chi phí gia hạn chữ ký số & phần mềm hóa đơn điện tử 2026',
          debitAccount: '6427',
          creditAccount: '1121',
          amount: 2_000_000,
        },
        {
          id: 'l-bn1-3',
          description: 'Nộp thuế GTGT còn phải nộp kỳ trước vào NSNN',
          debitAccount: '33311',
          creditAccount: '1121',
          amount: 45_000_000,
        },
      ],
    },
    {
      id: 'v-mh-0001',
      voucherNo: 'MH0001',
      voucherType: 'PURCHASE',
      date: '2026-01-08',
      postedDate: '2026-01-08',
      description: 'Mua 15 Laptop Dell Latitude 5440 nhập kho (chưa thanh toán NCC FPT Synnex)',
      partnerId: 'ncc-01',
      partnerName: 'Công ty TNHH Phân phối FPT Synnex',
      status: 'POSTED',
      createdAt: '2026-01-08T09:15:00Z',
      invoice: {
        invoiceNo: '00001452',
        invoiceSeries: '1C26TFP',
        invoiceDate: '2026-01-08',
        taxCode: '0101234999',
        partnerName: 'Công ty TNHH Phân phối FPT Synnex',
        vatRate: 10,
        goodsAmount: 277_500_000,
        vatAmount: 27_750_000,
        direction: 'IN',
      },
      lines: [
        {
          id: 'l-mh1-1',
          description: 'Nhập kho 15 chiếc Laptop Dell Latitude 5440 (18.5tr/chiếc)',
          debitAccount: '1561',
          creditAccount: '331',
          amount: 277_500_000,
          partnerId: 'ncc-01',
          inventoryItemId: 'hh-01',
          quantity: 15,
          unitPrice: 18_500_000,
          warehouseCode: 'KHO_CHINH',
          inventoryDirection: 'IN',
        },
        {
          id: 'l-mh1-2',
          description: 'Thuế GTGT đầu vào 10% (HĐ 00001452)',
          debitAccount: '1331',
          creditAccount: '331',
          amount: 27_750_000,
          partnerId: 'ncc-01',
        },
      ],
    },
    {
      id: 'v-bh-0001',
      voucherNo: 'BH0001',
      voucherType: 'SALE',
      date: '2026-01-12',
      postedDate: '2026-01-12',
      description: 'Bán 12 Laptop Dell & 10 Màn hình LG cho Công ty CP Giải pháp Số Sao Việt',
      partnerId: 'kh-01',
      partnerName: 'Công ty CP Giải pháp Số Sao Việt',
      status: 'POSTED',
      createdAt: '2026-01-12T10:20:00Z',
      invoice: {
        invoiceNo: '00000001',
        invoiceSeries: '1C26TMA',
        invoiceDate: '2026-01-12',
        taxCode: '0108123456',
        partnerName: 'Công ty CP Giải pháp Số Sao Việt',
        vatRate: 10,
        goodsAmount: 371_000_000,
        vatAmount: 37_100_000,
        direction: 'OUT',
      },
      lines: [
        {
          id: 'l-bh1-1',
          description: 'Doanh thu bán 12 Laptop Dell (23.5tr) + 10 Màn hình LG (8.9tr)',
          debitAccount: '131',
          creditAccount: '5111',
          amount: 371_000_000,
          partnerId: 'kh-01',
        },
        {
          id: 'l-bh1-2',
          description: 'Thuế GTGT đầu ra 10% (HĐ 00000001)',
          debitAccount: '131',
          creditAccount: '33311',
          amount: 37_100_000,
          partnerId: 'kh-01',
        },
        {
          id: 'l-bh1-3',
          description: 'Giá vốn xuất kho 12 Laptop Dell Latitude 5440',
          debitAccount: '632',
          creditAccount: '1561',
          amount: 218_571_429,
          inventoryItemId: 'hh-01',
          quantity: 12,
          unitPrice: 18_214_286,
          warehouseCode: 'KHO_CHINH',
          inventoryDirection: 'OUT',
        },
        {
          id: 'l-bh1-4',
          description: 'Giá vốn xuất kho 10 Màn hình LG UltraFine 27"',
          debitAccount: '632',
          creditAccount: '1561',
          amount: 65_000_000,
          inventoryItemId: 'hh-02',
          quantity: 10,
          unitPrice: 6_500_000,
          warehouseCode: 'KHO_CHINH',
          inventoryDirection: 'OUT',
        },
      ],
    },
    {
      id: 'v-bc-0001',
      voucherNo: 'BC0001',
      voucherType: 'BANK_RECEIPT',
      date: '2026-01-15',
      postedDate: '2026-01-15',
      description: 'Thu tiền công nợ của Công ty CP Giải pháp Số Sao Việt qua Vietcombank',
      partnerId: 'kh-01',
      partnerName: 'Công ty CP Giải pháp Số Sao Việt',
      bankAccountId: 'bank-vcb',
      status: 'POSTED',
      createdAt: '2026-01-15T14:00:00Z',
      lines: [
        {
          id: 'l-bc1-1',
          description: 'Khách hàng Sao Việt chuyển khoản thanh toán công nợ',
          debitAccount: '1121',
          creditAccount: '131',
          amount: 350_000_000,
          partnerId: 'kh-01',
        },
      ],
    },
    {
      id: 'v-pc-0001',
      voucherNo: 'PC0001',
      voucherType: 'CASH_PAYMENT',
      date: '2026-01-18',
      postedDate: '2026-01-18',
      description: 'Chi tiền mặt thanh toán tiền điện, nước, internet văn phòng tháng 01/2026',
      partnerId: 'ncc-03',
      partnerName: 'Công ty Điện lực Cầu Giấy & Viễn thông VNPT',
      status: 'POSTED',
      createdAt: '2026-01-18T11:10:00Z',
      invoice: {
        invoiceNo: '00088120',
        invoiceSeries: '1C26TEV',
        invoiceDate: '2026-01-18',
        taxCode: '0100101112',
        partnerName: 'Công ty Điện lực Cầu Giấy & Viễn thông VNPT',
        vatRate: 8,
        goodsAmount: 12_000_000,
        vatAmount: 960_000,
        direction: 'IN',
      },
      lines: [
        {
          id: 'l-pc1-1',
          description: 'Chi phí dịch vụ mua ngoài (điện, nước, internet) phòng QL',
          debitAccount: '6427',
          creditAccount: '1111',
          amount: 12_000_000,
        },
        {
          id: 'l-pc1-2',
          description: 'Thuế GTGT đầu vào 8% hóa đơn điện nước',
          debitAccount: '1331',
          creditAccount: '1111',
          amount: 960_000,
        },
      ],
    },
    {
      id: 'v-bn-0002',
      voucherNo: 'BN0002',
      voucherType: 'BANK_PAYMENT',
      date: '2026-01-20',
      postedDate: '2026-01-20',
      description: 'Chuyển khoản trả nợ nhà cung cấp FPT Synnex',
      partnerId: 'ncc-01',
      partnerName: 'Công ty TNHH Phân phối FPT Synnex',
      bankAccountId: 'bank-vcb',
      status: 'POSTED',
      createdAt: '2026-01-20T15:30:00Z',
      lines: [
        {
          id: 'l-bn2-1',
          description: 'Thanh toán một phần công nợ cho FPT Synnex',
          debitAccount: '331',
          creditAccount: '1121',
          amount: 250_000_000,
          partnerId: 'ncc-01',
        },
      ],
    },
    {
      id: 'v-bh-0002',
      voucherNo: 'BH0002',
      voucherType: 'SALE',
      date: '2026-01-22',
      postedDate: '2026-01-22',
      description: 'Bán 10 Máy in Canon, 8 Bộ phát Wi-Fi & 2 gói dịch vụ IT cho ĐH Phương Đông',
      partnerId: 'kh-03',
      partnerName: 'Trường Đại học Công nghệ Phương Đông',
      status: 'POSTED',
      createdAt: '2026-01-22T16:00:00Z',
      invoice: {
        invoiceNo: '00000002',
        invoiceSeries: '1C26TMA',
        invoiceDate: '2026-01-22',
        taxCode: '0105566778',
        partnerName: 'Trường Đại học Công nghệ Phương Đông',
        vatRate: 10,
        goodsAmount: 141_400_000,
        vatAmount: 13_140_000,
        direction: 'OUT',
      },
      lines: [
        {
          id: 'l-bh2-1',
          description: 'Doanh thu bán 10 Máy in Canon + 8 Bộ Wi-Fi Aruba (VAT 10%)',
          debitAccount: '131',
          creditAccount: '5111',
          amount: 91_400_000,
          partnerId: 'kh-03',
        },
        {
          id: 'l-bh2-2',
          description: 'Doanh thu cung cấp 2 gói dịch vụ triển khai hạ tầng IT (VAT 8%)',
          debitAccount: '131',
          creditAccount: '5113',
          amount: 50_000_000,
          partnerId: 'kh-03',
        },
        {
          id: 'l-bh2-3',
          description: 'Thuế GTGT đầu ra (9,14tr HH 10% + 4tr DV 8% — HĐ 00000002)',
          debitAccount: '131',
          creditAccount: '33311',
          amount: 13_140_000,
          partnerId: 'kh-03',
        },
        {
          id: 'l-bh2-4',
          description: 'Giá vốn xuất kho 10 Máy in Canon LBP 2900',
          debitAccount: '632',
          creditAccount: '1561',
          amount: 32_000_000,
          inventoryItemId: 'hh-03',
          quantity: 10,
          unitPrice: 3_200_000,
          warehouseCode: 'KHO_CHINH',
          inventoryDirection: 'OUT',
        },
        {
          id: 'l-bh2-5',
          description: 'Giá vốn xuất kho 8 Bộ Wi-Fi Aruba Instant On',
          debitAccount: '632',
          creditAccount: '1561',
          amount: 32_000_000,
          inventoryItemId: 'hh-04',
          quantity: 8,
          unitPrice: 4_000_000,
          warehouseCode: 'KHO_CHINH',
          inventoryDirection: 'OUT',
        },
      ],
    },
    {
      id: 'v-pt-0001',
      voucherNo: 'PT0001',
      voucherType: 'CASH_RECEIPT',
      date: '2026-01-25',
      postedDate: '2026-01-25',
      description: 'Thu tiền mặt khách hàng Hoàng Gia thanh toán công nợ cũ',
      partnerId: 'kh-02',
      partnerName: 'Công ty TNHH Thương mại Hoàng Gia',
      status: 'POSTED',
      createdAt: '2026-01-25T09:00:00Z',
      lines: [
        {
          id: 'l-pt1-1',
          description: 'Thu tiền mặt thanh toán công nợ Công ty Hoàng Gia',
          debitAccount: '1111',
          creditAccount: '131',
          amount: 45_000_000,
          partnerId: 'kh-02',
        },
      ],
    },
    {
      id: 'v-nvk-0001',
      voucherNo: 'NVK0001',
      voucherType: 'GENERAL',
      date: '2026-01-26',
      postedDate: '2026-01-26',
      description: '[Nghiệp vụ TT99] Công bố chia lợi nhuận 2025 cho chủ sở hữu (TK 332) & nâng cấp hệ thống máy chủ (TK 2414)',
      status: 'POSTED',
      createdAt: '2026-01-26T11:00:00Z',
      lines: [
        {
          id: 'l-nvk1-1',
          description: 'Phân phối lợi nhuận năm trước phải trả CSH theo TK 332 (Mới TT99)',
          debitAccount: '4211',
          creditAccount: '332',
          amount: 100_000_000,
        },
        {
          id: 'l-nvk1-2',
          description: 'Chi phí nâng cấp hệ thống máy chủ ghi nhận TK 2414 (Mới TT99)',
          debitAccount: '2414',
          creditAccount: '1121',
          amount: 35_000_000,
        },
      ],
    },
    {
      id: 'v-kh-0001',
      voucherNo: 'KH0001',
      voucherType: 'DEPRECIATION',
      date: '2026-01-31',
      postedDate: '2026-01-31',
      description: 'Trích khấu hao TSCĐ và phân bổ CCDC tháng 01/2026',
      status: 'POSTED',
      createdAt: '2026-01-31T16:30:00Z',
      lines: [
        {
          id: 'l-kh1-1',
          description: 'Khấu hao Máy chủ Dell PowerEdge R750 (tháng 01/2026)',
          debitAccount: '6424',
          creditAccount: '2141',
          amount: 8_000_000,
        },
        {
          id: 'l-kh1-2',
          description: 'Khấu hao Xe ô tô giao hàng Ford Ranger (tháng 01/2026)',
          debitAccount: '6414',
          creditAccount: '2141',
          amount: 10_000_000,
        },
        {
          id: 'l-kh1-3',
          description: 'Phân bổ CCDC Nội thất văn phòng & máy chiếu (tháng 01/2026)',
          debitAccount: '6423',
          creditAccount: '242',
          amount: 2_500_000,
        },
      ],
    },
    {
      id: 'v-tl-0001',
      voucherNo: 'TL0001',
      voucherType: 'PAYROLL',
      date: '2026-01-31',
      postedDate: '2026-01-31',
      description: 'Hạch toán bảng lương, trích BHXH/BHYT/BHTN/KPCĐ & thuế TNCN tháng 01/2026',
      status: 'POSTED',
      createdAt: '2026-01-31T17:00:00Z',
      lines: [
        {
          id: 'l-tl1-1',
          description: 'Chi phí lương bộ phận Quản lý & Kế toán tháng 01/2026',
          debitAccount: '6421',
          creditAccount: '334',
          amount: adminGross,
        },
        {
          id: 'l-tl1-2',
          description: 'Chi phí lương bộ phận Kinh doanh tháng 01/2026',
          debitAccount: '6411',
          creditAccount: '334',
          amount: salesGross,
        },
        {
          id: 'l-tl1-3',
          description: 'BHXH (17.5%) DN đóng — Bộ phận Quản lý',
          debitAccount: '6421',
          creditAccount: '3383',
          amount: adminCo.bhxh,
        },
        {
          id: 'l-tl1-4',
          description: 'BHYT (3%) DN đóng — Bộ phận Quản lý',
          debitAccount: '6421',
          creditAccount: '3384',
          amount: adminCo.bhyt,
        },
        {
          id: 'l-tl1-5',
          description: 'BHTN (1%) DN đóng — Bộ phận Quản lý',
          debitAccount: '6421',
          creditAccount: '3386',
          amount: adminCo.bhtn,
        },
        {
          id: 'l-tl1-6',
          description: 'KPCĐ (2%) DN đóng — Bộ phận Quản lý',
          debitAccount: '6421',
          creditAccount: '3382',
          amount: adminCo.kpcd,
        },
        {
          id: 'l-tl1-3s',
          description: 'BHXH (17.5%) DN đóng — Bộ phận Kinh doanh',
          debitAccount: '6411',
          creditAccount: '3383',
          amount: salesCo.bhxh,
        },
        {
          id: 'l-tl1-4s',
          description: 'BHYT (3%) DN đóng — Bộ phận Kinh doanh',
          debitAccount: '6411',
          creditAccount: '3384',
          amount: salesCo.bhyt,
        },
        {
          id: 'l-tl1-5s',
          description: 'BHTN (1%) DN đóng — Bộ phận Kinh doanh',
          debitAccount: '6411',
          creditAccount: '3386',
          amount: salesCo.bhtn,
        },
        {
          id: 'l-tl1-6s',
          description: 'KPCĐ (2%) DN đóng — Bộ phận Kinh doanh',
          debitAccount: '6411',
          creditAccount: '3382',
          amount: salesCo.kpcd,
        },
        {
          id: 'l-tl1-7',
          description: 'Khấu trừ BHXH (8%) vào lương NLĐ',
          debitAccount: '334',
          creditAccount: '3383',
          amount: empBhxh,
        },
        {
          id: 'l-tl1-8',
          description: 'Khấu trừ BHYT (1.5%) vào lương NLĐ',
          debitAccount: '334',
          creditAccount: '3384',
          amount: empBhyt,
        },
        {
          id: 'l-tl1-9',
          description: 'Khấu trừ BHTN (1%) vào lương NLĐ',
          debitAccount: '334',
          creditAccount: '3386',
          amount: empBhtn,
        },
        {
          id: 'l-tl1-10',
          description: 'Khấu trừ Thuế TNCN vào lương NLĐ',
          debitAccount: '334',
          creditAccount: '3335',
          amount: empPit,
        },
        {
          id: 'l-tl1-11',
          description: 'Chuyển khoản thanh toán lương thực lĩnh tháng 01/2026',
          debitAccount: '334',
          creditAccount: '1121',
          amount: totalNet,
        },
      ],
    },
    {
      id: 'v-bc-0002',
      voucherNo: 'BC0002',
      voucherType: 'BANK_RECEIPT',
      date: '2026-01-31',
      postedDate: '2026-01-31',
      description: 'Nhận lãi tiền gửi không kỳ hạn Vietcombank tháng 01/2026',
      bankAccountId: 'bank-vcb',
      status: 'POSTED',
      createdAt: '2026-01-31T17:15:00Z',
      lines: [
        {
          id: 'l-bc2-1',
          description: 'Lãi tiền gửi không kỳ hạn tháng 01/2026',
          debitAccount: '1121',
          creditAccount: '515',
          amount: 1_850_000,
        },
      ],
    },
  ];
}

export async function seedSampleDatabase(): Promise<void> {
  const company = createSampleCompany();
  const accounts = createSampleAccounts();
  const partners = createSamplePartners();
  const bankAccounts = createSampleBankAccounts();
  const inventoryItems = createSampleInventory();
  const fixedAssets = createSampleFixedAssets();
  const payrollSheets = createSamplePayrollSheets(partners);
  const vouchers = createSampleVouchers(payrollSheets);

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
      ]);

      await db.company.put(company);
      await db.accounts.bulkPut(accounts);
      await db.partners.bulkPut(partners);
      await db.bankAccounts.bulkPut(bankAccounts);
      await db.inventoryItems.bulkPut(inventoryItems);
      await db.fixedAssets.bulkPut(fixedAssets);
      await db.payrollSheets.bulkPut(payrollSheets);
      await db.vouchers.bulkPut(vouchers);
    }
  );
}

export async function createBlankDatabase(companyName = 'CÔNG TY TNHH THỰC HÀNH KẾ TOÁN MỚI'): Promise<void> {
  const company: CompanyInfo = {
    id: 'default-company',
    name: companyName,
    taxCode: '0100000000',
    address: 'Việt Nam',
    director: '',
    chiefAccountant: '',
    preparer: '',
    fiscalYear: 2026,
    standard: 'TT99/2025/TT-BTC',
    costingMethod: 'BQGQ',
    vatMethod: 'KHAU_TRU',
    currency: 'VND',
  };
  const accounts = createTT99Accounts();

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

      await db.company.put(company);
      await db.accounts.bulkPut(accounts);
    }
  );
}

let initPromise: Promise<void> | null = null;

export async function ensureDatabaseInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
          void navigator.storage.persist().catch(() => {});
        }
        const count = await db.company.count();
        if (count === 0) {
          await seedSampleDatabase();
        }
      } finally {
        initPromise = null;
      }
    })();
  }
  return initPromise;
}
