// server/src/services/penalty.service.js
// Hệ thống cảnh cáo & cấm đặt chỗ theo bậc khi giữ chỗ mà không thanh toán
// - Mức 1 (3 lần): 5 phút
// - Mức 2 (+3 lần): 30 phút
// - Mức 3 (+3 lần): 1 giờ
// - Mức 4 (+3 lần): 12 giờ
// - Mức 5 (+3 lần): 1 ngày
// - Mức 6 (sau khi đã ban 1 ngày, vi phạm tiếp): 1 tuần
// - Mức 7 (vi phạm tiếp): 1 tháng
// - Mức 8 (vi phạm tiếp): Nửa năm (6 tháng)
// - Mức 9 (vi phạm tiếp): 1 năm
// Toàn bộ bộ đếm reset sau 1 ngày (24h theo giờ Việt Nam UTC+7) tính từ lần đầu bị ban 5p
// (nếu đang trong án phạt dài >= 1 ngày, bộ đếm giữ nguyên đến khi hết án phạt + 1 ngày theo giờ VN).

import { User } from '../models/User.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

export const BAN_TIERS = [
  { level: 1, key: '5m', label: '5 phút', durationMs: 5 * MINUTE, requiredStrikes: 3 },
  { level: 2, key: '30m', label: '30 phút', durationMs: 30 * MINUTE, requiredStrikes: 3 },
  { level: 3, key: '1h', label: '1 giờ', durationMs: 1 * HOUR, requiredStrikes: 3 },
  { level: 4, key: '12h', label: '12 giờ', durationMs: 12 * HOUR, requiredStrikes: 3 },
  { level: 5, key: '1d', label: '1 ngày', durationMs: 1 * DAY, requiredStrikes: 3 },
  { level: 6, key: '1w', label: '1 tuần', durationMs: 7 * DAY, requiredStrikes: 1 },
  { level: 7, key: '1mo', label: '1 tháng', durationMs: 30 * DAY, requiredStrikes: 1 },
  { level: 8, key: '6mo', label: 'Nửa năm (6 tháng)', durationMs: 180 * DAY, requiredStrikes: 1 },
  { level: 9, key: '1y', label: '1 năm', durationMs: 365 * DAY, requiredStrikes: 1 },
];

export function formatVietnamDateTime(date) {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour12: false,
  }).format(d);
}

export function getRequiredStrikesForLevel(currentBanLevel) {
  // Trước khi bị ban 1 ngày (banLevel < 5): cần 3 lần giữ không thanh toán cho mỗi bậc
  // Khi đã bị ban 1 ngày (banLevel >= 5): vi phạm tiếp theo sẽ lập tức lên bậc (1 tuần -> 1 tháng -> nửa năm -> 1 năm)
  return currentBanLevel >= 5 ? 1 : 3;
}

/**
 * Đồng bộ trạng thái phạt của người dùng (kiểm tra reset sau 1 ngày theo giờ VN và hết hạn ban)
 */
export async function syncUserPenaltyState(user, now = new Date()) {
  if (!user) return null;
  let dirty = false;

  // Nếu đang có thời điểm reset và đã quá thời điểm reset VÀ không còn đang bị ban
  const banExpired = !user.bannedUntil || now.getTime() >= new Date(user.bannedUntil).getTime();

  if (user.bannedUntil && banExpired) {
    user.bannedUntil = null;
    dirty = true;
  }

  if (user.firstBanAt && user.penaltyResetAt && banExpired && now.getTime() >= new Date(user.penaltyResetAt).getTime()) {
    user.unpaidHoldCount = 0;
    user.totalUnpaidHoldsInCycle = 0;
    user.banLevel = 0;
    user.firstBanAt = null;
    user.penaltyResetAt = null;
    user.bannedUntil = null;
    user.lastBanReason = '';
    dirty = true;
  }

  if (dirty) {
    await user.save();
  }

  return user;
}

/**
 * Ghi nhận 1 lần giữ chỗ nhưng KHÔNG thanh toán (hết 5 phút hoặc hủy không thanh toán)
 */
export async function recordUnpaidHoldPenalty(userId, reason = 'Giữ chỗ quá 5 phút không thanh toán', now = new Date()) {
  const user = await User.findById(userId);
  if (!user) return null;

  await syncUserPenaltyState(user, now);

  user.unpaidHoldCount += 1;
  user.totalUnpaidHoldsInCycle += 1;

  const threshold = getRequiredStrikesForLevel(user.banLevel);
  let triggeredBan = null;

  if (user.unpaidHoldCount >= threshold) {
    const nextLevel = Math.min(user.banLevel + 1, BAN_TIERS.length);
    const tier = BAN_TIERS[nextLevel - 1];
    const bannedUntil = new Date(now.getTime() + tier.durationMs);

    user.banLevel = nextLevel;
    user.unpaidHoldCount = 0;
    user.bannedUntil = bannedUntil;
    user.lastBanReason = reason;

    // Thiết lập mốc reset sau 1 ngày (theo giờ Việt Nam UTC+7) tính từ lần đầu bị ban 5 phút
    if (!user.firstBanAt) {
      user.firstBanAt = now;
      user.penaltyResetAt = new Date(now.getTime() + DAY);
    }

    // Nếu án phạt dài vượt quá mốc reset hiện tại (VD: ban 1 ngày / 1 tuần / 1 tháng...),
    // gia hạn mốc reset thành 1 ngày sau khi hết hạn ban để bảo toàn bậc phạt nếu tiếp tục tái phạm ngay sau đó
    if (bannedUntil.getTime() >= new Date(user.penaltyResetAt).getTime()) {
      user.penaltyResetAt = new Date(bannedUntil.getTime() + DAY);
    }

    user.banHistory.push({
      level: tier.level,
      durationLabel: tier.label,
      durationMs: tier.durationMs,
      bannedAt: now,
      bannedUntil,
      reason,
    });
    if (user.banHistory.length > 20) {
      user.banHistory = user.banHistory.slice(-20);
    }

    triggeredBan = {
      level: tier.level,
      label: tier.label,
      bannedUntil,
      bannedUntilVn: formatVietnamDateTime(bannedUntil),
    };
  }

  await user.save();

  return {
    user,
    triggeredBan,
    penalty: buildPenaltySummary(user, now),
  };
}

export function buildPenaltySummary(user, now = new Date()) {
  if (!user) return null;

  const banUntilDate = user.bannedUntil ? new Date(user.bannedUntil) : null;
  const isBanned = Boolean(banUntilDate && banUntilDate.getTime() > now.getTime());
  const remainingBanSeconds = isBanned ? Math.max(0, Math.ceil((banUntilDate.getTime() - now.getTime()) / 1000)) : 0;

  const currentTier = user.banLevel > 0 ? BAN_TIERS[Math.min(user.banLevel, BAN_TIERS.length) - 1] : null;
  const nextTier = BAN_TIERS[Math.min(user.banLevel, BAN_TIERS.length - 1)];
  const strikesNeeded = getRequiredStrikesForLevel(user.banLevel);

  return {
    isBanned,
    bannedUntil: isBanned ? banUntilDate.toISOString() : null,
    bannedUntilVn: isBanned ? formatVietnamDateTime(banUntilDate) : null,
    remainingBanSeconds,
    banLevel: user.banLevel || 0,
    currentTierLabel: currentTier ? currentTier.label : 'Không bị cấm',
    nextTierLabel: nextTier.label,
    unpaidHoldCount: user.unpaidHoldCount || 0,
    strikesNeededForNextBan: strikesNeeded,
    strikesRemaining: Math.max(0, strikesNeeded - (user.unpaidHoldCount || 0)),
    totalUnpaidHoldsInCycle: user.totalUnpaidHoldsInCycle || 0,
    firstBanAt: user.firstBanAt ? new Date(user.firstBanAt).toISOString() : null,
    firstBanAtVn: formatVietnamDateTime(user.firstBanAt),
    penaltyResetAt: user.penaltyResetAt ? new Date(user.penaltyResetAt).toISOString() : null,
    penaltyResetAtVn: formatVietnamDateTime(user.penaltyResetAt),
    lastBanReason: user.lastBanReason || '',
    banHistory: (user.banHistory || []).slice(-10).reverse().map((item) => ({
      level: item.level,
      durationLabel: item.durationLabel,
      bannedAt: item.bannedAt,
      bannedAtVn: formatVietnamDateTime(item.bannedAt),
      bannedUntil: item.bannedUntil,
      bannedUntilVn: formatVietnamDateTime(item.bannedUntil),
      reason: item.reason,
    })),
    tiers: BAN_TIERS.map((t) => ({
      level: t.level,
      label: t.label,
      requiredStrikes: t.requiredStrikes,
    })),
  };
}
