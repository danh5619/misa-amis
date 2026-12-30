import type { PracticeExercise } from '../types/accounting';

export const PRACTICE_EXERCISES: PracticeExercise[] = [
  // ===== CƠ BẢN =====
  {
    id: 'ex-01',
    code: 'BT01',
    title: 'Góp vốn thành lập doanh nghiệp bằng chuyển khoản',
    module: 'Tiền gửi',
    difficulty: 'CO_BAN',
    scenario:
      'Ngày 02/02/2026, các thành viên góp vốn điều lệ vào tài khoản ngân hàng không kỳ hạn Vietcombank của công ty với tổng số tiền 500.000.000 đồng.',
    hint: 'Tiền gửi không kỳ hạn tăng ghi Nợ TK 1121; Vốn góp của chủ sở hữu tăng ghi Có TK 4111.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 112 (Tiền gửi không kỳ hạn) & TK 4111.',
    explanation:
      'Khi nhận vốn góp của chủ sở hữu bằng tiền gửi không kỳ hạn: Nợ TK 1121 / Có TK 4111: 500.000.000 đ. Lưu ý theo TT99, TK 112 đã đổi tên thành "Tiền gửi không kỳ hạn".',
    expectedEntries: [
      { debitAccount: '1121', creditAccount: '4111', amount: 500_000_000, note: 'Nhận vốn góp bằng TGNH' },
    ],
    suggestedVoucherType: 'BANK_RECEIPT',
  },
  {
    id: 'ex-02',
    code: 'BT02',
    title: 'Rút tiền gửi ngân hàng về nhập quỹ tiền mặt',
    module: 'Tiền mặt',
    difficulty: 'CO_BAN',
    scenario:
      'Ngày 04/02/2026, kế toán rút séc 50.000.000 đồng từ tài khoản Vietcombank về nhập quỹ tiền mặt tại công ty để chi tiêu hành chính.',
    hint: 'Tiền mặt tăng (Nợ 1111), Tiền gửi không kỳ hạn giảm (Có 1121).',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 1111 & TK 1121.',
    explanation:
      'Đây là nghiệp vụ chuyển tiền nội bộ: Nợ TK 1111 / Có TK 1121: 50.000.000 đ (không ảnh hưởng đến Lưu chuyển tiền thuần trên B03-DN).',
    expectedEntries: [
      { debitAccount: '1111', creditAccount: '1121', amount: 50_000_000, note: 'Rút TGNH về quỹ tiền mặt' },
    ],
    suggestedVoucherType: 'CASH_RECEIPT',
  },
  {
    id: 'ex-03',
    code: 'BT03',
    title: 'Tạm ứng tiền mặt cho nhân viên đi công tác',
    module: 'Tiền mặt',
    difficulty: 'CO_BAN',
    scenario:
      'Ngày 06/02/2026, công ty chi tiền mặt tạm ứng cho nhân viên Phạm Quốc Bảo đi công tác tại Đà Nẵng số tiền 15.000.000 đồng.',
    hint: 'Khoản tạm ứng theo dõi trên TK 141, tiền mặt giảm ghi Có 1111.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 141 (Tạm ứng).',
    explanation:
      'Khi chi tạm ứng cho người lao động: Nợ TK 141 / Có TK 1111: 15.000.000 đ. Khi hoàn ứng có hóa đơn sẽ ghi Có 141 đối ứng các TK chi phí/thuế.',
    expectedEntries: [
      { debitAccount: '141', creditAccount: '1111', amount: 15_000_000, note: 'Tạm ứng nhân viên' },
    ],
    suggestedVoucherType: 'CASH_PAYMENT',
  },
  {
    id: 'ex-04',
    code: 'BT04',
    title: 'Mua hàng hóa nhập kho chưa trả tiền nhà cung cấp (VAT 10%)',
    module: 'Mua hàng',
    difficulty: 'CO_BAN',
    scenario:
      'Ngày 10/02/2026, mua lô hàng hóa nhập kho từ NCC FPT Synnex trị giá chưa thuế GTGT 120.000.000 đồng, thuế GTGT khấu trừ 10% (12.000.000 đồng), chưa thanh toán.',
    hint: 'Cần 2 dòng: Giá mua hàng hóa (Nợ 1561 / Có 331) và Thuế GTGT đầu vào được khấu trừ (Nợ 1331 / Có 331).',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 1561, TK 1331, TK 331.',
    explanation:
      'Doanh nghiệp nộp thuế theo phương pháp khấu trừ tách riêng giá trị hàng nhập kho vào TK 1561 (120tr) và thuế GTGT được khấu trừ vào TK 1331 (12tr), tổng công nợ phải trả NCC là 132tr trên Có TK 331.',
    expectedEntries: [
      { debitAccount: '1561', creditAccount: '331', amount: 120_000_000, note: 'Giá trị hàng hóa nhập kho' },
      { debitAccount: '1331', creditAccount: '331', amount: 12_000_000, note: 'Thuế GTGT đầu vào 10%' },
    ],
    suggestedVoucherType: 'PURCHASE',
  },
  {
    id: 'ex-05',
    code: 'BT05',
    title: 'Thanh toán chi phí thuê văn phòng có thuế GTGT 8% bằng TGNH',
    module: 'Tiền gửi',
    difficulty: 'CO_BAN',
    scenario:
      'Ngày 12/02/2026, chuyển khoản Vietcombank thanh toán tiền thuê văn phòng tháng 02/2026: giá chưa thuế 30.000.000 đồng, thuế GTGT 8% (2.400.000 đồng).',
    hint: 'Chi phí thuê văn phòng quản lý ghi Nợ TK 6427, thuế GTGT đầu vào ghi Nợ TK 1331, đối ứng Có TK 1121.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 6427, TK 1331, TK 1121.',
    explanation:
      'Chi phí dịch vụ mua ngoài phục vụ quản lý doanh nghiệp hạch toán vào Nợ TK 6427 (30tr), thuế GTGT đầu vào Nợ TK 1331 (2,4tr), thanh toán qua TK 1121.',
    expectedEntries: [
      { debitAccount: '6427', creditAccount: '1121', amount: 30_000_000, note: 'Chi phí thuê văn phòng' },
      { debitAccount: '1331', creditAccount: '1121', amount: 2_400_000, note: 'Thuế GTGT 8%' },
    ],
    suggestedVoucherType: 'BANK_PAYMENT',
  },

  // ===== TRUNG BÌNH =====
  {
    id: 'ex-06',
    code: 'BT06',
    title: 'Bán hàng hóa thu tiền sau — đủ 2 bút toán Doanh thu & Giá vốn',
    module: 'Bán hàng',
    difficulty: 'TRUNG_BINH',
    scenario:
      'Ngày 15/02/2026, xuất kho bán hàng hóa cho Khách hàng Sao Việt: giá bán chưa thuế 200.000.000 đồng, thuế GTGT 10% (20.000.000 đồng), khách chưa thanh toán. Giá vốn xuất kho lô hàng là 145.000.000 đồng.',
    hint: 'Bán hàng luôn có 2 phần: (1) Ghi nhận Doanh thu (Nợ 131 / Có 5111) + Thuế GTGT đầu ra (Nợ 131 / Có 33311); (2) Ghi nhận Giá vốn (Nợ 632 / Có 1561).',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Nguyên tắc phù hợp giữa Doanh thu (5111) và Giá vốn (632).',
    explanation:
      'Bút toán 1 (Doanh thu & thuế): Nợ 131 / Có 5111: 200tr; Nợ 131 / Có 33311: 20tr. Bút toán 2 (Giá vốn): Nợ 632 / Có 1561: 145tr.',
    expectedEntries: [
      { debitAccount: '131', creditAccount: '5111', amount: 200_000_000, note: 'Doanh thu bán hàng' },
      { debitAccount: '131', creditAccount: '33311', amount: 20_000_000, note: 'Thuế GTGT đầu ra 10%' },
      { debitAccount: '632', creditAccount: '1561', amount: 145_000_000, note: 'Giá vốn hàng xuất kho' },
    ],
    suggestedVoucherType: 'SALE',
  },
  {
    id: 'ex-07',
    code: 'BT07',
    title: 'Mua TSCĐ hữu hình (máy móc) chuyển khoản + thuế GTGT TSCĐ',
    module: 'TSCĐ & CCDC',
    difficulty: 'TRUNG_BINH',
    scenario:
      'Ngày 18/02/2026, mua một hệ thống máy chủ mới dùng cho phòng quản lý trị giá chưa thuế 90.000.000 đồng, thuế GTGT 10% (9.000.000 đồng), đã thanh toán bằng chuyển khoản ngân hàng.',
    hint: 'Lưu ý thuế GTGT của TSCĐ hạch toán vào TK 1332 (không phải 1331)! Nguyên giá máy móc thiết bị ghi Nợ 2112.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 2112 (Máy móc thiết bị) & TK 1332 (Thuế GTGT TSCĐ).',
    explanation:
      'Mua TSCĐ hữu hình: Nợ TK 2112 / Có TK 1121: 90.000.000 đ; Thuế GTGT khấu trừ của TSCĐ: Nợ TK 1332 / Có TK 1121: 9.000.000 đ.',
    expectedEntries: [
      { debitAccount: '2112', creditAccount: '1121', amount: 90_000_000, note: 'Nguyên giá máy chủ' },
      { debitAccount: '1332', creditAccount: '1121', amount: 9_000_000, note: 'Thuế GTGT đầu vào của TSCĐ' },
    ],
    suggestedVoucherType: 'BANK_PAYMENT',
  },
  {
    id: 'ex-08',
    code: 'BT08',
    title: 'Xuất CCDC sử dụng phân bổ nhiều kỳ (qua TK 242) & phân bổ kỳ đầu',
    module: 'TSCĐ & CCDC',
    difficulty: 'TRUNG_BINH',
    scenario:
      'Ngày 20/02/2026, mua bộ bàn ghế văn phòng trị giá 24.000.000 đồng (không thuế) bằng tiền mặt, đưa vào sử dụng ngay cho phòng quản lý và phân bổ trong 12 tháng. Hãy hạch toán cả bút toán ghi nhận CCDC chờ phân bổ và bút toán phân bổ tháng đầu tiên (2.000.000 đồng).',
    hint: 'Ghi nhận trả trước: Nợ 242 / Có 1111 (24tr). Phân bổ tháng đầu vào quản lý: Nợ 6423 / Có 242 (2tr).',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 242 (Chi phí trả trước) & TK 6423.',
    explanation:
      'CCDC có giá trị lớn dùng nhiều kỳ không hạch toán hết vào chi phí 1 lần mà treo ở TK 242 rồi phân bổ dần: (1) Nợ 242 / Có 1111: 24tr; (2) Nợ 6423 / Có 242: 2tr.',
    expectedEntries: [
      { debitAccount: '242', creditAccount: '1111', amount: 24_000_000, note: 'Ghi nhận CCDC chờ phân bổ' },
      { debitAccount: '6423', creditAccount: '242', amount: 2_000_000, note: 'Phân bổ kỳ đầu tiên (1/12)' },
    ],
    suggestedVoucherType: 'DEPRECIATION',
  },
  {
    id: 'ex-09',
    code: 'BT09',
    title: 'Hạch toán lương & trích bảo hiểm (NLĐ & DN) cơ bản',
    module: 'Tiền lương',
    difficulty: 'TRUNG_BINH',
    scenario:
      'Cuối tháng 02/2026, tính lương phải trả bộ phận quản lý doanh nghiệp 100.000.000 đồng. Trong đó: BHXH phần doanh nghiệp chịu (17,5%) là 17.500.000 đồng; BHXH khấu trừ vào lương người lao động (8%) là 8.000.000 đồng.',
    hint: '3 bút toán: (1) Lương QL: Nợ 6421 / Có 334; (2) BHXH DN chịu: Nợ 6421 / Có 3383; (3) BHXH trừ lương NLĐ: Nợ 334 / Có 3383.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 6421, TK 334, TK 3383.',
    explanation:
      'Chi phí lương & BH phần doanh nghiệp đóng ghi tăng chi phí (Nợ 6421). Phần NLĐ đóng được khấu trừ trực tiếp vào số tiền phải trả NLĐ (Nợ 334 / Có 3383).',
    expectedEntries: [
      { debitAccount: '6421', creditAccount: '334', amount: 100_000_000, note: 'Tiền lương phải trả bộ phận QL' },
      { debitAccount: '6421', creditAccount: '3383', amount: 17_500_000, note: 'BHXH doanh nghiệp đóng (17.5%)' },
      { debitAccount: '334', creditAccount: '3383', amount: 8_000_000, note: 'BHXH khấu trừ vào lương NLĐ (8%)' },
    ],
    suggestedVoucherType: 'PAYROLL',
  },
  {
    id: 'ex-10',
    code: 'BT10',
    title: 'Khấu trừ thuế GTGT đầu vào với đầu ra cuối kỳ',
    module: 'Thuế GTGT',
    difficulty: 'TRUNG_BINH',
    scenario:
      'Cuối quý I/2026, tổng thuế GTGT đầu vào được khấu trừ (Dư Nợ TK 1331) là 28.710.000 đồng, tổng thuế GTGT đầu ra phải nộp (Dư Có TK 33311) là 51.240.000 đồng. Hãy định khoản bút toán khấu trừ thuế GTGT cuối kỳ.',
    hint: 'Khấu trừ theo số NHỎ HƠN giữa 1331 và 33311: Nợ TK 33311 / Có TK 1331.',
    legalBasis: 'Thông tư 99/2025/TT-BTC & Luật Thuế GTGT — Bút toán khấu trừ thuế GTGT cuối kỳ.',
    explanation:
      'Vì thuế đầu vào (28.710.000) < thuế đầu ra (51.240.000), ta kết chuyển toàn bộ 28.710.000 đồng: Nợ TK 33311 / Có TK 1331. Số thuế còn phải nộp ngân sách là 22.530.000 đồng.',
    expectedEntries: [
      { debitAccount: '33311', creditAccount: '1331', amount: 28_710_000, note: 'Khấu trừ thuế GTGT đầu vào' },
    ],
    suggestedVoucherType: 'TAX',
  },

  // ===== ĐIỂM MỚI THÔNG TƯ 99/2025/TT-BTC =====
  {
    id: 'ex-11',
    code: 'BT11',
    title: '[Mới TT99] Công bố chia cổ tức / lợi nhuận phải trả qua TK 332',
    module: 'Điểm mới TT99',
    difficulty: 'TT99_MOI',
    scenario:
      'Ngày 25/02/2026, Hội đồng thành viên ra nghị quyết chia lợi nhuận năm 2025 cho chủ sở hữu số tiền 150.000.000 đồng (chưa chi tiền). Hãy định khoản theo đúng Thông tư 99/2025/TT-BTC.',
    hint: 'Khác với TT200 dùng TK 3388, Thông tư 99/2025/TT-BTC bổ sung tài khoản cấp 1 mới là TK 332 (Phải trả cổ tức, lợi nhuận)!',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Bổ sung mới TK 332 (Phải trả cổ tức, lợi nhuận).',
    explanation:
      'Theo TT99/2025/TT-BTC, nghĩa vụ cổ tức/lợi nhuận phải trả cho CSH được tách riêng sang TK 332: Nợ TK 4211 / Có TK 332: 150.000.000 đ.',
    expectedEntries: [
      { debitAccount: '4211', creditAccount: '332', amount: 150_000_000, note: 'Phân phối LN phải trả CSH (TK 332 mới)' },
    ],
    suggestedVoucherType: 'GENERAL',
  },
  {
    id: 'ex-12',
    code: 'BT12',
    title: '[Mới TT99] Tập hợp chi phí nâng cấp, cải tạo TSCĐ vào TK 2414 & kết chuyển tăng nguyên giá',
    module: 'Điểm mới TT99',
    difficulty: 'TT99_MOI',
    scenario:
      'Tháng 02/2026, công ty chi chuyển khoản 80.000.000 đồng (không thuế) để nâng cấp mở rộng công suất dây chuyền máy móc. Việc nâng cấp hoàn thành ngay trong tháng và đủ điều kiện ghi tăng nguyên giá TSCĐ hữu hình (TK 2112). Hãy hạch toán 2 bút toán theo TT99.',
    hint: 'TT99 bổ sung TK 2414 (Nâng cấp, cải tạo TSCĐ): (1) Tập hợp chi phí: Nợ 2414 / Có 1121; (2) Ghi tăng nguyên giá: Nợ 2112 / Có 2414.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Bổ sung mới TK 2414 (Nâng cấp, cải tạo TSCĐ).',
    explanation:
      'TT99 tách riêng TK 2414 để theo dõi chi phí nâng cấp, cải tạo TSCĐ khác với sửa chữa lớn (2413): (1) Nợ 2414 / Có 1121: 80tr; (2) Nợ 2112 / Có 2414: 80tr.',
    expectedEntries: [
      { debitAccount: '2414', creditAccount: '1121', amount: 80_000_000, note: 'Tập hợp chi phí nâng cấp TSCĐ' },
      { debitAccount: '2112', creditAccount: '2414', amount: 80_000_000, note: 'Kết chuyển tăng nguyên giá TSCĐ' },
    ],
    suggestedVoucherType: 'GENERAL',
  },
  {
    id: 'ex-13',
    code: 'BT13',
    title: '[Mới TT99] Ghi nhận mua Tài sản sinh học (súc vật nuôi lấy sản phẩm một lần — TK 2152)',
    module: 'Điểm mới TT99',
    difficulty: 'TT99_MOI',
    scenario:
      'Một công ty nông nghiệp mua đàn vật nuôi lấy thịt (lấy sản phẩm một lần) với giá 220.000.000 đồng, thanh toán bằng tiền gửi không kỳ hạn. Hãy định khoản theo Thông tư 99/2025/TT-BTC.',
    hint: 'TT99 bổ sung TK 215 (Tài sản sinh học), trong đó súc vật nuôi lấy sản phẩm một lần là TK 2152.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Bổ sung mới TK 215 / 2152 (Tài sản sinh học).',
    explanation:
      'Theo TT99, tài sản sinh học không còn gộp chung vào hàng tồn kho hay TSCĐ mà theo dõi riêng tại TK 215. Súc vật lấy sản phẩm 1 lần: Nợ TK 2152 / Có TK 1121: 220.000.000 đ.',
    expectedEntries: [
      { debitAccount: '2152', creditAccount: '1121', amount: 220_000_000, note: 'Mua tài sản sinh học TK 2152' },
    ],
    suggestedVoucherType: 'BANK_PAYMENT',
  },
  {
    id: 'ex-14',
    code: 'BT14',
    title: '[Mới TT99] Phân biệt Tiền gửi không kỳ hạn (1121) & Tiền gửi có kỳ hạn (1281)',
    module: 'Điểm mới TT99',
    difficulty: 'TT99_MOI',
    scenario:
      'Ngày 26/02/2026, công ty trích 300.000.000 đồng từ tài khoản thanh toán Vietcombank mở sổ tiết kiệm kỳ hạn 6 tháng tại ngân hàng. Đồng thời nhận thông báo lãi nhập gốc 9.000.000 đồng của khoản tiền gửi có kỳ hạn trước đó.',
    hint: '(1) Chuyển từ tiền gửi không kỳ hạn (1121) sang có kỳ hạn (1281): Nợ 1281 / Có 1121. (2) Lãi nhập gốc tiền gửi có kỳ hạn theo TT99 ghi tăng trực tiếp 1281: Nợ 1281 / Có 515.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 112 (Tiền gửi không kỳ hạn) & TK 1281 (Tiền gửi có kỳ hạn).',
    explanation:
      'TT99 nhấn mạnh ranh giới giữa TK 112 (không kỳ hạn) và TK 1281 (có kỳ hạn), đồng thời lãi nhập gốc ghi tăng số dư TK 1281 đối ứng doanh thu tài chính 515.',
    expectedEntries: [
      { debitAccount: '1281', creditAccount: '1121', amount: 300_000_000, note: 'Gửi tiết kiệm có kỳ hạn 6 tháng' },
      { debitAccount: '1281', creditAccount: '515', amount: 9_000_000, note: 'Lãi tiền gửi có kỳ hạn nhập gốc' },
    ],
    suggestedVoucherType: 'GENERAL',
  },
  {
    id: 'ex-15',
    code: 'BT15',
    title: '[Mới TT99] Ghi nhận chi phí thuế TNDN bổ sung theo Thuế tối thiểu toàn cầu (TK 82112)',
    module: 'Điểm mới TT99',
    difficulty: 'TT99_MOI',
    scenario:
      'Cuối năm tài chính 2026, một doanh nghiệp thuộc tập đoàn đa quốc gia xác định thuế TNDN hiện hành theo Luật Thuế TNDN là 400.000.000 đồng và thuế TNDN bổ sung theo quy định Thuế tối thiểu toàn cầu (Pillar 2) là 65.000.000 đồng.',
    hint: 'TT99 tách TK 8211 thành 2 tiết khoản cấp 3: 82111 (theo Luật Thuế TNDN) và 82112 (theo Thuế tối thiểu toàn cầu), đều đối ứng Có TK 3334.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Bổ sung mới TK 82111 & TK 82112.',
    explanation:
      'Hạch toán riêng 2 nghĩa vụ thuế TNDN: (1) Nợ 82111 / Có 3334: 400tr; (2) Nợ 82112 / Có 3334: 65tr.',
    expectedEntries: [
      { debitAccount: '82111', creditAccount: '3334', amount: 400_000_000, note: 'Thuế TNDN hiện hành (82111)' },
      { debitAccount: '82112', creditAccount: '3334', amount: 65_000_000, note: 'Thuế TNDN tối thiểu toàn cầu (82112)' },
    ],
    suggestedVoucherType: 'TAX',
  },

  // ===== NÂNG CAO =====
  {
    id: 'ex-16',
    code: 'BT16',
    title: 'Hàng bán bị trả lại (giảm trừ doanh thu, thuế đầu ra & nhập lại kho)',
    module: 'Bán hàng',
    difficulty: 'NANG_CAO',
    scenario:
      'Khách hàng trả lại một phần hàng bị lỗi kỹ thuật có giá bán chưa thuế 20.000.000 đồng, thuế GTGT 10% (2.000.000 đồng), công ty đồng ý trừ vào công nợ phải thu khách hàng. Giá vốn lô hàng trả lại là 14.000.000 đồng đã nhập lại kho.',
    hint: '3 bút toán: (1) Hàng bán bị trả lại: Nợ 5212 / Có 131; (2) Giảm thuế GTGT đầu ra: Nợ 33311 / Có 131; (3) Nhập lại kho giảm giá vốn: Nợ 1561 / Có 632.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 5212 (Hàng bán bị trả lại).',
    explanation:
      'Khi nhận lại hàng bán bị trả lại, giảm trừ doanh thu qua TK 5212 (20tr), giảm thuế đầu ra Nợ 33311 (2tr) giảm công nợ Có 131 (22tr), đồng thời ghi nhập lại kho Nợ 1561 / Có 632 (14tr).',
    expectedEntries: [
      { debitAccount: '5212', creditAccount: '131', amount: 20_000_000, note: 'Ghi nhận hàng bán bị trả lại' },
      { debitAccount: '33311', creditAccount: '131', amount: 2_000_000, note: 'Giảm thuế GTGT đầu ra tương ứng' },
      { debitAccount: '1561', creditAccount: '632', amount: 14_000_000, note: 'Nhập lại kho & giảm giá vốn' },
    ],
    suggestedVoucherType: 'GENERAL',
  },
  {
    id: 'ex-17',
    code: 'BT17',
    title: 'Kết chuyển doanh thu, chi phí và xác định lãi cuối kỳ (TK 911)',
    module: 'Tổng hợp',
    difficulty: 'NANG_CAO',
    scenario:
      'Cuối kỳ kế toán, doanh nghiệp có phát sinh: Doanh thu bán hàng (TK 5111) 500.000.000 đồng; Giá vốn hàng bán (TK 632) 320.000.000 đồng; Chi phí quản lý (TK 6421) 80.000.000 đồng. Giả sử chưa tính thuế TNDN, hãy thực hiện đầy đủ 4 bút toán kết chuyển xác định lãi sang TK 4212.',
    hint: 'Kết chuyển DT: Nợ 5111 / Có 911 (500tr); Kết chuyển CP: Nợ 911 / Có 632 (320tr) và Nợ 911 / Có 6421 (80tr); Kết chuyển lãi 100tr: Nợ 911 / Có 4212.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 911 (Xác định KQKD) & TK 4212.',
    explanation:
      'Tài khoản loại 5, 6, 7, 8, 9 cuối kỳ không có số dư. Sau khi kết chuyển về 911, phần chênh lệch Có > Nợ (500 - 320 - 80 = 100tr) là lãi và được kết chuyển Nợ 911 / Có 4212.',
    expectedEntries: [
      { debitAccount: '5111', creditAccount: '911', amount: 500_000_000, note: 'Kết chuyển doanh thu' },
      { debitAccount: '911', creditAccount: '632', amount: 320_000_000, note: 'Kết chuyển giá vốn' },
      { debitAccount: '911', creditAccount: '6421', amount: 80_000_000, note: 'Kết chuyển chi phí QLDN' },
      { debitAccount: '911', creditAccount: '4212', amount: 100_000_000, note: 'Kết chuyển lãi sang 4212' },
    ],
    suggestedVoucherType: 'CLOSING',
  },
  {
    id: 'ex-18',
    code: 'BT18',
    title: 'Trích lập dự phòng phải thu khó đòi cuối năm tài chính',
    module: 'Tổng hợp',
    difficulty: 'NANG_CAO',
    scenario:
      'Cuối năm 2026, khoản nợ phải thu quá hạn trên 1 năm của một khách hàng là 100.000.000 đồng, doanh nghiệp trích lập dự phòng phải thu khó đòi mức 50% (50.000.000 đồng).',
    hint: 'Trích lập dự phòng phải thu khó đòi tính vào chi phí dự phòng thuộc QLDN (Nợ 6426 / Có 2293).',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 2293 (Dự phòng phải thu khó đòi) & TK 6426 (Chi phí dự phòng).',
    explanation:
      'Dự phòng phải thu khó đòi là tài khoản điều chỉnh giảm tài sản (có số dư Có và trình bày số âm trên B01-DN mã 137): Nợ TK 6426 / Có TK 2293: 50.000.000 đ.',
    expectedEntries: [
      { debitAccount: '6426', creditAccount: '2293', amount: 50_000_000, note: 'Trích lập dự phòng phải thu khó đòi' },
    ],
    suggestedVoucherType: 'GENERAL',
  },

  // ===== NGHIỆP VỤ CÔNG TY THƯƠNG MẠI & DỊCH VỤ + CÔNG TÁC PHÍ & QUYẾT TOÁN TẠM ỨNG =====
  {
    id: 'ex-19',
    code: 'BT19',
    title: 'Chi phí vận chuyển thu mua hàng hóa nhập kho (TK 1562, VAT 8%)',
    module: 'Mua hàng & Kho',
    difficulty: 'CO_BAN',
    scenario:
      'Ngày 14/02/2026, công ty thương mại chi chuyển khoản thanh toán hóa đơn GTGT cước vận chuyển lô hàng nhập kho từ TP.HCM ra Hà Nội: giá chưa thuế 3.000.000 đồng, thuế GTGT 8% (240.000 đồng).',
    hint: 'Chi phí vận chuyển hàng MUA nhập kho hạch toán vào TK 1562 (Chi phí thu mua hàng hóa), không đưa vào 641/642; VAT đầu vào ghi Nợ 1331.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 1562 (Chi phí thu mua hàng hóa) & TK 1331.',
    explanation:
      'Theo nguyên tắc giá gốc hàng tồn kho, chi phí vận chuyển, bốc xếp phục vụ mua hàng nhập kho được tính vào giá trị hàng hóa (Nợ 1562: 3tr, Nợ 1331: 240k / Có 1121: 3,24tr).',
    expectedEntries: [
      { debitAccount: '1562', creditAccount: '1121', amount: 3_000_000, note: 'Chi phí vận chuyển thu mua hàng' },
      { debitAccount: '1331', creditAccount: '1121', amount: 240_000, note: 'Thuế GTGT 8% cước vận chuyển' },
    ],
    suggestedVoucherType: 'BANK_PAYMENT',
  },
  {
    id: 'ex-20',
    code: 'BT20',
    title: 'Chi phí quảng cáo bán hàng & giao hàng cho khách có HĐ GTGT 8%',
    module: 'Chi phí bán hàng',
    difficulty: 'CO_BAN',
    scenario:
      'Ngày 19/02/2026, công ty chuyển khoản thanh toán hóa đơn dịch vụ quảng cáo và giao hàng bán cho khách: giá chưa thuế 15.000.000 đồng, thuế GTGT 8% (1.200.000 đồng).',
    hint: 'Chi phí quảng cáo và giao hàng BÁN thuộc Chi phí dịch vụ mua ngoài bộ phận bán hàng (Nợ 6417), thuế GTGT đầu vào Nợ 1331.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 6417 (Chi phí dịch vụ mua ngoài — bán hàng).',
    explanation:
      'Khác với vận chuyển hàng mua (TK 1562), chi phí giao hàng bán và marketing hạch toán vào Chi phí bán hàng: Nợ 6417 (15tr), Nợ 1331 (1,2tr) / Có 1121.',
    expectedEntries: [
      { debitAccount: '6417', creditAccount: '1121', amount: 15_000_000, note: 'Chi phí quảng cáo & giao hàng bán' },
      { debitAccount: '1331', creditAccount: '1121', amount: 1_200_000, note: 'Thuế GTGT đầu vào 8%' },
    ],
    suggestedVoucherType: 'BANK_PAYMENT',
  },
  {
    id: 'ex-21',
    code: 'BT21',
    title: 'Xuất kho hàng hóa làm hàng mẫu / khuyến mại bán hàng',
    module: 'Quản lý kho',
    difficulty: 'TRUNG_BINH',
    scenario:
      'Ngày 21/02/2026, công ty xuất kho 5 bộ phụ kiện (giá vốn xuất kho 650.000 đ/bộ = 3.250.000 đồng) tặng khuyến mại không thu tiền theo chương trình bán hàng đã đăng ký.',
    hint: 'Xuất kho hàng khuyến mại không thu tiền ghi tăng Chi phí bán hàng (Nợ 6418) và giảm Hàng hóa tồn kho (Có 1561).',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Xuất kho hàng hóa khuyến mại không kèm điều kiện mua hàng.',
    explanation:
      'Khi xuất kho hàng hóa phục vụ khuyến mại/hàng mẫu bán hàng: Nợ TK 6418 / Có TK 1561: 3.250.000 đ.',
    expectedEntries: [
      { debitAccount: '6418', creditAccount: '1561', amount: 3_250_000, note: 'Xuất kho hàng khuyến mại bán hàng' },
    ],
    suggestedVoucherType: 'INVENTORY_OUT',
  },
  {
    id: 'ex-22',
    code: 'BT22',
    title: 'Tập hợp chi phí triển khai dịch vụ IT (TK 154) & kết chuyển giá vốn dịch vụ',
    module: 'Dịch vụ',
    difficulty: 'TRUNG_BINH',
    scenario:
      'Trong tháng 02/2026, công ty dịch vụ chi chuyển khoản 18.000.000 đồng (không thuế) thuê chuyên gia kỹ thuật ngoài phục vụ 1 dự án triển khai mạng hoàn thành và nghiệm thu ngay trong tháng. Hãy định khoản tập hợp vào TK 154 và kết chuyển sang Giá vốn dịch vụ (TK 632).',
    hint: 'Bút toán 1: Tập hợp chi phí dịch vụ dở dang (Nợ 154 / Có 1121: 18tr). Bút toán 2: Khi nghiệm thu hoàn thành kết chuyển giá vốn (Nợ 632 / Có 154: 18tr) -> TK 154 triệt tiêu về 0.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — TK 154 (Chi phí SXKD dở dang) & TK 632 (Giá vốn dịch vụ).',
    explanation:
      'Với công ty dịch vụ, chi phí trực tiếp của hợp đồng tập hợp qua TK 154; khi bàn giao nghiệm thu dịch vụ ghi Nợ 632 / Có 154 để phù hợp với doanh thu 5113.',
    expectedEntries: [
      { debitAccount: '154', creditAccount: '1121', amount: 18_000_000, note: 'Tập hợp chi phí trực tiếp dịch vụ' },
      { debitAccount: '632', creditAccount: '154', amount: 18_000_000, note: 'Kết chuyển giá vốn dịch vụ hoàn thành' },
    ],
    suggestedVoucherType: 'GENERAL',
  },
  {
    id: 'ex-23',
    code: 'BT23',
    title: 'Quyết toán tạm ứng công tác CÙNG KỲ (có HĐ GTGT + Bill taxi + Hoàn ứng)',
    module: 'Quyết toán tạm ứng',
    difficulty: 'TRUNG_BINH',
    scenario:
      'Nhân viên kinh doanh đã tạm ứng 15.000.000 đồng đi công tác trong tháng. Khi về nộp bộ chứng từ cùng kỳ gồm: Hóa đơn GTGT vé máy bay & khách sạn giá chưa thuế 10.000.000 đ (VAT 8% = 800.000 đ) và Bill taxi hợp lệ không VAT 1.200.000 đ. Số tiền thừa 3.000.000 đ nhân viên nộp tiền mặt hoàn ứng ngay.',
    hint: '4 bút toán ghi Có TK 141 (tổng Có 141 = 15tr, triệt tiêu hết số dư Nợ 141): (1) Nợ 6417: 10tr; (2) Nợ 1331: 800k; (3) Nợ 6418: 1,2tr; (4) Hoàn ứng Nợ 1111: 3tr.',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Quyết toán tạm ứng (TK 141) cùng kỳ có đầy đủ hóa đơn/bill.',
    explanation:
      'Hạch toán cùng kỳ khi có đủ hóa đơn & bill hợp lệ: ghi nhận chi phí bán hàng (6417/6418), khấu trừ VAT đầu vào (1331) đối ứng Có 141; phần tiền thừa nhân viên hoàn lại quỹ tiền mặt ghi Nợ 1111 / Có 141 giúp TK 141 triệt tiêu về 0.',
    expectedEntries: [
      { debitAccount: '6417', creditAccount: '141', amount: 10_000_000, note: 'Vé máy bay & khách sạn (có HĐ GTGT)' },
      { debitAccount: '1331', creditAccount: '141', amount: 800_000, note: 'Thuế GTGT đầu vào 8%' },
      { debitAccount: '6418', creditAccount: '141', amount: 1_200_000, note: 'Bill taxi công tác (không VAT)' },
      { debitAccount: '1111', creditAccount: '141', amount: 3_000_000, note: 'Hoàn ứng tiền mặt thừa' },
    ],
    suggestedVoucherType: 'ADVANCE_SETTLEMENT',
  },
  {
    id: 'ex-24',
    code: 'BT24',
    title: 'Chi phí công tác KHÁC KỲ — Bước 1: Trích trước cuối kỳ N (TK 335)',
    module: 'Quyết toán tạm ứng',
    difficulty: 'NANG_CAO',
    scenario:
      'Cuối tháng 01/2026, nhân viên kinh doanh hoàn thành chuyến công tác (đã tạm ứng 12.000.000 đ) với tổng bill xác nhận vé & khách sạn tạm tính chưa thuế là 8.500.000 đ, nhưng đơn vị cung cấp hẹn đầu tháng 02 mới xuất hóa đơn GTGT. Hãy hạch toán bút toán trích trước chi phí cuối tháng 01 theo nguyên tắc dồn tích.',
    hint: 'Cuối kỳ N chưa có Hóa đơn GTGT nên CHƯA khấu trừ TK 1331 và CHƯA giảm TK 141; trích trước chi phí vào Nợ 6417 / Có 335 (Chi phí phải trả).',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Nguyên tắc dồn tích & TK 335 (Chi phí phải trả).',
    explanation:
      'Để chi phí công tác tháng 01 ghi nhận đúng kỳ phát sinh doanh thu tháng 01 (dù hóa đơn về tháng 02), kế toán trích trước: Nợ TK 6417 / Có TK 335: 8.500.000 đ.',
    expectedEntries: [
      { debitAccount: '6417', creditAccount: '335', amount: 8_500_000, note: 'Trích trước chi phí công tác cuối kỳ N' },
    ],
    suggestedVoucherType: 'ADVANCE_SETTLEMENT',
  },
  {
    id: 'ex-25',
    code: 'BT25',
    title: 'Chi phí công tác KHÁC KỲ — Bước 2: Kỳ N+1 nhận HĐ GTGT & Quyết toán hoàn ứng',
    module: 'Quyết toán tạm ứng',
    difficulty: 'NANG_CAO',
    scenario:
      'Tiếp theo BT24: Sang ngày 04/02/2026, nhân viên nộp hóa đơn GTGT chính thức có giá chưa thuế 9.000.000 đ (cao hơn trích trước 500.000 đ), thuế GTGT 8% (720.000 đ), tổng thanh toán 9.720.000 đ và hoàn ứng tiền mặt thừa 2.280.000 đ (từ khoản tạm ứng 12tr). Hãy định khoản đầy đủ 4 bút toán kỳ tháng 02.',
    hint: '4 bút toán: (1) Bù trừ phần đã trích trước: Nợ 335 / Có 141 (8,5tr); (2) Chênh lệch tăng: Nợ 6417 / Có 141 (500k); (3) Thuế GTGT đầu vào: Nợ 1331 / Có 141 (720k); (4) Hoàn ứng tiền mặt: Nợ 1111 / Có 141 (2,28tr).',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Quyết toán chi phí công tác khác kỳ (TK 335, 1331, 141).',
    explanation:
      'Khi hóa đơn về ở kỳ sau, ta triệt tiêu số dư Có TK 335 đã trích trước (Nợ 335 / Có 141: 8,5tr), ghi bổ sung chênh lệch tăng 500k (Nợ 6417 / Có 141), khấu trừ VAT 720k đúng kỳ nhận hóa đơn (Nợ 1331 / Có 141) và thu hoàn ứng tiền mặt 2,28tr (Nợ 1111 / Có 141) -> Cả TK 335 và TK 141 đều triệt tiêu về 0!',
    expectedEntries: [
      { debitAccount: '335', creditAccount: '141', amount: 8_500_000, note: 'Bù trừ chi phí đã trích trước kỳ trước' },
      { debitAccount: '6417', creditAccount: '141', amount: 500_000, note: 'Ghi nhận chênh lệch tăng chi phí thực tế' },
      { debitAccount: '1331', creditAccount: '141', amount: 720_000, note: 'Khấu trừ thuế GTGT 8% kỳ nhận HĐ' },
      { debitAccount: '1111', creditAccount: '141', amount: 2_280_000, note: 'Thu tiền mặt hoàn ứng thừa' },
    ],
    suggestedVoucherType: 'ADVANCE_SETTLEMENT',
  },
  {
    id: 'ex-26',
    code: 'BT26',
    title: 'Quyết toán tạm ứng vượt số đã tạm ứng (công ty chi bổ sung tiền mặt)',
    module: 'Quyết toán tạm ứng',
    difficulty: 'TRUNG_BINH',
    scenario:
      'Nhân viên quản lý đã tạm ứng 5.000.000 đ, nhưng khi đi công tác có hóa đơn GTGT chi phí dịch vụ quản lý chưa thuế 6.000.000 đ, VAT 10% (600.000 đ), tổng cộng 6.600.000 đ. Công ty duyệt quyết toán toàn bộ qua TK 141 và chi bổ sung tiền mặt 1.600.000 đ cho nhân viên.',
    hint: '3 bút toán: (1) Nợ 6427 / Có 141: 6tr; (2) Nợ 1331 / Có 141: 600k; (3) Chi bổ sung: Nợ 141 / Có 1111: 1,6tr -> TK 141 triệt tiêu về 0!',
    legalBasis: 'Thông tư 99/2025/TT-BTC — Quyết toán tạm ứng chi vượt (TK 141).',
    explanation:
      'Khi chi phí thực tế (6,6tr) vượt số đã tạm ứng (5tr), công ty chi trả thêm phần chênh lệch (Nợ 141 / Có 1111: 1,6tr) để tất toán công nợ tạm ứng với nhân viên về 0.',
    expectedEntries: [
      { debitAccount: '6427', creditAccount: '141', amount: 6_000_000, note: 'Chi phí dịch vụ quản lý' },
      { debitAccount: '1331', creditAccount: '141', amount: 600_000, note: 'Thuế GTGT đầu vào 10%' },
      { debitAccount: '141', creditAccount: '1111', amount: 1_600_000, note: 'Chi bổ sung tiền mặt vượt tạm ứng' },
    ],
    suggestedVoucherType: 'ADVANCE_SETTLEMENT',
  },
];
