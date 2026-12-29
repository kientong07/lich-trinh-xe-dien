# Lịch trình (PWA v1.2.2)

Ứng dụng web (PWA) tối ưu cho điện thoại giúp theo dõi lộ trình, ước tính tầm chạy theo % pin, quản lý kho trạm sạc và tổng hợp chi tiêu cho chuyến đi xe điện.

## Cập nhật v1.2.2
- **Khung "Mốc tiếp theo" dịu mắt (Phương án B):** Nền trắng, thanh viền nhấn xanh ngọc, dải tiêu đề xanh nhạt `#edf7ef` kèm chấm nhịp trạng thái, dễ đọc ngoài nắng.
- **Tối ưu không gian mobile:** Thu gọn khoảng cách đầu trang và lưới KPI để khung Mốc tiếp theo hiện sớm hơn.
- **Hiệu ứng mượt, siêu nhẹ:** Chuyển tab, mở popup và trượt mở khung nhập % pin bằng CSS thuần (chạy trên GPU, tự tắt khi máy bật Reduce Motion).
- **Tối ưu hiệu năng icon:** Quét vẽ lại icon theo từng vùng thay đổi (`refreshIcons`) giúp thao tác phản hồi nhanh hơn.
