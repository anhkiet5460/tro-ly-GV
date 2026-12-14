# Không Gian Giáo Viên — Trợ Lý Giảng Dạy Cá Nhân

Ứng dụng web tĩnh thiết kế theo giao diện **lưới kẻ ô vuông (Graph-Paper Square Grid)**, chạy trực tiếp trên trình duyệt (hoặc GitHub Pages), dùng chung **1 API Key duy nhất** cho tất cả công cụ.

## Các mô-đun hiện có
1. **01. Chuẩn hóa bài tập lập trình (VNOJ)**: Chuẩn hóa đề (`thptdd_`), Markdown + LaTeX `~...~`, bảng test case, sinh test bằng Pyodide và xuất gói `.zip` Themis / VNOJ.
2. **02. Phân tích & Chấm bài tập lập trình**: Nạp nhiều bài nộp (`.cpp`, `.py`, `.pas`, `.zip` Themis), kiểm tra độ tương đồng, chấm song song bằng AI, xuất Word `.docx`, PDF A4, Excel `.xlsx`.
3. **03. Thiết kế KHBD Công văn 5512**: Tải lên KHBD gốc (`.docx`, `.pdf`, `.txt`), chọn bộ màu sắc thiết kế, tự động lưu thông tin giáo viên / lớp dạy / ngày ký, tùy chọn tích hợp Năng lực số, Năng lực AI, Phân hóa HS Giỏi & HS Yếu, xuất `.docx` và PDF A4.
4. **04. Kho lưu trữ cá nhân**: Lưu trữ bài tập, lịch sử chấm bài và KHBD 5512 trên IndexedDB.
5. **05. Cấu hình API & Hồ sơ GV**: Thiết lập API Key dùng chung, thông tin giáo viên mặc định, sao lưu & khôi phục `.json`.

## Địa chỉ GitHub & Triển khai
- Kho mã nguồn: `https://github.com/anhkiet5460/tro-ly-GV`
- Trang web GitHub Pages: `https://anhkiet5460.github.io/tro-ly-GV/`
- Cập nhật nhanh: nhấp đúp `deploy-github.bat` (dùng Git nếu đã cài, hoặc tự mở trang kho GitHub).

## Cách chạy trên máy cá nhân
- Nhấp đúp `start-app.bat` (hoặc chạy `python -m http.server 8080` trong thư mục này rồi mở `http://localhost:8080`).

## Cách mở rộng thêm tính năng mới
1. Tạo thư mục `src/apps/<ten-tinh-nang>/index.js` xuất đối tượng `{ id, mount(container, ctx), unmount?() }`.
2. Sử dụng các dịch vụ dùng chung trong `src/core/` (`config.js`, `aiClient.js`, `storage.js`, `fileParser.js`, `ui.js`).
3. Đăng ký thêm 1 mục vào mảng `APP_REGISTRY` trong `src/registry/apps.js`. Ô vuông mới sẽ tự động xuất hiện trên lưới.
