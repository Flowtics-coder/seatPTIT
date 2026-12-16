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
    <div className="bg-white dark:bg-[#141417] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <ShieldAlert
            className={`w-4 h-4 shrink-0 ${
              isBanned ? 'text-ptit' : 'text-zinc-600 dark:text-zinc-400'
            }`}
          />
          <div>
            <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
              Trạng thái tài khoản &amp; Bậc phạt
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              {isBanned
                ? `Đang bị cấm (${penalty.currentTierLabel}) • Còn ${formatBanCountdown(banRemainingSec)}`
                : `Vi phạm hiện tại: ${penalty.unpaidHoldCount}/${penalty.strikesNeededForNextBan} lần • Bậc phạt: ${penalty.banLevel}/9`}
            </div>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
        )}
      </button>

      {/* Active Ban Banner */}
      {isBanned && (
        <div className="mx-4 mb-3 p-3 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60 space-y-1">
          <div className="text-xs font-semibold text-ptit dark:text-red-300 flex items-center justify-between">
            <span>Tạm khóa đặt chỗ ({penalty.currentTierLabel})</span>
            <span className="font-mono tabular-nums text-sm">{formatBanCountdown(banRemainingSec)}</span>
          </div>
          <div className="text-[11px] text-zinc-700 dark:text-zinc-300">
            Mở khóa lúc: <strong>{penalty.bannedUntilVn} (Giờ VN)</strong>
          </div>
          {penalty.lastBanReason && (
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Lý do: {penalty.lastBanReason}
            </div>
          )}
        </div>
      )}

      {/* Strike Progress Bar */}
      <div className="px-4 pb-3.5 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-zinc-500 dark:text-zinc-400">
            Tiến độ tới mức phạt tiếp theo (
            <strong className="text-zinc-800 dark:text-zinc-200">{penalty.nextTierLabel}</strong>):
          </span>
          <span className="font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
            {penalty.unpaidHoldCount} / {penalty.strikesNeededForNextBan} lần
          </span>
        </div>

        <div className="flex gap-1.5">
          {Array.from({ length: penalty.strikesNeededForNextBan }).map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx < penalty.unpaidHoldCount
                  ? 'bg-ptit'
                  : 'bg-zinc-200 dark:bg-zinc-800'
              }`}
            />
          ))}
        </div>

        {penalty.penaltyResetAtVn && (
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 pt-0.5">
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span>
              Tự động đặt lại bộ đếm lúc:{' '}
              <strong className="text-zinc-800 dark:text-zinc-200">{penalty.penaltyResetAtVn}</strong> (Giờ VN)
            </span>
          </div>
        )}
      </div>

      {/* Expandable 9-tier escalation ladder */}
      {expanded && (
        <div className="px-4 pb-4 pt-3 border-t border-zinc-200/80 dark:border-zinc-800 space-y-3 text-[11.5px]">
          <div className="text-zinc-600 dark:text-zinc-300 leading-relaxed space-y-1.5">
            <p className="flex items-start gap-1.5">
              <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-zinc-500" />
              <span>
                Mỗi lần giữ chỗ có <strong className="text-zinc-900 dark:text-zinc-100">5 phút</strong> để thanh toán VietQR.
                Quá 5 phút hoặc hủy không thanh toán sẽ tính 1 lần vi phạm.
              </span>
            </p>
            <p className="text-zinc-500 dark:text-zinc-400">
              • Bộ đếm vi phạm &amp; bậc phạt tự động{' '}
              <strong className="text-zinc-800 dark:text-zinc-200">reset về 0 sau 1 ngày (Giờ VN, UTC+7)</strong>{' '}
              tính từ lần đầu bị cấm 5 phút (với án phạt ≥ 1 ngày, reset sau khi hết án + 1 ngày).
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {tiers.map((t) => {
              const reached = penalty.banLevel >= t.level;
              const isCurrent = penalty.banLevel === t.level;
              return (
                <div
                  key={t.level}
                  className={`p-2 rounded-lg border text-center tabular-nums ${
                    isCurrent
                      ? 'bg-zinc-900 dark:bg-zinc-100 border-zinc-900 dark:border-zinc-100 text-white dark:text-zinc-950 font-semibold'
                      : reached
                      ? 'bg-zinc-100 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100'
                      : 'bg-zinc-50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <div className="text-[10px] opacity-70">
                    Bậc {t.level} · {t.requiredStrikes} lần
                  </div>
                  <div className="font-semibold text-xs mt-0.5">{t.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
