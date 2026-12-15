// server/src/controllers/auth.controller.js
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Booking } from '../models/Booking.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { syncUserPenaltyState, buildPenaltySummary } from '../services/penalty.service.js';
import { expireOverdueBookings, serializeBooking } from '../services/booking.service.js';

const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });

async function buildAuthPayload(user) {
  const now = new Date();
  await syncUserPenaltyState(user, now);

  const activeBookingDoc = await Booking.findOne({
    userId: user._id,
    status: { $in: ['pending_payment', 'active'] },
  }).sort({ createdAt: -1 });

  return {
    user: user.toSafeJSON(),
    penalty: buildPenaltySummary(user, now),
    activeBooking: serializeBooking(activeBookingDoc, now),
    serverTime: now.toISOString(),
  };
}

export const register = asyncHandler(async (req, res) => {
  const { fullName, studentId, email, password } = req.body;
  const normalizedStudentId = studentId.trim().toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await User.findOne({
    $or: [{ email: normalizedEmail }, { studentId: normalizedStudentId }],
  });

  if (existing) {
    const field = existing.email === normalizedEmail ? 'Email' : 'Mã sinh viên';
    throw new HttpError(409, 'DUPLICATE_ACCOUNT', `${field} này đã được đăng ký tài khoản`);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.create({
    fullName: fullName.trim(),
    studentId: normalizedStudentId,
    email: normalizedEmail,
    passwordHash,
    role: 'student',
  });

  const token = signToken(user);
  const payload = await buildAuthPayload(user);

  res.status(201).json({
    data: {
      token,
      ...payload,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  await expireOverdueBookings();

  const { identifier, password } = req.body;
  const raw = identifier.trim();
  const query = raw.includes('@')
    ? { email: raw.toLowerCase() }
    : { $or: [{ studentId: raw.toUpperCase() }, { email: raw.toLowerCase() }] };

  const user = await User.findOne(query).select('+passwordHash');
  if (!user) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email / Mã sinh viên hoặc mật khẩu không đúng');
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email / Mã sinh viên hoặc mật khẩu không đúng');
  }

  const token = signToken(user);
  const payload = await buildAuthPayload(user);

  res.json({
    data: {
      token,
      ...payload,
    },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  await expireOverdueBookings();

  const user = await User.findById(req.user.id);
  if (!user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại');
  }

  const payload = await buildAuthPayload(user);
  res.json({ data: payload });
});
