# Hành Trình Tết Đinh Mùi 2027 (PWA · v1.0.0)

Bộ file đã sẵn sàng để deploy lên **GitHub Pages** và cài thành ứng dụng từ **Chrome**.

## Cấu trúc thư mục
- `index.html` — Giao diện chính (từ bản mới nhất, đã gắn PWA & thanh phiên bản)
- `manifest.json` — Khai báo tên app, màu nền và icon cài đặt
- `sw.js` — Service Worker hỗ trợ offline & quản lý cache theo version
- `version.json` — File phiên bản để app tự phát hiện bản cập nhật mới
- `icons/` — Bộ icon PNG (`192×192`, `512×512`, `maskable`, `apple-touch-icon`)

## 1. Deploy lên GitHub Pages
1. Tạo 1 repository mới trên GitHub (ví dụ: `tet-2027-tracker`).
2. Giải nén toàn bộ file trong thư mục này và **upload thẳng vào root** của repository (cùng cấp với `index.html`).
3. Vào **Settings → Pages → Build and deployment → Source: Deploy from a branch**, chọn branch `main` và folder `/ (root)` → **Save**.
4. Sau 1–2 phút, mở link `https://<ten-github>.github.io/tet-2027-tracker/`.

## 2. Cài app từ Chrome (Android)
1. Mở link GitHub Pages bằng **Chrome**.
2. Bấm dấu **⋮** (góc trên phải) → **Cài đặt ứng dụng** hoặc **Thêm vào màn hình chính**.
3. Mở icon trên màn hình chính để dùng toàn màn hình như app gốc.

## 3. Cách nâng version khi sửa app
Mỗi lần cập nhật code mới, đổi **cùng 1 số phiên bản** (ví dụ `1.0.0` → `1.1.0`) ở 3 chỗ:
1. `version.json` (`"version": "1.1.0"` + ghi chú thay đổi)
2. `sw.js` (`const APP_VERSION = '1.1.0';`)
3. `index.html` (`const APP_VERSION = '1.1.0';` và dòng `Phiên bản v1.1.0`)

Khi người dùng mở app (hoặc bấm **Kiểm tra cập nhật**), app sẽ hiện thanh thông báo **Đã có bản mới** để tải lại — toàn bộ dữ liệu lịch trình trong `localStorage` vẫn được giữ nguyên.
