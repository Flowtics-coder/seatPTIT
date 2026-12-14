// server/src/seeds/index.js
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';

const run = async () => {
  await connectDB();
  console.log('Seed script sẵn sàng (chưa có dữ liệu mẫu).');
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error('Lỗi seed:', err);
  process.exit(1);
});
