// server/src/seeds/index.js
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { ensureBaseSeed } from './seedData.js';

const run = async () => {
  const resetAll = process.argv.includes('--reset');
  await connectDB();
  await ensureBaseSeed({ resetAll });
  console.log('Hoàn tất seed dữ liệu SeatPTIT (148 chỗ ngồi + tài khoản mẫu).');
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error('Lỗi seed:', err);
  process.exit(1);
});
