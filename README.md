# Lịch trình (PWA v1.2.3)

Ứng dụng web (PWA) tối ưu cho điện thoại giúp theo dõi lộ trình, ước tính tầm chạy theo % pin, quản lý kho trạm sạc và tổng hợp chi tiêu cho chuyến đi xe điện.

## Cập nhật v1.2.3
- **Đồng bộ biểu đồ chi tiêu:** Cột cơ cấu theo danh mục tự động hiển thị cả các danh mục cũ (như `Sạc điện VF 6`) khi nạp lại file JSON phiên bản trước.
- **Dọn mã thừa:** Gỡ bỏ hoàn toàn các đoạn xử lý sự kiện bảng giá VETC không còn dùng.
- **Tối ưu hiệu năng icon:** Áp dụng `refreshIcons(root)` giới hạn theo từng vùng thay đổi ở toàn bộ các tab và hộp thoại.
- **Chạy offline ổn định hơn:** Service Worker (`sw.js`) lưu bộ nhớ đệm cho các tài nguyên CDN (`tailwindcss`, `lucide`, `Google Fonts`) để giữ nguyên giao diện khi mất sóng.
