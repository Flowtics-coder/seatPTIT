// server/src/validators/booking.validator.js
import { z } from 'zod';

export const holdSeatSchema = z.object({
  seatCode: z.string().trim().min(2, 'Mã ghế không hợp lệ').max(12),
});

export const receptionistLookupSchema = z.object({
  q: z.string().trim().optional(),
});
