# MISA AMIS Kế toán Local — Thực hành Thông tư 99/2025/TT-BTC

Ứng dụng web kế toán doanh nghiệp mô phỏng **MISA AMIS Kế toán**, cập nhật chuẩn **Thông tư 99/2025/TT-BTC** (hiệu lực từ 01/01/2026 thay thế Thông tư 200/2014/TT-BTC).

- **100% lưu cục bộ trên trình duyệt (IndexedDB)** + hỗ trợ **Xuất / Nhập file sao lưu JSON**.
- **Deploy miễn phí lên Vercel / GitHub Pages** không cần server hay database ngoài.
- Tích hợp sẵn **Dữ liệu Công ty mẫu Thương mại & Dịch vụ 2026 (cân đối 100%, 22 đối tượng, 20 chứng từ kèm Hóa đơn/Bill)** và **26 Bài tập thực hành tự động chấm định khoản Nợ/Có**.

---

## Tính năng đầy đủ (13 phân hệ)

1. **Tổng quan (Dashboard):** Biểu đồ Doanh thu – Chi phí – Lợi nhuận, cơ cấu tiền (111 / 112 / 128), công nợ, tồn kho và chỉ báo cân đối sổ sách.
2. **Tiền mặt (TK 111):** Phiếu thu (`PT`), Phiếu chi (`PC`), Sổ quỹ tiền mặt (`S07-DN`).
3. **Tiền gửi không kỳ hạn (TK 112 — đổi tên theo TT99):** Báo Có (`BC`), Báo Nợ (`BN`), danh sách TK ngân hàng, Sổ tiền gửi (`S08-DN`).
4. **Mua hàng (TK 331):** Chứng từ mua hàng tự tách VAT 1331, Tổng hợp công nợ phải trả NCC.
5. **Bán hàng (TK 131):** Chứng từ bán hàng tự sinh đồng thời Doanh thu (`511`), Thuế đầu ra (`33311`), Giá vốn (`632/1561`) & công nợ KH.
6. **Quản lý kho:** Nhập kho (`NK`), Xuất kho (`XK`), Báo cáo Nhập – Xuất – Tồn (so sánh tức thì **Bình quân gia quyền** & **FIFO**).
7. **Thuế GTGT:** Bảng kê hóa đơn mua vào / bán ra, Tờ khai `01/GTGT` và nút **Khấu trừ thuế GTGT cuối kỳ** (`Nợ 33311 / Có 1331`).
8. **TSCĐ & CCDC:** Ghi tăng, theo dõi giá trị còn lại, tự động trích khấu hao (`214`) / phân bổ (`242`) theo tháng.
9. **Tiền lương & Bảo hiểm:** Bảng lương tự động tính BHXH/BHYT/BHTN/KPCĐ (NLĐ 10,5% • DN 23,5%), Thuế TNCN lũy tiến 7 bậc và hạch toán vào sổ cái (`334`, `338`, `3335`).
10. **Tổng hợp:** Chứng từ nghiệp vụ khác (`NVK`), **Quyết toán tạm ứng & Chi phí công tác (`QTTU`)** (bắt buộc Hóa đơn/Bill, hỗ trợ hạch toán **Cùng kỳ** & **Khác kỳ qua TK 335**, tự động **Hoàn ứng & Ghi sổ**), **Kết chuyển lãi lỗ cuối kỳ** (`5xx, 6xx, 7xx, 8xx → 911 → 4212`), Khóa sổ kỳ kế toán.
11. **Báo cáo tài chính & Sổ sách (TT99/2025/TT-BTC):**
    - `B01-DN`: **Báo cáo tình hình tài chính** (tên mới thay Bảng cân đối kế toán, cân đối Mã 280 = Mã 440).
    - `B02-DN`: Báo cáo kết quả hoạt động kinh doanh.
    - `B03-DN`: Báo cáo lưu chuyển tiền tệ (phương pháp trực tiếp).
    - `S06-DN`: Bảng cân đối tài khoản.
    - `S03a-DN`: Sổ nhật ký chung & `S03b-DN`: Sổ cái tài khoản.
    - Hỗ trợ **In / Lưu PDF** và **Xuất Excel (CSV)**.
12. **Danh mục:** Hệ thống tài khoản Phụ lục II TT99 (có sẵn TK mới `215`, `2414`, `332`, `82111`, `82112`, cho phép tự mở tiết khoản), Khách hàng, Nhà cung cấp, Nhân viên, Vật tư & Ngân hàng.
13. **Thực hành định khoản:** 26 tình huống thực tế thuần Thương mại & Dịch vụ (Cơ bản, Trung bình, Nâng cao, Công tác phí cùng/khác kỳ, Quyết toán tạm ứng, Điểm mới TT99/2025), tự động chấm điểm, giải thích pháp lý và cho phép ghi thẳng vào sổ.

---

## Chạy cục bộ (Local)

```bash
npm install
npm run dev
```

Mở trình duyệt tại địa chỉ Vite hiển thị (mặc định `http://localhost:5173`).

Chạy kiểm thử tự động engine kế toán:

```bash
npm test
```

Build bản production:

```bash
npm run build
```

---

## Hướng dẫn đưa lên GitHub & Deploy Vercel (Miễn phí)

1. Tạo một repository mới (trống) trên GitHub (ví dụ `misa-amis-local-tt99`).
2. Chạy lệnh đẩy code lên GitHub:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<TEN_GITHUB_CUA_BAN>/misa-amis-local-tt99.git
   git push -u origin main
   ```
3. Đăng nhập [Vercel](https://vercel.com) → chọn **Add New… → Project** → Import repository vừa tạo.
4. Giữ nguyên cấu hình mặc định (Framework: **Vite**, Build Command: `npm run build`, Output Directory: `dist`) rồi bấm **Deploy**.
