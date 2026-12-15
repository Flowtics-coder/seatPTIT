# SeatPTIT – Hệ thống Đặt Chỗ Tự Học 3D (Thư viện PTIT)

Ứng dụng Full-Stack (React + Vite + Three.js + Express + MongoDB) mô phỏng **không gian 3D chân thực chuẩn sơ đồ 164 chỗ ngồi** của Thư viện PTIT, hỗ trợ zoom góc nhìn 360° & di chuyển tự do bằng bàn phím `WASD` như game 3D, giữ chỗ 5 phút thanh toán VietQR, tính giờ tự động và **nút Checkout trực tiếp ngay sau khi thanh toán**, hệ thống chống xí chỗ ảo theo giờ Việt Nam và giao diện Sáng / Tối.

## Bố cục 164 chỗ ngồi & tiện ích
- **100% vị trí (164/164)** đều có **ổ cắm điện**.
- **PTIT PC (24 ghế)**: `PT01` – `PT24` (**duy nhất khu này có sẵn PC** & ổ điện).
- **Khu bàn đôi • 12 chỗ (6 cặp đối nhau)**: `PC01` – `PC12` (bàn vách ngăn, đèn bàn, ổ điện — không có PC).
- **Khu ghế đơn (112 ghế)**: `GD001` – `GD112` (8 hàng × 14 cột, mỗi chỗ có ghế + bàn cá nhân + ổ điện).
- **Khu đối diện cửa sổ (16 ghế)**: `CS01` – `CS16` (hướng thẳng ra cửa sổ kính ngắm bầu trời & khuôn viên 3D, có ổ điện).
- **Tiện ích / Khu chức năng**: 7 Kệ sách (`2 + 2 + 3`), Trung tâm thông tin, Tủ đồ (16 ngăn), Khu Receptionist, Cửa vào & Cửa sổ kính toàn cảnh trên khuôn viên vuông 3D kèm bầu trời 360°.

## Cách chạy Local

Mở **2 terminal** tại thư mục gốc `seatPTIT-main`:

### 1. Khởi chạy Backend (Port 5000)
```powershell
cd server
npm install
npm run seed   # (Tùy chọn - server cũng tự seed 164 ghế & tài khoản mẫu nếu DB trống)
npm run dev
```

### 2. Khởi chạy Frontend (Port 5173)
```powershell
cd client
npm install
npm run dev
```

Mở trình duyệt tại: **http://localhost:5173**

> Hoặc sau khi `npm run build` ở thư mục `client`, bạn có thể chạy duy nhất backend (`cd server; npm start`) và truy cập trực tiếp tại **http://localhost:5000**.

## Đăng ký & Sử dụng
- Truy cập màn hình đăng nhập và chọn **Đăng ký tài khoản** để tạo tài khoản sinh viên mới trước khi vào đặt chỗ.
- Trong chế độ **Di chuyển FPS**: dùng `WASD` đi lại (có va chạm vật lý), lia chuột xoay 360°, bấm **`E`** chọn chỗ đặt hoặc mở/đóng tủ đồ, bấm **`F`** để ngồi thử ghế.

## Cơ sở dữ liệu MongoDB
- Kết nối tới cùng cụm MongoDB Atlas của dự án Bếp Nhà nhưng lưu tách biệt hoàn toàn ở database **`seatptit`** (cấu hình trong `server/.env`).
