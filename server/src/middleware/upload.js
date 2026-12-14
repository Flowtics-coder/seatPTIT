import multer from 'multer';
import path from 'node:path';
import { HttpError } from '../utils/HttpError.js';

const MIME_TO_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp'];
const MAX_SIZE = 2 * 1024 * 1024;

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (MIME_TO_EXT[file.mimetype] && ALLOWED_EXT.includes(ext)) return cb(null, true);
  const message = 'Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP';
  return cb(new HttpError(400, 'VALIDATION_ERROR', message, [{ field: 'image', message }]));
};

export const uploadImage = multer({ storage, fileFilter, limits: { fileSize: MAX_SIZE } }).single('image');
