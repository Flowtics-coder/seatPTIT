import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../utils/HttpError.js';

const ROLES = ['student', 'receptionist', 'admin'];

const readToken = (req) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
};

const verifyToken = (token) => {
  const { sub, role } = jwt.verify(token, env.JWT_SECRET);
  if (!sub || !ROLES.includes(role)) throw new Error('Payload token không hợp lệ');
  return { id: String(sub), role };
};

export const requireAuth = (req, _res, next) => {
  const token = readToken(req);
  if (!token) return next(new HttpError(401, 'UNAUTHORIZED', 'Bạn cần đăng nhập'));
  try {
    req.user = verifyToken(token);
    return next();
  } catch {
    return next(new HttpError(401, 'UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn'));
  }
};

export const optionalAuth = (req, _res, next) => {
  const token = readToken(req);
  if (token) {
    try {
      req.user = verifyToken(token);
    } catch {
      // Bỏ qua token không hợp lệ ở chế độ optionalAuth
    }
  }
  next();
};

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'UNAUTHORIZED', 'Bạn cần đăng nhập'));
  if (!roles.includes(req.user.role)) {
    return next(new HttpError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này'));
  }
  return next();
};
