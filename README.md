# Lịch trình (PWA v1.2.0)

Ứng dụng web (PWA) tối ưu cho điện thoại giúp theo dõi lộ trình, ước tính tầm chạy theo % pin, quản lý kho trạm sạc và tổng hợp chi tiêu cho chuyến đi xe điện.

## Tính năng chính (v1.2.0)
- **Nạp & Xuất JSON hợp nhất (lưu đè / xuất đúng tên file đã nạp):** Gộp toàn bộ lộ trình, kho trạm sạc, chi tiêu, checklist và cấu hình tầm chạy vào 1 file `.json`. File lịch trình mẫu `lich_trinh_tet_dinh_mui_2027.json` được tách riêng để bạn lưu trên GitHub và nạp khi cài mới.
- **Thẻ ghim "Mốc tiếp theo":** Luôn hiển thị điểm dừng kế tiếp ở đầu tab Lộ trình kèm nút **Đã đến / Xuất phát tiếp** có nhập % pin để tự tính lại pin và ETA các mốc sau.
- **Tự sắp xếp Checkpoint:** Tự động sắp xếp thứ tự các mốc dừng theo `kmFromStart` khi thêm mới hoặc chỉnh sửa cự ly.
- **Chia sẻ thẳng từ Google Maps (Web Share Target):** Chọn lưu địa điểm vừa chia sẻ vào **Kho Trạm sạc** hoặc thả thẳng làm **Checkpoint** vào một chặng.
- **Chọn nhanh từ Kho Trạm sạc:** Chọn trạm đã lưu ngay bên trong popup Thêm/Sửa Checkpoint.
- **Tóm tắt gửi Zalo:** Sao chép 1 chạm bản tóm tắt tiến độ lộ trình, hiệu suất pin và chi tiêu chuẩn bố cục Zalo.

## Hướng dẫn triển khai lên GitHub Pages
1. Đẩy toàn bộ các file (`index.html`, `manifest.json`, `sw.js`, `version.json`, thư mục `icons/`) lên repository GitHub Pages của bạn.
2. Lưu kèm file `lich_trinh_tet_dinh_mui_2027.json` trên GitHub hoặc điện thoại để nạp vào app bằng nút **Nhập**.
3. Vì `manifest.json` đã đổi tên ứng dụng sang **Lịch trình** và dùng bộ icon mới, hãy gỡ icon cũ trên màn hình chính Android rồi cài đặt lại từ Chrome để áp dụng icon & tên mới ngay.
