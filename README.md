# Lịch trình Roadtrip PWA (v1.7.1)

Ứng dụng Progressive Web App (PWA) quản lý lịch trình đường dài cho xe điện & xe xăng, tối ưu cho điện thoại di động và Android Box, hoạt động hoàn toàn ngoại tuyến (offline-first) trên GitHub Pages.

## Cấu trúc dự án

```text
.
├── index.html            # Khung giao diện HTML & các modal
├── manifest.json         # Cấu hình cài đặt PWA & Web Share Target
├── sw.js                 # Service Worker (precache toàn bộ tài nguyên offline)
├── version.json          # Thông tin phiên bản kiểm tra cập nhật tự động
├── css/
│   └── styles.css        # Motion tokens, hiệu ứng chuyển động & layout CSS
├── js/
│   ├── config.js         # Hằng số phiên bản, cấu hình mặc định & lưu trạng thái
│   ├── utils.js          # Định dạng số/giờ, Toast thông báo & Lucide icons
│   ├── vetc-tolls.js     # Bảng biểu phí Cục Đường bộ VN (20 đoạn) & dự toán VETC
│   ├── battery-chart.js  # Biểu đồ % pin SVG (Thực tế vs Dự kiến) & Google Maps multi-stop
│   ├── maps-parser.js    # Phân tích link Google Maps, tọa độ & khoảng cách đường bộ
│   ├── itinerary.js      # Tính toán tiến độ chặng, KPIs, Mốc tiếp theo & Lộ trình
│   ├── modules.js        # Trạm sạc, Checklist, Chi tiêu, xuất Zalo & Nhập/Xuất JSON
│   ├── enhancements.js   # Dark Mode, Car Mode, Trip Switcher & Ghi nhanh chi tiêu
│   ├── app.js            # Chuyển tab, cử chỉ vuốt checkpoint, Modal & khởi chạy app
│   └── pwa-updater.js    # Đăng ký Service Worker & kiểm tra bản cập nhật mới
└── icons/                # Bộ biểu tượng PWA (192px, 512px, maskable, Apple Touch)
```

## Triển khai & Cập nhật
1. Tải file `lich_trinh_pwa_v1.7.1.zip` lên GitHub (**Add file → Upload files → Commit changes**).
2. Chờ GitHub Actions tự giải nén và triển khai lên GitHub Pages (dấu tích xanh).
3. Mở app và chạm biểu tượng **Kiểm tra cập nhật** ngay đầu trang.
