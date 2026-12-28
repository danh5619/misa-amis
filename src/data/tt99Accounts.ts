import type { Account } from '../types/accounting';

/**
 * Hệ thống tài khoản kế toán doanh nghiệp theo Phụ lục II — Thông tư 99/2025/TT-BTC
 * (Hiệu lực từ 01/01/2026, thay thế Thông tư 200/2014/TT-BTC).
 *
 * Lưu ý nghiệp vụ quan trọng của TT99/2025/TT-BTC:
 * - Bổ sung TK 215 (Tài sản sinh học), TK 2414 (Nâng cấp, cải tạo TSCĐ), TK 332 (Phải trả cổ tức, lợi nhuận),
 *   TK 82111 & 82112 (Thuế TNDN bổ sung theo thuế tối thiểu toàn cầu).
 * - Đổi tên TK 112: "Tiền gửi ngân hàng" -> "Tiền gửi không kỳ hạn".
 * - Bỏ khỏi danh mục chuẩn: TK 161, 417, 441, 461, 466, 611, 631.
 * - Trao quyền tự chủ cho DN tự mở/sửa tiết khoản chi tiết qua Quy chế hạch toán nội bộ.
 */
export const TT99_REMOVED_FROM_TT200 = [
  { code: '161', oldName: 'Chi sự nghiệp', note: 'Lược bỏ khỏi hệ thống tài khoản doanh nghiệp chuẩn TT99.' },
  { code: '417', oldName: 'Quỹ hỗ trợ sắp xếp doanh nghiệp', note: 'Lược bỏ; nếu còn số dư xử lý theo quy định chuyển tiếp.' },
  { code: '441', oldName: 'Nguồn vốn đầu tư xây dựng cơ bản', note: 'Lược bỏ khỏi hệ thống tài khoản chuẩn TT99.' },
  { code: '461', oldName: 'Nguồn kinh phí sự nghiệp', note: 'Lược bỏ khỏi hệ thống tài khoản doanh nghiệp.' },
  { code: '466', oldName: 'Nguồn kinh phí đã hình thành TSCĐ', note: 'Lược bỏ khỏi hệ thống tài khoản doanh nghiệp.' },
  { code: '611', oldName: 'Mua hàng', note: 'Lược bỏ phương pháp kiểm kê định kỳ cũ trên TK 611.' },
  { code: '631', oldName: 'Giá thành sản xuất', note: 'Lược bỏ; tập hợp chi phí sản xuất qua nhóm 621/622/627 -> 154.' },
];

export function createTT99Accounts(): Account[] {
  const base: Omit<Account, 'openingDebit' | 'openingCredit'>[] = [
    // LOẠI 1: TÀI SẢN NGẮN HẠN
    { code: '111', name: 'Tiền mặt', category: 'ASSET', normalSide: 'DEBIT', isDetail: false, tt99Tag: 'UPDATED', tt99Note: 'TT99 cho phép DN tự chủ mở tiết khoản chi tiết theo nhu cầu quản trị.' },
    { code: '1111', name: 'Tiền Việt Nam', category: 'ASSET', normalSide: 'DEBIT', parentCode: '111', isDetail: true },
    { code: '1112', name: 'Ngoại tệ', category: 'ASSET', normalSide: 'DEBIT', parentCode: '111', isDetail: true },
    { code: '112', name: 'Tiền gửi không kỳ hạn', category: 'ASSET', normalSide: 'DEBIT', isDetail: false, tt99Tag: 'RENAMED', tt99Note: 'Đổi tên từ "Tiền gửi ngân hàng" (TT200) thành "Tiền gửi không kỳ hạn" (TT99).' },
    { code: '1121', name: 'Tiền Việt Nam (không kỳ hạn)', category: 'ASSET', normalSide: 'DEBIT', parentCode: '112', isDetail: true },
    { code: '1122', name: 'Ngoại tệ (không kỳ hạn)', category: 'ASSET', normalSide: 'DEBIT', parentCode: '112', isDetail: true },
    { code: '113', name: 'Tiền đang chuyển', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },

    { code: '121', name: 'Chứng khoán kinh doanh', category: 'ASSET', normalSide: 'DEBIT', isDetail: true, tt99Tag: 'UPDATED', tt99Note: 'Chi phí mua chứng khoán kinh doanh trực tiếp ghi nhận vào chi phí tài chính.' },
    { code: '128', name: 'Đầu tư nắm giữ đến ngày đáo hạn', category: 'ASSET', normalSide: 'DEBIT', isDetail: false, tt99Tag: 'UPDATED', tt99Note: 'Tiền gửi có kỳ hạn hạch toán vào TK 1281; lãi cộng dồn phản ánh rõ bản chất dòng vốn.' },
    { code: '1281', name: 'Tiền gửi có kỳ hạn', category: 'ASSET', normalSide: 'DEBIT', parentCode: '128', isDetail: true },
    { code: '1288', name: 'Các khoản đầu tư khác nắm giữ đến ngày đáo hạn', category: 'ASSET', normalSide: 'DEBIT', parentCode: '128', isDetail: true },

    { code: '131', name: 'Phải thu của khách hàng', category: 'ASSET', normalSide: 'BOTH', isDetail: true },
    { code: '133', name: 'Thuế GTGT được khấu trừ', category: 'ASSET', normalSide: 'DEBIT', isDetail: false },
    { code: '1331', name: 'Thuế GTGT được khấu trừ của hàng hóa, dịch vụ', category: 'ASSET', normalSide: 'DEBIT', parentCode: '133', isDetail: true },
    { code: '1332', name: 'Thuế GTGT được khấu trừ của TSCĐ', category: 'ASSET', normalSide: 'DEBIT', parentCode: '133', isDetail: true },
    { code: '136', name: 'Phải thu nội bộ', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '138', name: 'Phải thu khác', category: 'ASSET', normalSide: 'DEBIT', isDetail: false },
    { code: '1381', name: 'Tài sản thiếu chờ xử lý', category: 'ASSET', normalSide: 'DEBIT', parentCode: '138', isDetail: true },
    { code: '1388', name: 'Phải thu khác', category: 'ASSET', normalSide: 'DEBIT', parentCode: '138', isDetail: true },
    { code: '141', name: 'Tạm ứng', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },

    { code: '151', name: 'Hàng mua đang đi đường', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '152', name: 'Nguyên liệu, vật liệu', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '153', name: 'Công cụ, dụng cụ', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '154', name: 'Chi phí sản xuất, kinh doanh dở dang', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '155', name: 'Thành phẩm', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '156', name: 'Hàng hóa', category: 'ASSET', normalSide: 'DEBIT', isDetail: false },
    { code: '1561', name: 'Giá mua hàng hóa', category: 'ASSET', normalSide: 'DEBIT', parentCode: '156', isDetail: true },
    { code: '1562', name: 'Chi phí thu mua hàng hóa', category: 'ASSET', normalSide: 'DEBIT', parentCode: '156', isDetail: true },
    { code: '157', name: 'Hàng gửi đi bán', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },

    // LOẠI 2: TÀI SẢN DÀI HẠN
    { code: '211', name: 'Tài sản cố định hữu hình', category: 'ASSET', normalSide: 'DEBIT', isDetail: false },
    { code: '2111', name: 'Nhà cửa, vật kiến trúc', category: 'ASSET', normalSide: 'DEBIT', parentCode: '211', isDetail: true },
    { code: '2112', name: 'Máy móc, thiết bị', category: 'ASSET', normalSide: 'DEBIT', parentCode: '211', isDetail: true },
    { code: '2113', name: 'Phương tiện vận tải, truyền dẫn', category: 'ASSET', normalSide: 'DEBIT', parentCode: '211', isDetail: true },
    { code: '2114', name: 'Thiết bị, dụng cụ quản lý', category: 'ASSET', normalSide: 'DEBIT', parentCode: '211', isDetail: true },
    { code: '213', name: 'Tài sản cố định vô hình', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '214', name: 'Hao mòn tài sản cố định', category: 'ASSET', normalSide: 'CREDIT', isDetail: false },
    { code: '2141', name: 'Hao mòn TSCĐ hữu hình', category: 'ASSET', normalSide: 'CREDIT', parentCode: '214', isDetail: true },
    { code: '2143', name: 'Hao mòn TSCĐ vô hình', category: 'ASSET', normalSide: 'CREDIT', parentCode: '214', isDetail: true },

    // TÀI KHOẢN MỚI TT99: 215 TÀI SẢN SINH HỌC
    { code: '215', name: 'Tài sản sinh học', category: 'ASSET', normalSide: 'DEBIT', isDetail: false, tt99Tag: 'NEW', tt99Note: 'Tài khoản cấp 1 hoàn toàn mới tại Thông tư 99/2025/TT-BTC phản ánh vật nuôi, cây trồng nông nghiệp.' },
    { code: '2151', name: 'Súc vật nuôi cho sản phẩm định kỳ', category: 'ASSET', normalSide: 'DEBIT', parentCode: '215', isDetail: false, tt99Tag: 'NEW' },
    { code: '21511', name: 'Súc vật nuôi định kỳ chưa trưởng thành', category: 'ASSET', normalSide: 'DEBIT', parentCode: '2151', isDetail: true, tt99Tag: 'NEW' },
    { code: '21512', name: 'Súc vật nuôi định kỳ đã trưởng thành', category: 'ASSET', normalSide: 'DEBIT', parentCode: '2151', isDetail: true, tt99Tag: 'NEW' },
    { code: '2152', name: 'Súc vật nuôi lấy sản phẩm một lần', category: 'ASSET', normalSide: 'DEBIT', parentCode: '215', isDetail: true, tt99Tag: 'NEW' },
    { code: '2153', name: 'Cây trồng theo mùa vụ hoặc lấy sản phẩm một lần', category: 'ASSET', normalSide: 'DEBIT', parentCode: '215', isDetail: true, tt99Tag: 'NEW' },

    { code: '217', name: 'Bất động sản đầu tư', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '221', name: 'Đầu tư vào công ty con', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '222', name: 'Đầu tư vào công ty liên doanh, liên kết', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '228', name: 'Đầu tư góp vốn vào đơn vị khác', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '229', name: 'Dự phòng tổn thất tài sản', category: 'ASSET', normalSide: 'CREDIT', isDetail: false },
    { code: '2293', name: 'Dự phòng phải thu khó đòi', category: 'ASSET', normalSide: 'CREDIT', parentCode: '229', isDetail: true },
    { code: '2294', name: 'Dự phòng giảm giá hàng tồn kho', category: 'ASSET', normalSide: 'CREDIT', parentCode: '229', isDetail: true },
    { code: '241', name: 'Xây dựng cơ bản dở dang', category: 'ASSET', normalSide: 'DEBIT', isDetail: false },
    { code: '2411', name: 'Mua sắm TSCĐ', category: 'ASSET', normalSide: 'DEBIT', parentCode: '241', isDetail: true },
    { code: '2412', name: 'Xây dựng cơ bản', category: 'ASSET', normalSide: 'DEBIT', parentCode: '241', isDetail: true },
    { code: '2413', name: 'Sửa chữa lớn TSCĐ', category: 'ASSET', normalSide: 'DEBIT', parentCode: '241', isDetail: true },
    { code: '2414', name: 'Nâng cấp, cải tạo TSCĐ', category: 'ASSET', normalSide: 'DEBIT', parentCode: '241', isDetail: true, tt99Tag: 'NEW', tt99Note: 'Tài khoản mới tại TT99 tập hợp chi phí nâng cấp, cải tạo làm tăng lợi ích kinh tế TSCĐ.' },
    { code: '242', name: 'Chi phí trả trước', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '243', name: 'Tài sản thuế thu nhập hoãn lại', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },
    { code: '244', name: 'Cầm cố, thế chấp, ký quỹ, ký cược', category: 'ASSET', normalSide: 'DEBIT', isDetail: true },

    // LOẠI 3: NỢ PHẢI TRẢ
    { code: '331', name: 'Phải trả cho người bán', category: 'LIABILITY', normalSide: 'BOTH', isDetail: true },
    { code: '332', name: 'Phải trả cổ tức, lợi nhuận', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: true, tt99Tag: 'NEW', tt99Note: 'Tài khoản mới tại TT99 tách riêng khỏi TK 3388 để theo dõi nghĩa vụ cổ tức/lợi nhuận phải trả.' },
    { code: '333', name: 'Thuế và các khoản phải nộp Nhà nước', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: false },
    { code: '3331', name: 'Thuế giá trị gia tăng phải nộp', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '333', isDetail: false },
    { code: '33311', name: 'Thuế GTGT đầu ra', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '3331', isDetail: true },
    { code: '33312', name: 'Thuế GTGT hàng nhập khẩu', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '3331', isDetail: true },
    { code: '3334', name: 'Thuế thu nhập doanh nghiệp', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '333', isDetail: true },
    { code: '3335', name: 'Thuế thu nhập cá nhân', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '333', isDetail: true },
    { code: '3338', name: 'Thuế bảo vệ môi trường và các loại thuế, phí khác', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '333', isDetail: true },
    { code: '334', name: 'Phải trả người lao động', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: true },
    { code: '335', name: 'Chi phí phải trả', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: true },
    { code: '338', name: 'Phải trả, phải nộp khác', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: false },
    { code: '3382', name: 'Kinh phí công đoàn', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '338', isDetail: true },
    { code: '3383', name: 'Bảo hiểm xã hội', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '338', isDetail: true },
    { code: '3384', name: 'Bảo hiểm y tế', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '338', isDetail: true },
    { code: '3386', name: 'Bảo hiểm thất nghiệp', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '338', isDetail: true },
    { code: '3387', name: 'Doanh thu chưa thực hiện', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '338', isDetail: true },
    { code: '3388', name: 'Phải trả, phải nộp khác', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '338', isDetail: true },
    { code: '341', name: 'Vay và nợ thuê tài chính', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: false },
    { code: '3411', name: 'Các khoản đi vay', category: 'LIABILITY', normalSide: 'CREDIT', parentCode: '341', isDetail: true },
    { code: '344', name: 'Nhận ký quỹ, ký cược', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: true },
    { code: '347', name: 'Thuế thu nhập hoãn lại phải trả', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: true },
    { code: '352', name: 'Dự phòng phải trả', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: true },
    { code: '353', name: 'Quỹ khen thưởng, phúc lợi', category: 'LIABILITY', normalSide: 'CREDIT', isDetail: true },

    // LOẠI 4: VỐN CHỦ SỞ HỮU
    { code: '411', name: 'Vốn đầu tư của chủ sở hữu', category: 'EQUITY', normalSide: 'CREDIT', isDetail: false },
    { code: '4111', name: 'Vốn góp của chủ sở hữu', category: 'EQUITY', normalSide: 'CREDIT', parentCode: '411', isDetail: true },
    { code: '4112', name: 'Thặng dư vốn cổ phần', category: 'EQUITY', normalSide: 'CREDIT', parentCode: '411', isDetail: true },
    { code: '413', name: 'Chênh lệch tỷ giá hối đoái', category: 'EQUITY', normalSide: 'BOTH', isDetail: true },
    { code: '414', name: 'Quỹ đầu tư phát triển', category: 'EQUITY', normalSide: 'CREDIT', isDetail: true },
    { code: '418', name: 'Các quỹ khác thuộc vốn chủ sở hữu', category: 'EQUITY', normalSide: 'CREDIT', isDetail: true },
    { code: '419', name: 'Cổ phiếu quỹ', category: 'EQUITY', normalSide: 'DEBIT', isDetail: true },
    { code: '421', name: 'Lợi nhuận sau thuế chưa phân phối', category: 'EQUITY', normalSide: 'BOTH', isDetail: false },
    { code: '4211', name: 'Lợi nhuận sau thuế chưa phân phối năm trước', category: 'EQUITY', normalSide: 'BOTH', parentCode: '421', isDetail: true },
    { code: '4212', name: 'Lợi nhuận sau thuế chưa phân phối năm nay', category: 'EQUITY', normalSide: 'BOTH', parentCode: '421', isDetail: true },

    // LOẠI 5: DOANH THU
    { code: '511', name: 'Doanh thu bán hàng và cung cấp dịch vụ', category: 'REVENUE', normalSide: 'CREDIT', isDetail: false },
    { code: '5111', name: 'Doanh thu bán hàng hóa', category: 'REVENUE', normalSide: 'CREDIT', parentCode: '511', isDetail: true },
    { code: '5112', name: 'Doanh thu bán các thành phẩm', category: 'REVENUE', normalSide: 'CREDIT', parentCode: '511', isDetail: true },
    { code: '5113', name: 'Doanh thu cung cấp dịch vụ', category: 'REVENUE', normalSide: 'CREDIT', parentCode: '511', isDetail: true },
    { code: '515', name: 'Doanh thu hoạt động tài chính', category: 'REVENUE', normalSide: 'CREDIT', isDetail: true },
    { code: '521', name: 'Các khoản giảm trừ doanh thu', category: 'REVENUE', normalSide: 'DEBIT', isDetail: false },
    { code: '5211', name: 'Chiết khấu thương mại', category: 'REVENUE', normalSide: 'DEBIT', parentCode: '521', isDetail: true },
    { code: '5212', name: 'Hàng bán bị trả lại', category: 'REVENUE', normalSide: 'DEBIT', parentCode: '521', isDetail: true },
    { code: '5213', name: 'Giảm giá hàng bán', category: 'REVENUE', normalSide: 'DEBIT', parentCode: '521', isDetail: true },

    // LOẠI 6: CHI PHÍ SẢN XUẤT, KINH DOANH
    { code: '621', name: 'Chi phí nguyên liệu, vật liệu trực tiếp', category: 'EXPENSE', normalSide: 'DEBIT', isDetail: true },
    { code: '622', name: 'Chi phí nhân công trực tiếp', category: 'EXPENSE', normalSide: 'DEBIT', isDetail: true },
    { code: '627', name: 'Chi phí sản xuất chung', category: 'EXPENSE', normalSide: 'DEBIT', isDetail: true },
    { code: '632', name: 'Giá vốn hàng bán', category: 'EXPENSE', normalSide: 'DEBIT', isDetail: true },
    { code: '635', name: 'Chi phí tài chính', category: 'EXPENSE', normalSide: 'DEBIT', isDetail: true },
    { code: '641', name: 'Chi phí bán hàng', category: 'EXPENSE', normalSide: 'DEBIT', isDetail: false },
    { code: '6411', name: 'Chi phí nhân viên bán hàng', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '641', isDetail: true },
    { code: '6414', name: 'Chi phí khấu hao TSCĐ bán hàng', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '641', isDetail: true },
    { code: '6417', name: 'Chi phí dịch vụ mua ngoài (bán hàng)', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '641', isDetail: true },
    { code: '6418', name: 'Chi phí bằng tiền khác (bán hàng)', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '641', isDetail: true },
    { code: '642', name: 'Chi phí quản lý doanh nghiệp', category: 'EXPENSE', normalSide: 'DEBIT', isDetail: false },
    { code: '6421', name: 'Chi phí nhân viên quản lý', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '642', isDetail: true },
    { code: '6423', name: 'Chi phí đồ dùng văn phòng', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '642', isDetail: true },
    { code: '6424', name: 'Chi phí khấu hao TSCĐ quản lý', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '642', isDetail: true },
    { code: '6425', name: 'Thuế, phí và lệ phí', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '642', isDetail: true },
    { code: '6426', name: 'Chi phí dự phòng', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '642', isDetail: true },
    { code: '6427', name: 'Chi phí dịch vụ mua ngoài (quản lý)', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '642', isDetail: true },
    { code: '6428', name: 'Chi phí bằng tiền khác (quản lý)', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '642', isDetail: true },

    // LOẠI 7: THU NHẬP KHÁC
    { code: '711', name: 'Thu nhập khác', category: 'REVENUE', normalSide: 'CREDIT', isDetail: true },

    // LOẠI 8: CHI PHÍ KHÁC & THUẾ TNDN
    { code: '811', name: 'Chi phí khác', category: 'EXPENSE', normalSide: 'DEBIT', isDetail: true },
    { code: '821', name: 'Chi phí thuế thu nhập doanh nghiệp', category: 'EXPENSE', normalSide: 'DEBIT', isDetail: false },
    { code: '8211', name: 'Chi phí thuế TNDN hiện hành', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '821', isDetail: false },
    { code: '82111', name: 'Chi phí thuế TNDN hiện hành theo Luật Thuế TNDN', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '8211', isDetail: true, tt99Tag: 'NEW', tt99Note: 'Tách tiết khoản cấp 3 tại TT99 để phân biệt với thuế TNDN tối thiểu toàn cầu (82112).' },
    { code: '82112', name: 'Chi phí thuế TNDN bổ sung theo thuế tối thiểu toàn cầu', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '8211', isDetail: true, tt99Tag: 'NEW', tt99Note: 'Tài khoản mới tại Thông tư 99/2025/TT-BTC cho Pillar 2 (Thuế tối thiểu toàn cầu).' },
    { code: '8212', name: 'Chi phí thuế TNDN hoãn lại', category: 'EXPENSE', normalSide: 'DEBIT', parentCode: '821', isDetail: true },

    // LOẠI 9: XÁC ĐỊNH KẾT QUẢ KINH DOANH
    { code: '911', name: 'Xác định kết quả kinh doanh', category: 'INCOME_SUMMARY', normalSide: 'BOTH', isDetail: true },
  ];

  return base.map((acc) => ({
    ...acc,
    openingDebit: 0,
    openingCredit: 0,
  }));
}
