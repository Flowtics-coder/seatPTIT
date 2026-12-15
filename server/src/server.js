// server/src/server.js
import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './config/socket.js';
import { ensureBaseSeed } from './seeds/seedData.js';
import { expireOverdueBookings } from './services/booking.service.js';

const start = async () => {
  await connectDB();
  await ensureBaseSeed();

  // Tự động quét & giải phóng ghế quá 5 phút chưa thanh toán mỗi 5 giây
  const sweepInterval = setInterval(() => {
    expireOverdueBookings().catch((err) => {
      console.error('Lỗi quét giữ chỗ quá hạn:', err.message);
    });
  }, 5000);
  sweepInterval.unref?.();

  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(`SeatPTIT Server (+ Socket.IO) chạy tại http://localhost:${env.PORT}`);
  });
};

start().catch((err) => {
  console.error('Không thể khởi động server:', err.message);
  process.exit(1);
});
