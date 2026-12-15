// client/src/components/PenaltyPanel.jsx
import { useState } from 'react';
import { ShieldAlert, ChevronDown, ChevronUp, Clock, RotateCcw } from 'lucide-react';
import { formatBanCountdown } from '../utils/format.js';

export default function PenaltyPanel({ penalty, banRemainingSec = 0, defaultExpanded = false }) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (!penalty) return null;

  const isBanned = Boolean(penalty.isBanned && banRemainingSec > 0);
  const tiers = penalty.tiers || [];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <ShieldAlert
            className={`w-4 h-4 shrink-0 ${
              isBanned
                ? 'text-rose-600 dark:text-rose-400'
                : penalty.unpaidHoldCount > 0 || penalty.banLevel > 0
                ? 'text-amber-500'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          />
          <div>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white">
              Quy tắc chống giữ chỗ không thanh toán
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isBanned
                ? `Đang bị cấm (${penalty.currentTierLabel}) • Còn ${formatBanCountdown(banRemainingSec)}`
                : `Vi phạm hiện tại: ${penalty.unpaidHoldCount}/${penalty.strikesNeededForNextBan} lần • Bậc phạt: ${penalty.banLevel}/9`}
            </div>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {/* Active Ban Banner inside panel */}
      {isBanned && (
        <div className="mx-4 mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 space-y-1">
          <div className="text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <span>Tài khoản tạm khóa đặt chỗ ({penalty.currentTierLabel})</span>
            <span className="font-mono text-sm">{formatBanCountdown(banRemainingSec)}</span>
          </div>
          <div className="text-[11px] text-rose-600 dark:text-rose-300/90">
            Mở khóa lúc: <strong>{penalty.bannedUntilVn} (Giờ VN)</strong>
          </div>
          {penalty.lastBanReason && (
            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              Lý do: {penalty.lastBanReason}
            </div>
          )}
        </div>
      )}

      {/* Strike Progress Bar */}
      <div className="px-4 pb-3 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">
            Tiến độ tới mức phạt tiếp theo (<strong>{penalty.nextTierLabel}</strong>):
          </span>
          <span className="font-bold text-slate-800 dark:text-slate-200">
            {penalty.unpaidHoldCount} / {penalty.strikesNeededForNextBan} lần
          </span>
        </div>

        <div className="flex gap-1.5">
          {Array.from({ length: penalty.strikesNeededForNextBan }).map((_, idx) => (
            <div
              key={idx}
              className={`h-2 flex-1 rounded-full transition-all ${
                idx < penalty.unpaidHoldCount
                  ? 'bg-rose-500'
                  : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        {penalty.penaltyResetAtVn && (
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
            <RotateCcw className="w-3 h-3 shrink-0 text-sky-500" />
            <span>
              Tự động reset bộ đếm lúc: <strong className="text-slate-700 dark:text-slate-200">{penalty.penaltyResetAtVn}</strong> (Giờ VN)
            </span>
          </div>
        )}
      </div>

      {/* Expandable 9-tier escalation ladder */}
      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-[11px]">
          <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1">
            <p className="flex items-start gap-1.5">
              <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-500" />
              <span>
                Mỗi lần đặt giữ chỗ có <strong>5 phút</strong> thanh toán VietQR. Quá 5 phút hoặc
                hủy không thanh toán sẽ tính 1 lần vi phạm.
              </span>
            </p>
            <p>
              • Toàn bộ số lần vi phạm &amp; bậc phạt sẽ <strong>reset về 0 sau 1 ngày theo giờ Việt Nam (UTC+7)</strong>{' '}
              tính từ lần đầu bị cấm 5 phút (nếu đang chịu án phạt dài ≥ 1 ngày, bộ đếm giữ nguyên
              đến sau khi hết án phạt + 1 ngày giờ VN).
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {tiers.map((t) => {
              const reached = penalty.banLevel >= t.level;
              const isCurrent = penalty.banLevel === t.level;
              return (
                <div
                  key={t.level}
                  className={`p-2 rounded-xl border text-center ${
                    isCurrent
                      ? 'bg-rose-100 dark:bg-rose-950/70 border-rose-400 dark:border-rose-700 text-rose-800 dark:text-rose-200 font-bold'
                      : reached
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <div className="text-[10px] opacity-75">
                    Bậc {t.level} ({t.requiredStrikes} lần)
                  </div>
                  <div className="font-bold text-xs mt-0.5">{t.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
