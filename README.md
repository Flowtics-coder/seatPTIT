# SeatPTIT – Hệ thống Đặt Chỗ Tự Học 3D (Thư viện PTIT)

> **Trải nghiệm trực tiếp (Live Demo):** https://seatptit-web.onrender.com/

Ứng dụng Web Full-Stack mô phỏng không gian Thư viện PTIT **2D & 3D trực quan với 148 chỗ ngồi** (đồng giá 5.000 đ/giờ), đồng bộ trạng thái **tức thì qua Socket.IO**, hỗ trợ giữ chỗ thanh toán VietQR 5 phút, chế độ tạm rời chỗ (Away Mode), đặt lịch trước & hàng chờ, tủ đồ 16 ngăn, gợi ý ghế thông minh (Smart Finder), báo cáo chiếm chỗ, hệ thống phạt 9 bậc chống xí chỗ ảo, Quầy trực Lễ tân (`/receptionist`) và Trang Quản trị (`/admin`).

---

## 1. Kiến trúc hệ thống

| Thành phần | Công nghệ sử dụng |
| --- | --- |
| **Frontend** (`client/`) | React 18, Vite 5, Tailwind CSS, Three.js (WebGL 3D), React Router, Socket.IO Client |
| **Backend** (`server/`) | Node.js (ESM), Express, MongoDB Atlas (Mongoose), JWT, Zod, Socket.IO |

---

## 2. Các tính năng chính

- **Sơ đồ 2D & Phòng Thư viện 3D (148 ghế – 100% có ổ cắm điện):**
  - **PTIT PC (24 ghế):** `PT01` – `PT24` (khu duy nhất có sẵn PC).
  - **Khu bàn đôi (12 chỗ):** `PC01` – `PC12` (6 cặp bàn vách ngăn kín & đèn bàn).
  - **Khu ghế đơn (96 ghế):** `GD001` – `GD096` (3 dãy bàn đôi tách 2 cụm Trái – Phải, lối đi dọc chính giữa).
  - **Khu đối diện cửa sổ (16 ghế):** `CS01` – `CS16` (ngắm bầu trời & khuôn viên 3D).
  - **Nội thất & tương tác 3D:** 6 kệ sách rộng nằm ngang (2 cột × 3 hàng), dãy 16 tủ đồ liền mạch đóng/mở từng cánh cửa trực quan, Trung tâm thông tin hướng về Receptionist, Cửa ra vào, ngồi thử góc nhìn **360°**, đi bộ **FPS (`WASD`)** có va chạm AABB và giao diện **Sáng / Tối**.
- **Đồng bộ trạng thái ghế tức thì (Socket.IO):** Mọi thay đổi (giữ chỗ 5 phút, xác nhận thanh toán, hủy giữ chỗ, tự động hết hạn 5 phút, sinh viên tự Checkout, Receptionist Checkout, Admin khóa bảo trì/đổi giá) phát sự kiện `seats:updated` giúp tất cả trình duyệt cập nhật màu ghế và số liệu ngay lập tức.
- **Đặt giữ chỗ 5 phút & Thanh toán VietQR:** Giữ chỗ 5 phút (Vàng) → xác nhận thanh toán chuyển sang Đỏ và tính giờ tự động; sinh viên có thể tự bấm **Checkout ngay** trên web hoặc nhờ nhân viên tại quầy Receptionist hỗ trợ.
- **Hệ thống phạt 9 bậc chống xí chỗ ảo:** Tích lũy 3 lần giữ chỗ không thanh toán sẽ tăng dần mức khóa đặt chỗ (`5p → 30p → 1h → 12h → 1 ngày → 1 tuần → 1 tháng → 6 tháng → 1 năm`), tự động reset sau 24 giờ theo giờ Việt Nam (`UTC+7`).
- **Tính năng thư viện nâng cao:**
  - **Gợi ý ghế thông minh (Smart Finder):** Gợi ý chỗ trống / cặp ghế phù hợp theo nhu cầu và thời lượng ngồi.
  - **Đặt lịch trước & Hàng chờ (Advance Booking & Waitlist):** Đặt lịch theo khung giờ và đăng ký hàng chờ theo khu vực.
  - **Chế độ tạm rời chỗ (Away Mode), Study Buddy & Tủ đồ 16 ngăn (`L01`–`L16`):** Hỗ trợ tạm rời chỗ có giới hạn thời gian, tìm bạn học cùng khu và cấp/trả tủ đồ kèm mã PIN đồng bộ realtime.
  - **Báo cáo chiếm chỗ & Ngăn trượt lịch sử:** Gửi báo cáo kèm ảnh bằng chứng tới quầy trực; xem & lọc lịch sử phiên ngồi qua ngăn trượt (History Drawer).
- **Quầy trực Receptionist (`/receptionist`):** Theo dõi các phiên đang ngồi/chờ thanh toán, Checkout nhanh theo Mã ghế / MSV / Mã Checkout (`CK-...`), xử lý báo cáo chiếm chỗ, quản lý tủ đồ, tra cứu lịch sử và gỡ cấm tài khoản.
- **Trang Quản trị Admin (`/admin`):** Dành riêng cho tài khoản `role === 'admin'` với 3 tab:
  1. **Thống kê & Khung giờ:** KPI doanh thu, lượt đặt chỗ, tỷ lệ lấp đầy theo 4 khu, biểu đồ cột 24 khung giờ, phân tích hành vi (No-show / Overstay) và cấu hình vận hành thư viện.
  2. **Quản lý Ghế & Giá:** Lọc/tìm 148 ghế, bật/tắt khóa bảo trì ghế realtime và chỉnh đơn giá theo từng ghế hoặc cả khu vực.
  3. **Phân quyền Tài khoản:** Quản lý người dùng và chuyển đổi nhanh vai trò (`student` / `receptionist` / `admin`).

---

## 3. Hướng dẫn cài đặt & chạy Local

### Bước 1: Cấu hình biến môi trường Backend
Tạo file `server/.env` từ mẫu `server/.env.example`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/seatptit?retryWrites=true&w=majority
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
```

### Bước 2: Khởi chạy Backend (Cổng `5000`)
```powershell
cd server
npm install
npm run dev
```
*(Khi khởi động, server tự động kết nối MongoDB, đồng bộ 148 ghế và seed sẵn các tài khoản kiểm thử nếu chưa tồn tại. Có thể chạy thủ công bằng `npm run seed`.)*

### Bước 3: Khởi chạy Frontend (Cổng `5173`)
Mở terminal thứ 2 tại thư mục gốc dự án:
```powershell
cd client
npm install
npm run dev
```

Truy cập ứng dụng tại: **http://localhost:5173**

---

## 4. Tài khoản kiểm thử mặc định

| Vai trò | Email | Mã SV / NV | Mật khẩu |
| --- | --- | --- | --- |
| **Admin** | `admin@ptit.edu.vn` | `ADMIN01` | `123456` |
| **Receptionist** | `receptionist@ptit.edu.vn` | `STAFF01` | `123456` |

*(Sinh viên có thể tự đăng ký tài khoản mới ngay tại màn hình đăng nhập `/auth`.)*
