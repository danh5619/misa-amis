import type {
  BankAccount,
  InventoryItem,
  Partner,
  UrgentPace,
  UrgentTaskCategory,
  UrgentTaskDefinition,
  UrgentTaskPriority,
} from '../types/accounting';
import { formatVND, generateId } from '../utils/format';

export const URGENT_PACE_CONFIG: Record<
  UrgentPace,
  { label: string; desc: string; minSec: number; maxSec: number }
> = {
  NHE: {
    label: 'Vừa phải (90–160s/việc)',
    desc: '~12–18 việc ngẫu nhiên / ngày 30 phút',
    minSec: 90,
    maxSec: 160,
  },
  THUC_CHIEN: {
    label: 'Thực chiến (45–105s/việc)',
    desc: '~20–30 việc ngẫu nhiên / ngày 30 phút',
    minSec: 45,
    maxSec: 105,
  },
  CAO_DIEM: {
    label: 'Cao điểm cuối tháng (25–60s/việc)',
    desc: '~35–55 việc ngẫu nhiên / ngày 30 phút',
    minSec: 25,
    maxSec: 60,
  },
};

export const URGENT_CATEGORY_LABELS: Record<UrgentTaskCategory, { label: string; color: string }> = {
  TAM_UNG: { label: 'Tạm ứng', color: 'bg-amber-100 text-amber-800' },
  RUT_TIEN: { label: 'Rút tiền NH', color: 'bg-emerald-100 text-emerald-800' },
  NOP_TIEN: { label: 'Nộp tiền NH / Nội bộ', color: 'bg-teal-100 text-teal-800' },
  CHI_NCC: { label: 'Chi trả / Mua hàng NCC', color: 'bg-orange-100 text-orange-800' },
  THU_KH: { label: 'Thu tiền KH', color: 'bg-blue-100 text-blue-800' },
  CHI_PHI: { label: 'Chi phí TM-DV', color: 'bg-rose-100 text-rose-800' },
  QUYET_TOAN: { label: 'Quyết toán TU', color: 'bg-purple-100 text-purple-800' },
  BAN_HANG: { label: 'Bán hàng / Kho / DV', color: 'bg-indigo-100 text-indigo-800' },
  NOP_THUE: { label: 'Thuế / BHXH / Cổ tức', color: 'bg-yellow-100 text-yellow-800' },
};

/**
 * Tính ngày làm việc giả lập cho Ngày thứ N (bắt đầu từ Thứ Hai 02/02/2026, tự bỏ qua Thứ 7 & Chủ Nhật).
 */
export function getWorkDateForSimDay(dayNumber: number): string {
  const safeDay = Math.max(1, Math.floor(dayNumber));
  const d = new Date(Date.UTC(2026, 1, 2)); // 2026-02-02 (Monday)
  let added = 1;
  while (added < safeDay) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      added += 1;
    }
  }
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const WEEKDAY_VN = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export function getSimDayTitle(dayNumber: number): string {
  const iso = getWorkDateForSimDay(dayNumber);
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = WEEKDAY_VN[dt.getUTCDay()] ?? '';
  return `Ngày ${dayNumber} (${wd} — ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y})`;
}

export function getRandomNextDelaySec(pace: UrgentPace): number {
  const cfg = URGENT_PACE_CONFIG[pace] ?? URGENT_PACE_CONFIG.THUC_CHIEN;
  return Math.floor(cfg.minSec + Math.random() * (cfg.maxSec - cfg.minSec + 1));
}

export interface GeneratorContext {
  dayNumber: number;
  stepOrder: number;
  virtualTime: string;
  triggerMinute: number;
  partners: Partner[];
  inventoryItems: InventoryItem[];
  bankAccounts: BankAccount[];
  recentArchetypes?: string[];
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

function randMillions(minM: number, maxM: number, stepM = 1): number {
  const steps = Math.max(1, Math.floor((maxM - minM) / stepM));
  return (minM + randInt(0, steps) * stepM) * 1_000_000;
}

function randInvoiceNo(): string {
  return String(randInt(1012, 9985)).padStart(7, '0');
}

const FALLBACK_CUSTOMERS = [
  { id: undefined, code: 'KH001', name: 'Công ty TNHH Công nghệ Việt Phát' },
  { id: undefined, code: 'KH002', name: 'Công ty CP Thương mại Hoàng Gia' },
  { id: undefined, code: 'KH003', name: 'Hệ thống Siêu thị Điện máy Sao Việt' },
  { id: undefined, code: 'KH004', name: 'Công ty TNHH Giải pháp Số Nam Á' },
];

const FALLBACK_SUPPLIERS = [
  { id: undefined, code: 'NCC001', name: 'Công ty TNHH Phân phối FPT Synnex' },
  { id: undefined, code: 'NCC002', name: 'Công ty CP Công nghệ Digiworld' },
  { id: undefined, code: 'NCC003', name: 'Công ty TNHH Văn phòng phẩm Hồng Hà' },
  { id: undefined, code: 'NCC004', name: 'Công ty TNHH Logistics Giao Hàng Nhanh' },
];

const FALLBACK_EMPLOYEES = [
  { id: undefined, code: 'NV002', name: 'Trần Thị Thu Hà' },
  { id: undefined, code: 'NV003', name: 'Lê Minh Quân' },
  { id: undefined, code: 'NV004', name: 'Phạm Hoàng Nam' },
  { id: undefined, code: 'NV005', name: 'Võ Thị Thanh Thảo' },
  { id: undefined, code: 'NV006', name: 'Đặng Quốc Bảo' },
];

const FALLBACK_GOODS = [
  { code: 'LAP-DELL14', name: 'Laptop Dell Latitude 5440', unit: 'Chiếc', purchasePrice: 18_000_000, salePrice: 23_500_000, vatRate: 10 },
  { code: 'MON-LG27', name: 'Màn hình LG UltraFine 27"', unit: 'Chiếc', purchasePrice: 6_200_000, salePrice: 8_500_000, vatRate: 10 },
  { code: 'PRT-HP404', name: 'Máy in Laser HP Pro M404dn', unit: 'Chiếc', purchasePrice: 4_800_000, salePrice: 6_500_000, vatRate: 10 },
  { code: 'SW-CISCO24', name: 'Switch mạng Cisco 24 Port', unit: 'Bộ', purchasePrice: 5_500_000, salePrice: 7_800_000, vatRate: 10 },
];

const FALLBACK_BANKS = [
  { bankName: 'Vietcombank', accountNumber: '0071001234567' },
  { bankName: 'Techcombank', accountNumber: '19036888999011' },
  { bankName: 'BIDV', accountNumber: '21510002468135' },
];

const SENDERS = {
  director: { sender: 'Nguyễn Minh Anh', senderRole: 'Giám đốc' },
  chiefAcc: { sender: 'Trần Thu Hương', senderRole: 'Kế toán trưởng' },
  cashier: { sender: 'Nguyễn Ngọc Linh', senderRole: 'Thủ quỹ' },
  salesLead: { sender: 'Lê Minh Quân', senderRole: 'Trưởng phòng Kinh doanh' },
  purchasing: { sender: 'Phạm Hoàng Nam', senderRole: 'Chuyên viên Mua hàng' },
  warehouse: { sender: 'Đỗ Tuấn Kiệt', senderRole: 'Thủ kho' },
  hrAdmin: { sender: 'Võ Thị Thanh Thảo', senderRole: 'Hành chính – Nhân sự' },
  techLead: { sender: 'Đặng Quốc Bảo', senderRole: 'Trưởng nhóm Triển khai DV' },
};

type ArchetypeBuilder = (ctx: GeneratorContext) => Omit<
  UrgentTaskDefinition,
  'id' | 'code' | 'archetype' | 'dayNumber' | 'stepOrder' | 'workDate' | 'virtualTime' | 'triggerMinute'
>;

function getCustomer(ctx: GeneratorContext) {
  const list = ctx.partners.filter((p) => p.type === 'CUSTOMER' || p.type === 'BOTH');
  return list.length > 0 ? pick(list) : pick(FALLBACK_CUSTOMERS);
}

function getSupplier(ctx: GeneratorContext) {
  const list = ctx.partners.filter((p) => p.type === 'SUPPLIER' || p.type === 'BOTH');
  return list.length > 0 ? pick(list) : pick(FALLBACK_SUPPLIERS);
}

function getEmployee(ctx: GeneratorContext) {
  const list = ctx.partners.filter((p) => p.type === 'EMPLOYEE');
  return list.length > 0 ? pick(list) : pick(FALLBACK_EMPLOYEES);
}

function getGoodItem(ctx: GeneratorContext) {
  const list = ctx.inventoryItems.filter(
    (i) => i.accountCode === '1561' && i.purchasePrice > 0 && i.salePrice > 0
  );
  return list.length > 0 ? pick(list) : pick(FALLBACK_GOODS);
}

function getBanks(ctx: GeneratorContext) {
  const list = ctx.bankAccounts.length >= 2 ? ctx.bankAccounts : FALLBACK_BANKS;
  const b1 = pick(list);
  const others = list.filter((b) => b.bankName !== b1.bankName);
  const b2 = others.length > 0 ? pick(others) : FALLBACK_BANKS[1];
  return { b1, b2 };
}

/**
 * 26 dạng nghiệp vụ Thương mại & Dịch vụ chuẩn Thông tư 99/2025/TT-BTC
 * sinh ngẫu nhiên đối tượng, mặt hàng, số lượng, số tiền, thuế suất, số hóa đơn.
 */
const ARCHETYPES: Record<string, ArchetypeBuilder> = {
  // 1. Rút TGNH về nhập quỹ TM
  RUT_TIEN_NH: (ctx) => {
    const { b1 } = getBanks(ctx);
    const amount = randMillions(30, 150, 10);
    return {
      ...SENDERS.cashier,
      title: `Rút tiền gửi ${b1.bankName} về nhập quỹ tiền mặt`,
      message: `Quỹ tiền mặt đang cạn để chi các khoản phát sinh trong ngày. Em lập Phiếu thu rút ${formatVND(amount)} đ từ tài khoản không kỳ hạn ${b1.bankName} (${b1.accountNumber}) về nhập quỹ tiền mặt gấp nhé!`,
      priority: 'KHAN_CAP',
      category: 'RUT_TIEN',
      suggestedVoucherType: 'CASH_RECEIPT',
      amount,
      hint: `Phiếu thu (PT): Nợ TK 1111 / Có TK 1121 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '1111', creditAccount: '1121', amount, note: 'Rút TGNH về nhập quỹ' },
      ],
    };
  },

  // 2. Nộp tiền mặt vào NH
  NOP_TIEN_NH: (ctx) => {
    const { b1 } = getBanks(ctx);
    const amount = randMillions(40, 200, 10);
    return {
      ...SENDERS.cashier,
      title: `Nộp tiền mặt dư quỹ vào tài khoản ${b1.bankName}`,
      message: `Cuối phiên tồn quỹ tiền mặt vượt định mức an toàn. Em lập Phiếu chi nộp ${formatVND(amount)} đ tiền mặt vào tài khoản không kỳ hạn ${b1.bankName} để chuẩn bị thanh toán cho NCC nhé.`,
      priority: 'GAP',
      category: 'NOP_TIEN',
      suggestedVoucherType: 'CASH_PAYMENT',
      amount,
      hint: `Phiếu chi (PC): Nợ TK 1121 / Có TK 1111 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '1121', creditAccount: '1111', amount, note: 'Nộp tiền mặt vào NH' },
      ],
    };
  },

  // 3. Chuyển tiền nội bộ giữa 2 TK NH (Triệt tiêu = 0)
  CHUYEN_NOI_BO_NH: (ctx) => {
    const { b1, b2 } = getBanks(ctx);
    const amount = randMillions(50, 250, 25);
    return {
      ...SENDERS.chiefAcc,
      title: `Chuyển tiền nội bộ từ ${b1.bankName} sang ${b2.bankName} (triệt tiêu TK 1121)`,
      message: `Để gom thanh khoản thanh toán lô hàng mới, em chuyển nội bộ ${formatVND(amount)} đ từ TK ${b1.bankName} sang TK ${b2.bankName}. Chú ý Nợ 1121 / Có 1121 sẽ tự triệt tiêu số dư tổng trên TK 1121 bằng 0!`,
      priority: 'BINH_THUONG',
      category: 'NOP_TIEN',
      suggestedVoucherType: 'BANK_PAYMENT',
      amount,
      hint: `Báo Nợ / NVK: Nợ TK 1121 / Có TK 1121 — ${formatVND(amount)} đ (tác động ròng trên 1121 = 0).`,
      expectedEntries: [
        { debitAccount: '1121', creditAccount: '1121', amount, note: 'Chuyển tiền nội bộ ngân hàng' },
      ],
    };
  },

  // 4. Tạm ứng tiền mặt đi công tác
  TAM_UNG_TIEN_MAT: (ctx) => {
    const emp = getEmployee(ctx);
    const amount = randMillions(8, 25, 1);
    const city = pick(['Đà Nẵng', 'Hà Nội', 'Cần Thơ', 'Hải Phòng', 'Nha Trang', 'Bình Dương']);
    return {
      ...SENDERS.salesLead,
      title: `Chi tạm ứng tiền mặt cho ${emp.name} đi công tác ${city}`,
      message: `Giám đốc vừa duyệt Giấy đề nghị tạm ứng cho nhân viên ${emp.name} (${emp.code}) đi công tác gặp khách hàng tại ${city}. Em lập Phiếu chi tạm ứng ${formatVND(amount)} đ tiền mặt ngay để kịp ra sân bay!`,
      priority: 'KHAN_CAP',
      category: 'TAM_UNG',
      suggestedVoucherType: 'CASH_PAYMENT',
      partnerId: emp.id,
      amount,
      hint: `Phiếu chi (PC), chọn đối tượng ${emp.name}: Nợ TK 141 / Có TK 1111 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '141', creditAccount: '1111', amount, note: 'Tạm ứng công tác tiền mặt' },
      ],
    };
  },

  // 5. Tạm ứng chuyển khoản
  TAM_UNG_CHUYEN_KHOAN: (ctx) => {
    const emp = getEmployee(ctx);
    const amount = randMillions(10, 35, 2);
    const reason = pick([
      'triển khai dự án tại khách hàng tỉnh',
      'mua vật tư thi công & chi phí lưu trú công tác',
      'tổ chức hội thảo giới thiệu sản phẩm mới',
    ]);
    return {
      ...SENDERS.techLead,
      title: `Chuyển khoản tạm ứng cho ${emp.name} (${emp.code})`,
      message: `Nhân viên ${emp.name} đang ở xa cần tạm ứng chuyển khoản ${formatVND(amount)} đ để ${reason}. Em làm Ủy nhiệm chi chuyển ngay từ TK ngân hàng và theo dõi công nợ TK 141 giúp anh nhé!`,
      priority: 'GAP',
      category: 'TAM_UNG',
      suggestedVoucherType: 'BANK_PAYMENT',
      partnerId: emp.id,
      amount,
      hint: `Chi tiền gửi (BN), chọn đối tượng ${emp.name}: Nợ TK 141 / Có TK 1121 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '141', creditAccount: '1121', amount, note: 'Tạm ứng qua chuyển khoản' },
      ],
    };
  },

  // 6. Quyết toán tạm ứng CÙNG KỲ (có hoàn ứng tiền mặt)
  QTTU_CUNG_KY_HOAN_UNG: (ctx) => {
    const emp = getEmployee(ctx);
    const advance = randMillions(15, 25, 5);
    const invoiceNet = randMillions(6, 10, 1);
    const vatRate = pick([8, 10]);
    const vatAmt = Math.round((invoiceNet * vatRate) / 100);
    const billAmt = randInt(10, 25) * 100_000;
    const totalSpent = invoiceNet + vatAmt + billAmt;
    const refund = advance - totalSpent;
    const expAcc = pick(['6417', '6427']);
    const dept = expAcc === '6417' ? 'Bán hàng (TK 6417)' : 'Quản lý DN (TK 6427)';
    const invNo = randInvoiceNo();

    return {
      ...SENDERS.chiefAcc,
      title: `Quyết toán tạm ứng CÙNG KỲ + Hoàn ứng — ${emp.name}`,
      message: `Nhân viên ${emp.name} (${emp.code}) vừa đi công tác về (đã tạm ứng ${formatVND(advance)} đ), nộp đầy đủ chứng từ bộ phận ${dept}: (1) Hóa đơn GTGT số ${invNo} vé máy bay + khách sạn giá chưa thuế ${formatVND(invoiceNet)} đ (VAT ${vatRate}% = ${formatVND(vatAmt)} đ), (2) Bill taxi & ăn uống ${formatVND(billAmt)} đ (không VAT). Tổng chi ${formatVND(totalSpent)} đ, nhân viên nộp tiền mặt hoàn ứng ${formatVND(refund)} đ. Em lập Quyết toán tạm ứng (Cùng kỳ) và Ghi sổ ngay!`,
      priority: 'KHAN_CAP',
      category: 'QUYET_TOAN',
      suggestedVoucherType: 'ADVANCE_SETTLEMENT',
      requiresAdvanceSettlementModal: true,
      partnerId: emp.id,
      amount: advance,
      hint: `Chọn Quyết toán CÙNG KỲ: Nợ ${expAcc} (${formatVND(invoiceNet + billAmt)} đ), Nợ 1331 (${formatVND(vatAmt)} đ) / Có 141 (${formatVND(totalSpent)} đ) + Hoàn ứng Nợ 1111 / Có 141 (${formatVND(refund)} đ).`,
      expectedEntries: [
        { debitAccount: expAcc, creditAccount: '141', amount: invoiceNet + billAmt, note: 'Chi phí công tác (HĐ + Bill)' },
        { debitAccount: '1331', creditAccount: '141', amount: vatAmt, note: `VAT ${vatRate}% HĐ công tác` },
        { debitAccount: '1111', creditAccount: '141', amount: refund, note: 'Nhân viên hoàn ứng tiền mặt' },
      ],
    };
  },

  // 7. Quyết toán tạm ứng CÙNG KỲ (chi vượt tạm ứng -> công ty chi bổ sung)
  QTTU_CUNG_KY_CHI_THEM: (ctx) => {
    const emp = getEmployee(ctx);
    const advance = 10_000_000;
    const invoiceNet = randMillions(10, 13, 1);
    const vatRate = 10;
    const vatAmt = Math.round((invoiceNet * vatRate) / 100);
    const billAmt = randInt(8, 18) * 100_000;
    const totalSpent = invoiceNet + vatAmt + billAmt;
    const extraPay = totalSpent - advance;
    const invNo = randInvoiceNo();

    return {
      ...SENDERS.hrAdmin,
      title: `Quyết toán tạm ứng CÙNG KỲ (Chi bổ sung) — ${emp.name}`,
      message: `${emp.name} (${emp.code}) tạm ứng ${formatVND(advance)} đ nhưng thực chi công tác vượt mức (đã có Sếp phê duyệt): HĐ GTGT số ${invNo} giá chưa thuế ${formatVND(invoiceNet)} đ (VAT 10% = ${formatVND(vatAmt)} đ) + Bill tiếp khách/đi lại ${formatVND(billAmt)} đ (chi phí bán hàng TK 6417). Tổng chi ${formatVND(totalSpent)} đ → Công ty chi tiền mặt thanh toán thêm ${formatVND(extraPay)} đ cho nhân viên!`,
      priority: 'GAP',
      category: 'QUYET_TOAN',
      suggestedVoucherType: 'ADVANCE_SETTLEMENT',
      requiresAdvanceSettlementModal: true,
      partnerId: emp.id,
      amount: totalSpent,
      hint: `Quyết toán CÙNG KỲ: Nợ 6417 (${formatVND(invoiceNet + billAmt)} đ), Nợ 1331 (${formatVND(vatAmt)} đ) / Có 141 + Chi thêm cho NV: Nợ 141 / Có 1111 (${formatVND(extraPay)} đ).`,
      expectedEntries: [
        { debitAccount: '6417', creditAccount: '141', amount: invoiceNet + billAmt, note: 'Chi phí công tác' },
        { debitAccount: '1331', creditAccount: '141', amount: vatAmt, note: 'Thuế GTGT 10%' },
        { debitAccount: '141', creditAccount: '1111', amount: extraPay, note: 'Chi bổ sung cho nhân viên' },
      ],
    };
  },

  // 8. Chi phí công tác KHÁC KỲ — Bước 1 (Trích trước 335 cuối kỳ)
  QTTU_KHAC_KY_B1_TRICH_TRUOC: (ctx) => {
    const emp = getEmployee(ctx);
    const estAmt = randInt(55, 135) * 100_000;
    const expAcc = pick(['6417', '6427']);
    return {
      ...SENDERS.chiefAcc,
      title: `Trích trước chi phí công tác KHÁC KỲ (Bước 1 — TK 335) — ${emp.name}`,
      message: `Cuối kỳ ${emp.name} (${emp.code}) đã hoàn thành chuyến công tác và gửi Bill/Bảng kê tạm tính ${formatVND(estAmt)} đ (bộ phận ${expAcc === '6417' ? 'Bán hàng 6417' : 'QLDN 6427'}), nhưng khách sạn & hãng bay sang tháng sau mới xuất Hóa đơn GTGT. Em hạch toán KHÁC KỲ — Bước 1 (Trích trước vào TK 335) để ghi nhận đúng kỳ chi phí nhé!`,
      priority: 'GAP',
      category: 'QUYET_TOAN',
      suggestedVoucherType: 'ADVANCE_SETTLEMENT',
      requiresAdvanceSettlementModal: true,
      partnerId: emp.id,
      amount: estAmt,
      hint: `Mở Quyết toán tạm ứng → Chọn KHÁC KỲ Bước 1 (Trích trước cuối kỳ N): Nợ TK ${expAcc} / Có TK 335 — ${formatVND(estAmt)} đ.`,
      expectedEntries: [
        { debitAccount: expAcc, creditAccount: '335', amount: estAmt, note: 'Trích trước chi phí công tác chưa có HĐ' },
      ],
    };
  },

  // 9. Chi phí công tác KHÁC KỲ — Bước 2 (Kỳ sau HĐ về, bù trừ 335 + hoàn ứng)
  QTTU_KHAC_KY_B2_QUYET_TOAN: (ctx) => {
    const emp = getEmployee(ctx);
    const advance = 15_000_000;
    const priorAccrued = randInt(75, 95) * 100_000;
    const extraDiff = randInt(4, 12) * 100_000;
    const actualNet = priorAccrued + extraDiff;
    const vatAmt = Math.round(actualNet * 0.08);
    const totalActual = actualNet + vatAmt;
    const refund = advance - totalActual;
    const invNo = randInvoiceNo();

    return {
      ...SENDERS.chiefAcc,
      title: `Quyết toán công tác KHÁC KỲ (Bước 2 — Bù trừ 335) — ${emp.name}`,
      message: `Hóa đơn GTGT số ${invNo} chuyến công tác kỳ trước của ${emp.name} (${emp.code}) vừa về! Kỳ trước đã tạm ứng ${formatVND(advance)} đ và trích trước vào TK 335 số tiền ${formatVND(priorAccrued)} đ. Nay HĐ GTGT thực tế ghi giá chưa thuế ${formatVND(actualNet)} đ (chênh lệch tăng ${formatVND(extraDiff)} đ đưa vào TK 6417), thuế GTGT 8% = ${formatVND(vatAmt)} đ (tổng ${formatVND(totalActual)} đ). Nhân viên hoàn ứng tiền mặt ${formatVND(refund)} đ. Em quyết toán Bước 2 & ghi sổ nhé!`,
      priority: 'KHAN_CAP',
      category: 'QUYET_TOAN',
      suggestedVoucherType: 'ADVANCE_SETTLEMENT',
      requiresAdvanceSettlementModal: true,
      partnerId: emp.id,
      amount: advance,
      hint: `KHÁC KỲ Bước 2: Nợ 335 (${formatVND(priorAccrued)} đ), Nợ 6417 (${formatVND(extraDiff)} đ), Nợ 1331 (${formatVND(vatAmt)} đ) / Có 141 + Hoàn ứng Nợ 1111 / Có 141 (${formatVND(refund)} đ).`,
      expectedEntries: [
        { debitAccount: '335', creditAccount: '141', amount: priorAccrued, note: 'Bù trừ chi phí đã trích trước kỳ trước' },
        { debitAccount: '6417', creditAccount: '141', amount: extraDiff, note: 'Chênh lệch tăng so với trích trước' },
        { debitAccount: '1331', creditAccount: '141', amount: vatAmt, note: 'Thuế GTGT 8% khi HĐ về' },
        { debitAccount: '1111', creditAccount: '141', amount: refund, note: 'Hoàn ứng phần thừa tiền mặt' },
      ],
    };
  },

  // 10. Mua hàng hóa nhập kho chưa trả tiền NCC (kèm HĐ GTGT)
  MUA_HANG_NHAP_KHO: (ctx) => {
    const sup = getSupplier(ctx);
    const item = getGoodItem(ctx);
    const qty = randInt(3, 15);
    const netAmt = qty * item.purchasePrice;
    const vatRate = item.vatRate || 10;
    const vatAmt = Math.round((netAmt * vatRate) / 100);
    const total = netAmt + vatAmt;
    const invNo = randInvoiceNo();

    return {
      ...SENDERS.purchasing,
      title: `Nhập kho ${qty} ${item.unit} ${item.name} từ ${sup.name}`,
      message: `Lô hàng ${qty} ${item.unit} ${item.name} (đơn giá chưa VAT ${formatVND(item.purchasePrice)} đ) từ ${sup.name} vừa về kho kèm HĐ GTGT số ${invNo} (VAT ${vatRate}% = ${formatVND(vatAmt)} đ), công nợ trả sau 30 ngày. Em lập Chứng từ mua hàng nhập kho ngay nhé!`,
      priority: 'GAP',
      category: 'CHI_NCC',
      suggestedVoucherType: 'PURCHASE',
      partnerId: sup.id,
      amount: total,
      hint: `Chứng từ mua hàng (MH), chọn NCC ${sup.name}, kèm HĐ ${invNo}: Nợ 1561 (${formatVND(netAmt)} đ), Nợ 1331 (${formatVND(vatAmt)} đ) / Có 331 (${formatVND(total)} đ).`,
      expectedEntries: [
        { debitAccount: '1561', creditAccount: '331', amount: netAmt, note: `Nhập kho ${qty} ${item.code}` },
        { debitAccount: '1331', creditAccount: '331', amount: vatAmt, note: `Thuế GTGT ${vatRate}%` },
      ],
    };
  },

  // 11. Mua hàng hóa + Chi phí vận chuyển mua hàng (TK 1562)
  MUA_HANG_CO_CHI_PHI_1562: (ctx) => {
    const sup = getSupplier(ctx);
    const item = getGoodItem(ctx);
    const qty = randInt(4, 12);
    const goodsAmt = qty * item.purchasePrice;
    const freightAmt = randInt(15, 45) * 100_000;
    const vatAmt = Math.round((goodsAmt + freightAmt) * 0.1);
    const total = goodsAmt + freightAmt + vatAmt;
    const invNo = randInvoiceNo();

    return {
      ...SENDERS.warehouse,
      title: `Nhập kho hàng hóa + Chi phí vận chuyển mua hàng (TK 1562)`,
      message: `Kho vừa nhận ${qty} ${item.unit} ${item.name} của ${sup.name} (giá hàng chưa VAT ${formatVND(goodsAmt)} đ) và chi phí bốc xếp/vận chuyển mua hàng tính vào giá gốc ${formatVND(freightAmt)} đ (HĐ số ${invNo}, VAT 10% chung = ${formatVND(vatAmt)} đ), chưa thanh toán NCC. Em hạch toán tách rõ 1561 và 1562 nhé!`,
      priority: 'GAP',
      category: 'CHI_NCC',
      suggestedVoucherType: 'PURCHASE',
      partnerId: sup.id,
      amount: total,
      hint: `Chứng từ mua hàng (MH): Nợ 1561 (${formatVND(goodsAmt)} đ), Nợ 1562 (${formatVND(freightAmt)} đ), Nợ 1331 (${formatVND(vatAmt)} đ) / Có 331 (${formatVND(total)} đ).`,
      expectedEntries: [
        { debitAccount: '1561', creditAccount: '331', amount: goodsAmt, note: 'Giá mua hàng hóa' },
        { debitAccount: '1562', creditAccount: '331', amount: freightAmt, note: 'Chi phí vận chuyển mua hàng' },
        { debitAccount: '1331', creditAccount: '331', amount: vatAmt, note: 'Thuế GTGT 10%' },
      ],
    };
  },

  // 12. Thanh toán công nợ NCC qua chuyển khoản
  TRA_NO_NCC_CK: (ctx) => {
    const sup = getSupplier(ctx);
    const { b1 } = getBanks(ctx);
    const amount = randMillions(35, 180, 5);
    return {
      ...SENDERS.director,
      title: `Chuyển khoản thanh toán công nợ cho ${sup.name}`,
      message: `Đến hạn thanh toán công nợ cho ${sup.name} (${sup.code}) rồi, bên họ đang giục để xuất tiếp lô hàng tuần này. Em lập Báo Nợ chuyển khoản ${formatVND(amount)} đ từ ${b1.bankName} trả nợ ngay nhé!`,
      priority: 'KHAN_CAP',
      category: 'CHI_NCC',
      suggestedVoucherType: 'BANK_PAYMENT',
      partnerId: sup.id,
      amount,
      hint: `Chi tiền gửi (BN), chọn NCC ${sup.name}: Nợ TK 331 / Có TK 1121 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '331', creditAccount: '1121', amount, note: `Thanh toán nợ ${sup.code}` },
      ],
    };
  },

  // 13. Thanh toán công nợ NCC bằng tiền mặt (đơn hàng nhỏ < 20tr)
  TRA_NO_NCC_TM: (ctx) => {
    const sup = getSupplier(ctx);
    const amount = randMillions(5, 18, 1);
    return {
      ...SENDERS.purchasing,
      title: `Chi tiền mặt thanh toán đơn hàng nhỏ cho ${sup.name}`,
      message: `Nhân viên giao hàng bên ${sup.name} đang ngồi chờ thu tiền mặt thanh toán công nợ đơn hàng trị giá ${formatVND(amount)} đ (dưới 20 triệu). Em xuất Phiếu chi tiền mặt thanh toán cho họ nhé!`,
      priority: 'GAP',
      category: 'CHI_NCC',
      suggestedVoucherType: 'CASH_PAYMENT',
      partnerId: sup.id,
      amount,
      hint: `Phiếu chi (PC), chọn NCC ${sup.name}: Nợ TK 331 / Có TK 1111 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '331', creditAccount: '1111', amount, note: `Trả nợ tiền mặt ${sup.code}` },
      ],
    };
  },

  // 14. Ứng trước tiền hàng cho NCC (331 dư Nợ)
  UNG_TRUOC_NCC: (ctx) => {
    const sup = getSupplier(ctx);
    const amount = randMillions(40, 120, 10);
    return {
      ...SENDERS.purchasing,
      title: `Chuyển khoản đặt cọc / ứng trước tiền hàng cho ${sup.name}`,
      message: `${sup.name} yêu cầu đặt cọc trước ${formatVND(amount)} đ để giữ hàng khuyến mãi cho đợt giao tới. Em chuyển khoản ứng trước cho NCC (ghi Nợ TK 331) ngay trong hôm nay giúp anh nhé!`,
      priority: 'GAP',
      category: 'CHI_NCC',
      suggestedVoucherType: 'BANK_PAYMENT',
      partnerId: sup.id,
      amount,
      hint: `Chi tiền gửi (BN), chọn NCC ${sup.name}: Nợ TK 331 / Có TK 1121 — ${formatVND(amount)} đ (phản ánh khoản Trả trước cho người bán).`,
      expectedEntries: [
        { debitAccount: '331', creditAccount: '1121', amount, note: 'Ứng trước tiền hàng cho NCC' },
      ],
    };
  },

  // 15. Bán hàng B2B ghi công nợ KH (131) + Giá vốn xuất kho
  BAN_HANG_CONG_NO: (ctx) => {
    const cus = getCustomer(ctx);
    const item = getGoodItem(ctx);
    const qty = randInt(2, 10);
    const revAmt = qty * item.salePrice;
    const vatRate = item.vatRate || 10;
    const vatAmt = Math.round((revAmt * vatRate) / 100);
    const total = revAmt + vatAmt;
    const cogsAmt = qty * item.purchasePrice;
    const invNo = randInvoiceNo();

    return {
      ...SENDERS.salesLead,
      title: `Xuất bán ${qty} ${item.unit} ${item.name} cho ${cus.name} (Công nợ)`,
      message: `Kinh doanh vừa chốt giao ${qty} ${item.unit} ${item.name} cho ${cus.name}, đơn giá bán chưa VAT ${formatVND(item.salePrice)} đ (HĐ đầu ra số ${invNo}, VAT ${vatRate}% = ${formatVND(vatAmt)} đ), khách thanh toán sau 15 ngày. Giá vốn xuất kho ${formatVND(item.purchasePrice)} đ/${item.unit} (tổng giá vốn ${formatVND(cogsAmt)} đ). Em lập Chứng từ bán hàng + ghi nhận giá vốn ngay!`,
      priority: 'KHAN_CAP',
      category: 'BAN_HANG',
      suggestedVoucherType: 'SALE',
      partnerId: cus.id,
      amount: total,
      hint: `Chứng từ bán hàng (BH), chọn KH ${cus.name}: Nợ 131 / Có 5111 (${formatVND(revAmt)} đ), Có 33311 (${formatVND(vatAmt)} đ) + Giá vốn Nợ 632 / Có 1561 (${formatVND(cogsAmt)} đ).`,
      expectedEntries: [
        { debitAccount: '131', creditAccount: '5111', amount: revAmt, note: 'Doanh thu bán hàng hóa' },
        { debitAccount: '131', creditAccount: '33311', amount: vatAmt, note: `VAT đầu ra ${vatRate}%` },
        { debitAccount: '632', creditAccount: '1561', amount: cogsAmt, note: 'Giá vốn hàng xuất bán' },
      ],
    };
  },

  // 16. Bán hàng thu tiền ngay qua chuyển khoản + Giá vốn
  BAN_HANG_THU_TIEN_NGAY: (ctx) => {
    const cus = getCustomer(ctx);
    const item = getGoodItem(ctx);
    const qty = randInt(1, 6);
    const revAmt = qty * item.salePrice;
    const vatRate = item.vatRate || 10;
    const vatAmt = Math.round((revAmt * vatRate) / 100);
    const total = revAmt + vatAmt;
    const cogsAmt = qty * item.purchasePrice;
    const invNo = randInvoiceNo();
    const isCash = total < 19_000_000;
    const cashAcc = isCash ? '1111' : '1121';
    const methodLabel = isCash ? 'tiền mặt tại quầy' : 'chuyển khoản ngân hàng';

    return {
      ...SENDERS.salesLead,
      title: `Bán ${qty} ${item.unit} ${item.name} thu ${methodLabel} ngay`,
      message: `${cus.name} mua ${qty} ${item.unit} ${item.name} (đơn giá chưa VAT ${formatVND(item.salePrice)} đ, HĐ số ${invNo}, VAT ${vatRate}% = ${formatVND(vatAmt)} đ) và đã thanh toán đủ ${formatVND(total)} đ bằng ${methodLabel}. Giá vốn xuất kho ${formatVND(cogsAmt)} đ. Em xuất hóa đơn & hạch toán bán hàng ngay nhé!`,
      priority: 'GAP',
      category: 'BAN_HANG',
      suggestedVoucherType: 'SALE',
      partnerId: cus.id,
      amount: total,
      hint: `Chứng từ bán hàng (BH): Nợ ${cashAcc} / Có 5111 (${formatVND(revAmt)} đ), Có 33311 (${formatVND(vatAmt)} đ) + Giá vốn Nợ 632 / Có 1561 (${formatVND(cogsAmt)} đ).`,
      expectedEntries: [
        { debitAccount: cashAcc, creditAccount: '5111', amount: revAmt, note: 'Doanh thu bán hàng thu ngay' },
        { debitAccount: cashAcc, creditAccount: '33311', amount: vatAmt, note: `Thuế GTGT đầu ra ${vatRate}%` },
        { debitAccount: '632', creditAccount: '1561', amount: cogsAmt, note: 'Giá vốn hàng xuất bán' },
      ],
    };
  },

  // 17. Doanh thu cung cấp dịch vụ (TK 5113)
  DOANH_THU_DICH_VU: (ctx) => {
    const cus = getCustomer(ctx);
    const revAmt = randMillions(20, 90, 5);
    const vatRate = pick([8, 10]);
    const vatAmt = Math.round((revAmt * vatRate) / 100);
    const total = revAmt + vatAmt;
    const invNo = randInvoiceNo();
    const svcName = pick([
      'Dịch vụ triển khai & cài đặt hệ thống ERP',
      'Dịch vụ bảo trì hạ tầng CNTT định kỳ quý',
      'Dịch vụ tư vấn chuyển đổi số doanh nghiệp',
      'Gói đào tạo vận hành phần mềm & hỗ trợ kỹ thuật',
    ]);
    const paidNow = Math.random() > 0.5;
    const debitAcc = paidNow ? '1121' : '131';

    return {
      ...SENDERS.techLead,
      title: `Nghiệm thu & xuất HĐ ${svcName} — ${cus.name}`,
      message: `Khách hàng ${cus.name} vừa ký Biên bản nghiệm thu "${svcName}" trị giá chưa thuế ${formatVND(revAmt)} đ (HĐ số ${invNo}, VAT ${vatRate}% = ${formatVND(vatAmt)} đ, tổng ${formatVND(total)} đ). Khách ${paidNow ? 'đã chuyển khoản thanh toán ngay' : 'ghi công nợ thanh toán trong 15 ngày'}. Em hạch toán doanh thu dịch vụ (TK 5113) ngay nhé!`,
      priority: 'GAP',
      category: 'BAN_HANG',
      suggestedVoucherType: 'SALE',
      partnerId: cus.id,
      amount: total,
      hint: `Chứng từ bán hàng (BH): Nợ ${debitAcc} / Có TK 5113 (${formatVND(revAmt)} đ), Có TK 33311 (${formatVND(vatAmt)} đ).`,
      expectedEntries: [
        { debitAccount: debitAcc, creditAccount: '5113', amount: revAmt, note: 'Doanh thu cung cấp dịch vụ' },
        { debitAccount: debitAcc, creditAccount: '33311', amount: vatAmt, note: `Thuế GTGT ${vatRate}%` },
      ],
    };
  },

  // 18. Kết chuyển giá vốn dịch vụ (154 -> 632)
  KET_CHUYEN_GIA_VON_DV: () => {
    const amount = randMillions(12, 48, 2);
    return {
      ...SENDERS.chiefAcc,
      title: `Kết chuyển giá vốn dự án dịch vụ đã nghiệm thu (TK 154 → 632)`,
      message: `Chi phí nhân công và công cụ triển khai dự án dịch vụ vừa nghiệm thu đang treo trên TK 154 là ${formatVND(amount)} đ. Em lập Chứng từ nghiệp vụ khác kết chuyển sang Giá vốn dịch vụ (TK 632) để khớp doanh thu nhé!`,
      priority: 'BINH_THUONG',
      category: 'BAN_HANG',
      suggestedVoucherType: 'GENERAL',
      amount,
      hint: `Chứng từ nghiệp vụ khác (NVK): Nợ TK 632 / Có TK 154 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '632', creditAccount: '154', amount, note: 'Kết chuyển giá vốn dịch vụ' },
      ],
    };
  },

  // 19. Xuất kho hàng hóa làm quà tặng / khuyến mãi bán hàng
  XUAT_KHO_KHUYEN_MAI: (ctx) => {
    const item = getGoodItem(ctx);
    const qty = randInt(1, 3);
    const amount = qty * item.purchasePrice;
    return {
      ...SENDERS.warehouse,
      title: `Xuất kho ${qty} ${item.unit} ${item.name} làm quà tặng hội nghị KH`,
      message: `Phòng Kinh doanh đã có phiếu duyệt xuất kho ${qty} ${item.unit} ${item.name} (giá vốn ${formatVND(item.purchasePrice)} đ/${item.unit}, tổng ${formatVND(amount)} đ) làm quà tặng khuyến mãi tri ân khách hàng VIP. Em lập Phiếu xuất kho đưa vào Chi phí bán hàng khác (TK 6418) nhé!`,
      priority: 'BINH_THUONG',
      category: 'BAN_HANG',
      suggestedVoucherType: 'INVENTORY_OUT',
      amount,
      hint: `Phiếu xuất kho (XK): Nợ TK 6418 / Có TK 1561 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '6418', creditAccount: '1561', amount, note: 'Xuất kho hàng hóa khuyến mãi' },
      ],
    };
  },

  // 20. Thu hồi công nợ Khách hàng qua NH / TM
  THU_NO_KHACH_HANG: (ctx) => {
    const cus = getCustomer(ctx);
    const { b1 } = getBanks(ctx);
    const amount = randMillions(25, 160, 5);
    const isCash = amount <= 15_000_000;
    return {
      ...SENDERS.cashier,
      title: `Khách hàng ${cus.name} thanh toán công nợ (${isCash ? 'TM' : b1.bankName})`,
      message: `${isCash ? 'Nhân viên bên' : `Tài khoản ${b1.bankName} vừa báo Có từ`} ${cus.name} (${cus.code}) thanh toán công nợ số tiền ${formatVND(amount)} đ. Em lập chứng từ thu tiền và cấn trừ công nợ TK 131 ngay để cập nhật số dư nhé!`,
      priority: 'GAP',
      category: 'THU_KH',
      suggestedVoucherType: isCash ? 'CASH_RECEIPT' : 'BANK_RECEIPT',
      partnerId: cus.id,
      amount,
      hint: `${isCash ? 'Phiếu thu (PT)' : 'Báo Có (BC)'}, chọn KH ${cus.name}: Nợ TK ${isCash ? '1111' : '1121'} / Có TK 131 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: isCash ? '1111' : '1121', creditAccount: '131', amount, note: `Thu nợ ${cus.code}` },
      ],
    };
  },

  // 21. Khách hàng ứng trước theo hợp đồng (131 dư Có)
  KHACH_UNG_TRUOC: (ctx) => {
    const cus = getCustomer(ctx);
    const { b1 } = getBanks(ctx);
    const amount = randMillions(30, 100, 10);
    return {
      ...SENDERS.salesLead,
      title: `Nhận tiền đặt cọc hợp đồng từ ${cus.name}`,
      message: `${cus.name} vừa chuyển khoản đặt cọc 30% giá trị hợp đồng số tiền ${formatVND(amount)} đ vào TK ${b1.bankName} (chưa giao hàng). Em lập Báo Có ghi nhận khoản Người mua trả tiền trước trên TK 131 nhé!`,
      priority: 'BINH_THUONG',
      category: 'THU_KH',
      suggestedVoucherType: 'BANK_RECEIPT',
      partnerId: cus.id,
      amount,
      hint: `Thu tiền gửi (BC), chọn KH ${cus.name}: Nợ TK 1121 / Có TK 131 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '1121', creditAccount: '131', amount, note: 'Khách hàng đặt cọc trước' },
      ],
    };
  },

  // 22. Chi phí dịch vụ mua ngoài QLDN (Thuê VP / Điện nước / Internet / SaaS)
  CHI_PHI_QLDN_HOA_DON: () => {
    const item = pick([
      { name: 'tiền thuê văn phòng tháng này', net: randMillions(22, 45, 2), vatRate: 10, payBank: true },
      { name: 'tiền điện nước & phí quản lý tòa nhà', net: randInt(45, 95) * 100_000, vatRate: 8, payBank: true },
      { name: 'cước Internet cáp quang & phần mềm quản trị SaaS', net: randInt(30, 80) * 100_000, vatRate: 10, payBank: true },
      { name: 'dịch vụ vệ sinh & bảo vệ văn phòng', net: randInt(40, 85) * 100_000, vatRate: 8, payBank: false },
    ]);
    const vatAmt = Math.round((item.net * item.vatRate) / 100);
    const total = item.net + vatAmt;
    const payAcc = item.payBank ? '1121' : '1111';
    const invNo = randInvoiceNo();

    return {
      ...SENDERS.hrAdmin,
      title: `Thanh toán ${item.name} (kèm HĐ GTGT số ${invNo})`,
      message: `Hành chính vừa nhận Hóa đơn GTGT số ${invNo} thanh toán ${item.name}: giá chưa thuế ${formatVND(item.net)} đ, VAT ${item.vatRate}% = ${formatVND(vatAmt)} đ (tổng ${formatVND(total)} đ). Em chi trả bằng ${item.payBank ? 'chuyển khoản ngân hàng' : 'tiền mặt'} và kê khai thuế đầu vào giúp chị nhé!`,
      priority: 'GAP',
      category: 'CHI_PHI',
      suggestedVoucherType: item.payBank ? 'BANK_PAYMENT' : 'CASH_PAYMENT',
      amount: total,
      hint: `${item.payBank ? 'Chi tiền gửi (BN)' : 'Phiếu chi (PC)'}, tích kèm HĐ GTGT ${invNo}: Nợ TK 6427 (${formatVND(item.net)} đ), Nợ TK 1331 (${formatVND(vatAmt)} đ) / Có TK ${payAcc} (${formatVND(total)} đ).`,
      expectedEntries: [
        { debitAccount: '6427', creditAccount: payAcc, amount: item.net, note: `Chi phí ${item.name}` },
        { debitAccount: '1331', creditAccount: payAcc, amount: vatAmt, note: `VAT ${item.vatRate}%` },
      ],
    };
  },

  // 23. Chi phí bán hàng (Quảng cáo / Vận chuyển giao hàng cho khách)
  CHI_PHI_BAN_HANG_HOA_DON: () => {
    const item = pick([
      { name: 'dịch vụ chạy quảng cáo Google & Facebook Ads', net: randMillions(8, 28, 2), vatRate: 10 },
      { name: 'cước vận chuyển giao hàng hỏa tốc cho khách', net: randInt(25, 75) * 100_000, vatRate: 8 },
      { name: 'dịch vụ thiết kế POSM & gian hàng triển lãm', net: randMillions(10, 24, 2), vatRate: 8 },
    ]);
    const vatAmt = Math.round((item.net * item.vatRate) / 100);
    const total = item.net + vatAmt;
    const invNo = randInvoiceNo();

    return {
      ...SENDERS.salesLead,
      title: `Thanh toán ${item.name} (HĐ ${invNo})`,
      message: `Phòng Kinh doanh cần chuyển khoản thanh toán gấp ${item.name} theo Hóa đơn GTGT số ${invNo}: giá chưa thuế ${formatVND(item.net)} đ, VAT ${item.vatRate}% = ${formatVND(vatAmt)} đ (tổng ${formatVND(total)} đ). Em hạch toán vào Chi phí dịch vụ mua ngoài bán hàng (TK 6417) nhé!`,
      priority: 'GAP',
      category: 'CHI_PHI',
      suggestedVoucherType: 'BANK_PAYMENT',
      amount: total,
      hint: `Chi tiền gửi (BN) kèm HĐ GTGT ${invNo}: Nợ TK 6417 (${formatVND(item.net)} đ), Nợ TK 1331 (${formatVND(vatAmt)} đ) / Có TK 1121 (${formatVND(total)} đ).`,
      expectedEntries: [
        { debitAccount: '6417', creditAccount: '1121', amount: item.net, note: item.name },
        { debitAccount: '1331', creditAccount: '1121', amount: vatAmt, note: `Thuế GTGT ${item.vatRate}%` },
      ],
    };
  },

  // 24. Mua VPP / Đồ dùng văn phòng / Tiếp khách có HĐ GTGT
  CHI_PHI_VPP_TIEP_KHACH: () => {
    const isVpp = Math.random() > 0.45;
    const net = isVpp ? randInt(15, 55) * 100_000 : randInt(25, 85) * 100_000;
    const vatRate = 8;
    const vatAmt = Math.round((net * vatRate) / 100);
    const total = net + vatAmt;
    const invNo = randInvoiceNo();
    const expAcc = isVpp ? '6423' : '6418';

    return {
      ...SENDERS.hrAdmin,
      title: isVpp
        ? `Chi tiền mặt mua văn phòng phẩm dùng ngay (HĐ ${invNo})`
        : `Chi phí tiếp khách hàng đối tác có HĐ GTGT & Bill (HĐ ${invNo})`,
      message: isVpp
        ? `Vừa mua giấy in, mực in và đồ dùng văn phòng xuất dùng ngay cho khối văn phòng (HĐ GTGT số ${invNo}): giá chưa thuế ${formatVND(net)} đ, VAT 8% = ${formatVND(vatAmt)} đ (tổng ${formatVND(total)} đ), thanh toán bằng tiền mặt. Em hạch toán vào TK 6423 nhé!`
        : `Sếp vừa đi tiếp khách hàng ký hợp đồng mới, gửi về Hóa đơn GTGT nhà hàng số ${invNo} kèm Bill món ăn: giá chưa thuế ${formatVND(net)} đ, VAT 8% = ${formatVND(vatAmt)} đ (tổng ${formatVND(total)} đ), chi bằng tiền mặt. Em hạch toán vào Chi phí bằng tiền khác bán hàng (TK 6418)!`,
      priority: 'BINH_THUONG',
      category: 'CHI_PHI',
      suggestedVoucherType: 'CASH_PAYMENT',
      amount: total,
      hint: `Phiếu chi (PC) kèm HĐ GTGT ${invNo}: Nợ TK ${expAcc} (${formatVND(net)} đ), Nợ TK 1331 (${formatVND(vatAmt)} đ) / Có TK 1111 (${formatVND(total)} đ).`,
      expectedEntries: [
        { debitAccount: expAcc, creditAccount: '1111', amount: net, note: isVpp ? 'Đồ dùng văn phòng' : 'Chi phí tiếp khách' },
        { debitAccount: '1331', creditAccount: '1111', amount: vatAmt, note: 'Thuế GTGT 8%' },
      ],
    };
  },

  // 25. Nộp Thuế GTGT / Thuế TNDN / BHXH / Khấu trừ thuế GTGT
  NOP_THUE_BHXH: () => {
    const mode = pick(['VAT', 'CIT', 'BHXH', 'DEDUCT'] as const);
    if (mode === 'DEDUCT') {
      const amount = randMillions(10, 45, 5);
      return {
        ...SENDERS.chiefAcc,
        title: `Lập bút toán khấu trừ thuế GTGT đầu vào (${formatVND(amount)} đ)`,
        message: `Đối chiếu bảng kê hóa đơn mua vào – bán ra kỳ này, số thuế GTGT được khấu trừ là ${formatVND(amount)} đ. Em lập Chứng từ nghiệp vụ khác hạch toán bút toán khấu trừ thuế GTGT ngay nhé!`,
        priority: 'BINH_THUONG',
        category: 'NOP_THUE',
        suggestedVoucherType: 'GENERAL',
        amount,
        hint: `Chứng từ NVK: Nợ TK 33311 / Có TK 1331 — ${formatVND(amount)} đ.`,
        expectedEntries: [
          { debitAccount: '33311', creditAccount: '1331', amount, note: 'Khấu trừ thuế GTGT đầu vào' },
        ],
      };
    }

    const cfg =
      mode === 'VAT'
        ? { label: 'thuế GTGT phải nộp vào NSNN', acc: '33311', amount: randMillions(15, 55, 5) }
        : mode === 'CIT'
          ? { label: 'thuế TNDN tạm nộp quý vào NSNN', acc: '3334', amount: randMillions(20, 70, 5) }
          : { label: 'tiền BHXH tháng này cho cơ quan BHXH', acc: '3383', amount: randMillions(18, 42, 2) };

    return {
      ...SENDERS.chiefAcc,
      title: `Chuyển khoản nộp ${cfg.label}`,
      message: `Hôm nay là hạn nộp ${cfg.label} số tiền ${formatVND(cfg.amount)} đ để tránh bị tính tiền chậm nộp. Em chuyển khoản từ tài khoản ngân hàng và hạch toán Báo Nợ ngay nhé!`,
      priority: 'KHAN_CAP',
      category: 'NOP_THUE',
      suggestedVoucherType: 'BANK_PAYMENT',
      amount: cfg.amount,
      hint: `Chi tiền gửi (BN): Nợ TK ${cfg.acc} / Có TK 1121 — ${formatVND(cfg.amount)} đ.`,
      expectedEntries: [
        { debitAccount: cfg.acc, creditAccount: '1121', amount: cfg.amount, note: `Nộp ${cfg.label}` },
      ],
    };
  },

  // 26. Chi trả cổ tức / lợi nhuận cho chủ sở hữu theo TT99 (TK 332) & Lãi tiền gửi (515)
  CO_TUC_TT99_HOAC_LAI_NH: (ctx) => {
    const isDividend = Math.random() > 0.35;
    if (isDividend) {
      const amount = randMillions(30, 120, 10);
      return {
        ...SENDERS.director,
        title: `Chi trả cổ tức / lợi nhuận cho thành viên góp vốn (TT99 — TK 332)`,
        message: `Theo Nghị quyết Hội đồng thành viên đã trích chia lợi nhuận trên TK 332 (tài khoản mới của Thông tư 99/2025/TT-BTC), em chuyển khoản chi trả đợt này số tiền ${formatVND(amount)} đ cho chủ sở hữu nhé!`,
        priority: 'GAP',
        category: 'NOP_THUE',
        suggestedVoucherType: 'BANK_PAYMENT',
        amount,
        hint: `Chuẩn TT99/2025/TT-BTC: Chi tiền gửi (BN) — Nợ TK 332 (Phải trả cổ tức, lợi nhuận) / Có TK 1121 — ${formatVND(amount)} đ.`,
        expectedEntries: [
          { debitAccount: '332', creditAccount: '1121', amount, note: 'Chi trả cổ tức/lợi nhuận (TK 332 TT99)' },
        ],
      };
    }

    const { b1 } = getBanks(ctx);
    const amount = randInt(8, 35) * 100_000;
    return {
      ...SENDERS.cashier,
      title: `Ghi nhận lãi tiền gửi không kỳ hạn ${b1.bankName}`,
      message: `Sao kê ${b1.bankName} vừa ghi Có tiền lãi tiền gửi không kỳ hạn tháng này số tiền ${formatVND(amount)} đ. Em lập chứng từ Thu tiền gửi hạch toán vào Doanh thu hoạt động tài chính (TK 515) nhé!`,
      priority: 'BINH_THUONG',
      category: 'THU_KH',
      suggestedVoucherType: 'BANK_RECEIPT',
      amount,
      hint: `Thu tiền gửi (BC): Nợ TK 1121 / Có TK 515 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '1121', creditAccount: '515', amount, note: 'Thu lãi tiền gửi ngân hàng' },
      ],
    };
  },

  // 27. Tập hợp chi phí triển khai dịch vụ / sản xuất vào TK 154
  TAP_HOP_CHI_PHI_154: () => {
    const amount = randMillions(10, 35, 5);
    const isMaterial = Math.random() > 0.5;
    const creditAcc = isMaterial ? '152' : '1121';
    return {
      ...SENDERS.techLead,
      title: isMaterial
        ? `Xuất vật tư triển khai dự án dịch vụ (Tập hợp vào TK 154)`
        : `Chi thuê chuyên gia ngoài triển khai dự án dịch vụ (TK 154)`,
      message: isMaterial
        ? `Đội kỹ thuật vừa xuất kho nguyên vật liệu/cáp mạng trị giá ${formatVND(amount)} đ để thi công dự án cho khách hàng (chưa nghiệm thu). Em hạch toán tập hợp chi phí dở dang vào TK 154 (Nợ 154 / Có 152) nhé!`
        : `Chuyển khoản thanh toán chi phí thuê chuyên gia triển khai trực tiếp cho hợp đồng dịch vụ đang thực hiện là ${formatVND(amount)} đ (chưa nghiệm thu doanh thu). Em tập hợp chi phí trực tiếp vào TK 154 (Nợ 154 / Có 1121)!`,
      priority: 'BINH_THUONG',
      category: 'BAN_HANG',
      suggestedVoucherType: isMaterial ? 'INVENTORY_OUT' : 'BANK_PAYMENT',
      amount,
      hint: `Tập hợp chi phí giá thành: Nợ TK 154 / Có TK ${creditAcc} — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '154', creditAccount: creditAcc, amount, note: 'Tập hợp chi phí dở dang dự án/sản xuất' },
      ],
    };
  },

  // 28. Tính giá thành & Nhập kho thành phẩm hoàn thành (154 -> 155)
  NHAP_THANH_PHAM_155: () => {
    const amount = randMillions(18, 60, 6);
    return {
      ...SENDERS.warehouse,
      title: `Tính giá thành & Nhập kho thành phẩm hoàn thành (TK 154 → 155)`,
      message: `Lô bộ thiết bị lắp ráp hoàn chỉnh đã kiểm định xong với tổng giá thành tập hợp trên TK 154 là ${formatVND(amount)} đ. Em lập Phiếu nhập kho thành phẩm (Nợ 155 / Có 154) ngay để bộ phận Kinh doanh kịp xuất giao nhé!`,
      priority: 'GAP',
      category: 'BAN_HANG',
      suggestedVoucherType: 'INVENTORY_IN',
      amount,
      hint: `Phân hệ Giá thành / Kho (NK): Nợ TK 155 (Thành phẩm) / Có TK 154 — ${formatVND(amount)} đ.`,
      expectedEntries: [
        { debitAccount: '155', creditAccount: '154', amount, note: 'Nhập kho thành phẩm hoàn thành' },
      ],
    };
  },
};

export const URGENT_ARCHETYPE_KEYS = Object.keys(ARCHETYPES);

/**
 * Sinh ngẫu nhiên 1 công việc phát sinh thực chiến mới, tránh lặp lại các nhóm vừa xuất hiện gần đây.
 */
export function generateRandomUrgentTask(
  ctx: GeneratorContext,
  forcedArchetype?: string
): UrgentTaskDefinition {
  const recent = new Set(ctx.recentArchetypes ?? []);
  const available = URGENT_ARCHETYPE_KEYS.filter((k) => !recent.has(k));
  const pool = available.length > 0 ? available : URGENT_ARCHETYPE_KEYS;
  const archetypeKey =
    forcedArchetype && ARCHETYPES[forcedArchetype] ? forcedArchetype : pick(pool);

  const built = ARCHETYPES[archetypeKey](ctx);
  const workDate = getWorkDateForSimDay(ctx.dayNumber);
  const code = `N${ctx.dayNumber}-V${String(ctx.stepOrder).padStart(2, '0')}`;

  return {
    id: generateId(`ut_d${ctx.dayNumber}_s${ctx.stepOrder}`),
    code,
    archetype: archetypeKey,
    dayNumber: ctx.dayNumber,
    stepOrder: ctx.stepOrder,
    workDate,
    virtualTime: ctx.virtualTime,
    triggerMinute: ctx.triggerMinute,
    ...built,
  };
}

/**
 * Danh sách dự phòng 10 tình huống mẫu (chỉ dùng cho tương thích ngược nếu cần).
 */
export const URGENT_TASKS: UrgentTaskDefinition[] = URGENT_ARCHETYPE_KEYS.slice(0, 10).map(
  (key, idx) =>
    generateRandomUrgentTask(
      {
        dayNumber: 1,
        stepOrder: idx + 1,
        virtualTime: `${String(8 + Math.floor(idx / 2)).padStart(2, '0')}:${idx % 2 === 0 ? '15' : '45'}`,
        triggerMinute: idx * 3,
        partners: [],
        inventoryItems: [],
        bankAccounts: [],
      },
      key
    )
);
