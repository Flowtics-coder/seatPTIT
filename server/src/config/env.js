// server/src/config/env.js
// Nơi DUY NHẤT đọc process.env. Các file khác chỉ `import { env }`.
import 'dotenv/config';

const REQUIRED = ['MONGODB_URI', 'JWT_SECRET'];
const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length > 0) {
  throw new Error(`Thiếu biến môi trường trong server/.env: ${missing.join(', ')} (xem server/.env.example)`);
}

const rawClientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const ALLOWED_ORIGINS = rawClientOrigin
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  CLIENT_ORIGIN: rawClientOrigin,
  ALLOWED_ORIGINS,
};

export const corsOrigin = (origin, callback) => {
  if (!origin) return callback(null, true);
  const normalized = origin.replace(/\/+$/, '');
  if (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(normalized)) {
    return callback(null, true);
  }
  return callback(new Error(`Origin không được phép bởi CORS: ${origin}`));
};
