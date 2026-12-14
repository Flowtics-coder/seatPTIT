// server/src/server.js
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';

const start = async () => {
  await connectDB();
  app.listen(env.PORT, () => console.log(`Server chạy tại http://localhost:${env.PORT}`));
};

start().catch((err) => {
  console.error('Không thể khởi động server:', err.message);
  process.exit(1);
});
