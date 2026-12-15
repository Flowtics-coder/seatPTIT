// server/src/validators/auth.validator.js
import { z } from 'zod';

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(80, 'Họ tên tối đa 80 ký tự'),
  studentId: z
    .string()
    .trim()
    .min(3, 'Mã sinh viên tối thiểu 3 ký tự')
    .max(20, 'Mã sinh viên tối đa 20 ký tự')
    .regex(/^[A-Za-z0-9_-]+$/, 'Mã sinh viên chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới'),
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(100),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Vui lòng nhập Email hoặc Mã sinh viên'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});
