// client/src/components/SessionSidebar.jsx
// Flat monochrome architectural Seat Inspector + active session controller.
import {
  Clock,
  QrCode,
  Eye,
  Monitor,
  Zap,
  SunMedium,
  LogOut,
  Ban,
  Check,
  Minus,
} from 'lucide-react';
import {
  formatMMSS,
  formatHHMMSS,
  formatBanCountdown,
  formatVND,
  getStatusLabel,
} from '../utils/format.js';

function getSeatDotColor(seat) {
  if (!seat) return '#71717a';
  if (seat.isMaintenance) return '#71717a';
  if (seat.status === 'available') return '#16a34a';
  if (seat.status === 'pending_payment') return '#d97706';
  return '#c8102e';
}

/**
 * Minimalist 2-tone architectural line-art wireframe (strictly flat, zero 3D/rainbow colors)
 */
function SeatBlueprintSchematic({ seat }) {
  if (!seat) return null;
  const dotColor = getSeatDotColor(seat);

  return (
    <svg
      viewBox="0 0 96 64"
      className="w-[88px] h-[58px] shrink-0 text-zinc-400 dark:text-zinc-600"
      fill="none"
      aria-hidden="true"
    >
      {seat.zone === 'PTIT_PC' ? (
        <>
          <rect x="8" y="34" width="80" height="8" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <rect x="30" y="10" width="36" height="20" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="48" y1="30" x2="48" y2="34" stroke="currentColor" strokeWidth="1.5" />
          <line x1="39" y1="34" x2="57" y2="34" stroke="currentColor" strokeWidth="2" />
          <rect x="34" y="46" width="28" height="10" rx="3" stroke={dotColor} strokeWidth="1.75" />
          <circle cx="48" cy="51" r="2.2" fill={dotColor} />
        </>
      ) : seat.zone === 'PC_12' ? (
        <>
          <rect x="10" y="30" width="76" height="8" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="48" y1="10" x2="48" y2="38" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="18" y="43" width="22" height="10" rx="3" stroke={dotColor} strokeWidth="1.75" />
          <circle cx="29" cy="48" r="2.2" fill={dotColor} />
          <rect x="56" y="43" width="22" height="10" rx="3" stroke="currentColor" strokeWidth="1.35" strokeDasharray="2 2" />
        </>
      ) : seat.zone === 'CUA_SO' ? (
        <>
          <rect x="8" y="8" width="80" height="20" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="48" y1="8" x2="48" y2="28" stroke="currentColor" strokeWidth="1.25" />
          <line x1="16" y1="15" x2="26" y2="15" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
          <line x1="16" y1="20" x2="22" y2="20" stroke="currentColor" strokeWidth="1.2" opacity="0.4" />
          <rect x="8" y="33" width="80" height="8" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <rect x="34" y="46" width="28" height="10" rx="3" stroke={dotColor} strokeWidth="1.75" />
          <circle cx="48" cy="51" r="2.2" fill={dotColor} />
        </>
      ) : (
        <>
          <rect x="8" y="25" width="80" height="14" rx="5" stroke="currentColor" strokeWidth="1.5" />
          <line x1="42" y1="32" x2="54" y2="32" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="19" y="10" width="22" height="10" rx="3" stroke={dotColor} strokeWidth="1.75" />
          <circle cx="30" cy="15" r="2" fill={dotColor} />
          <rect x="55" y="10" width="22" height="10" rx="3" stroke="currentColor" strokeWidth="1.25" opacity="0.55" />
          <rect x="19" y="44" width="22" height="10" rx="3" stroke="currentColor" strokeWidth="1.25" opacity="0.55" />
          <rect x="55" y="44" width="22" height="10" rx="3" stroke="currentColor" strokeWidth="1.25" opacity="0.55" />
        </>
      )}
    </svg>
  );
}

export default function SessionSidebar({
  selectedSeat,
  activeBooking,
  penalty,
  holdRemainingSec = 0,
  studyElapsedSec = 0,
  banRemainingSec = 0,
  submitting = false,
  onHoldSeat,
  onOpenPaymentModal,
  onCheckoutSeat,
  onFocusSeat3D,
}) {
  const isBanned = Boolean(penalty?.isBanned && banRemainingSec > 0);
  const hasActive = Boolean(activeBooking);

  const estimatedLiveFee =
    activeBooking?.status === 'active'
      ? Math.max(
          2000,
          Math.ceil(
            ((Math.max(1, Math.ceil(studyElapsedSec / 60)) / 60) *
              (activeBooking.pricePerHour || 5000)) /
              1000
          ) * 1000
        )
      : 0;

  return (
    <div className="flex flex-col gap-3">
      {/* 1. PHIÊN CHỖ NGỒI CỦA BẠN (Compact when idle, structured when active) */}
      <div className="bg-white dark:bg-[#111113] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        {!activeBooking ? (
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Phiên của bạn
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 truncate">
                Chọn ghế trống • Phím <kbd className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">E</kbd> đặt,{' '}
                <kbd className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">F</kbd> ngồi thử
              </p>
            </div>
            <span className="shrink-0 inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
              Chưa đặt
            </span>
          </div>
        ) : activeBooking.status === 'pending_payment' ? (
          <div className="border-t-2 border-amber-500">
            <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  Đang giữ chỗ • Chờ thanh toán
                </span>
              </div>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100">
                {activeBooking.seatCode}
              </span>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Hết hạn giữ chỗ sau
                  </div>
                  <div className="text-3xl font-bold font-mono tabular-nums tracking-tight text-zinc-950 dark:text-zinc-50 mt-0.5">
                    {formatMMSS(holdRemainingSec)}
                  </div>
                </div>
                <div className="text-right text-[11px] text-zinc-500 dark:text-zinc-400">
                  <div className="font-medium text-zinc-700 dark:text-zinc-300">
                    {activeBooking.seatZoneName}
                  </div>
                  <div className="font-mono text-zinc-900 dark:text-zinc-200 mt-0.5">
                    {activeBooking.paymentCode}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenPaymentModal}
                className="w-full h-10 px-4 rounded-lg bg-ptit hover:bg-ptit-dark text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.985] cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Mở mã VietQR thanh toán
              </button>
            </div>
          </div>
        ) : (
          /* Đã thanh toán -> Đang tính giờ + Nút Checkout ngay */
          <div className="border-t-2 border-ptit">
            <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-ptit shrink-0" />
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  Đang sử dụng • Tính giờ
                </span>
              </div>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100">
                {activeBooking.seatCode}
              </span>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Thời gian đã ngồi
                  </div>
                  <div className="text-3xl font-bold font-mono tabular-nums tracking-tight text-zinc-950 dark:text-zinc-50 mt-0.5">
                    {formatHHMMSS(studyElapsedSec)}
                  </div>
                  <div className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5 tabular-nums">
                    Bắt đầu: {activeBooking.paidAtVn}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Tạm tính</div>
                  <div className="text-base font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {formatVND(estimatedLiveFee)}
                  </div>
                  <button
                    type="button"
                    onClick={() => onFocusSeat3D?.(activeBooking.seatCode)}
                    className="mt-1.5 h-7 inline-flex items-center gap-1 px-2 rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    Về ghế 3D
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={onCheckoutSeat}
                className="w-full h-10 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 disabled:opacity-50 text-white dark:text-zinc-950 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.985] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                {submitting ? 'Đang Checkout...' : `Checkout & Trả ghế ${activeBooking.seatCode}`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. INSPECTOR CHI TIẾT GHẾ ĐANG CHỌN */}
      <div className="bg-white dark:bg-[#111113] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        {!selectedSeat ? (
          <div className="p-5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Nhấn vào một vị trí trên mô hình 3D hoặc sơ đồ 2D để xem thông số và đặt giữ chỗ.
          </div>
        ) : (
          <>
            {/* Top Identity Block (Clean Monochrome + Wireframe Schematic) */}
            <div className="p-4 border-b border-zinc-100 dark:border-zinc-800/90 flex items-center justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Vị trí đang chọn
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-3xl font-bold font-mono tracking-tight text-zinc-950 dark:text-zinc-50 leading-none">
                    {selectedSeat.code}
                  </span>
                  {selectedSeat.isMine && (
                    <span className="px-1.5 py-0.5 rounded bg-ptit text-white text-[10px] font-semibold">
                      Của bạn
                    </span>
                  )}
                </div>
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: getSeatDotColor(selectedSeat) }}
                  />
                  {selectedSeat.isMaintenance ? 'Đang bảo trì' : getStatusLabel(selectedSeat.status)}
                </div>
              </div>

              <SeatBlueprintSchematic seat={selectedSeat} />
            </div>

            {/* Clean Hairline Key-Value Spec Table */}
            <dl className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-xs px-4">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <dt className="text-zinc-500 dark:text-zinc-400 shrink-0">Khu vực</dt>
                <dd className="font-semibold text-zinc-900 dark:text-zinc-100 text-right truncate">
                  {selectedSeat.zoneName}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <dt className="text-zinc-500 dark:text-zinc-400 shrink-0">Vị trí bàn</dt>
                <dd className="font-medium text-zinc-800 dark:text-zinc-200 text-right truncate">
                  {selectedSeat.tableGroup || `Hàng ${selectedSeat.row}, Cột ${selectedSeat.col}`}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <dt className="text-zinc-500 dark:text-zinc-400 shrink-0">Đơn giá</dt>
                <dd className="font-bold text-sm text-zinc-950 dark:text-zinc-50 tabular-nums">
                  {formatVND(selectedSeat.pricePerHour)}
                  <span className="text-xs font-normal text-zinc-400 dark:text-zinc-500"> / giờ</span>
                </dd>
              </div>
            </dl>

            {/* Monochrome Amenity Strip (3 uniform flat cells, zero rainbow colors) */}
            <div className="px-4 py-3 border-t border-zinc-100 dark:border-zinc-800/80">
              <div className="grid grid-cols-3 gap-2">
                <div
                  className={`px-2 py-2 rounded-lg border text-center space-y-1 ${
                    selectedSeat.hasPC
                      ? 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100'
                      : 'bg-zinc-50/50 dark:bg-zinc-950/40 border-zinc-100 dark:border-zinc-800/60 text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1">
                    <Monitor className="w-3.5 h-3.5" />
                    {selectedSeat.hasPC ? (
                      <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-500" />
                    ) : (
                      <Minus className="w-3 h-3 opacity-50" />
                    )}
                  </div>
                  <div className="text-[11px] font-medium leading-tight">
                    {selectedSeat.hasPC ? 'Có PC sẵn' : 'Không PC'}
                  </div>
                </div>

                <div className="px-2 py-2 rounded-lg border bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 text-center space-y-1">
                  <div className="flex items-center justify-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-500" />
                  </div>
                  <div className="text-[11px] font-medium leading-tight">Có ổ điện</div>
                </div>

                <div
                  className={`px-2 py-2 rounded-lg border text-center space-y-1 ${
                    selectedSeat.nearWindow
                      ? 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100'
                      : 'bg-zinc-50/50 dark:bg-zinc-950/40 border-zinc-100 dark:border-zinc-800/60 text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1">
                    <SunMedium className="w-3.5 h-3.5" />
                    {selectedSeat.nearWindow ? (
                      <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-500" />
                    ) : (
                      <Minus className="w-3 h-3 opacity-50" />
                    )}
                  </div>
                  <div className="text-[11px] font-medium leading-tight">
                    {selectedSeat.nearWindow ? 'Gần cửa sổ' : 'Trong phòng'}
                  </div>
                </div>
              </div>
            </div>

            {/* Crisp Action Stack (Secondary Outline + Primary Solid Flat CTA) */}
            <div className="p-4 pt-2 space-y-2">
              <button
                type="button"
                onClick={() => onFocusSeat3D?.(selectedSeat.code)}
                className="w-full h-10 px-4 rounded-lg bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 font-semibold text-xs sm:text-sm border border-zinc-200 dark:border-zinc-700 inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.985] cursor-pointer"
              >
                <Eye className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                Ngồi thử góc nhìn 360° ({selectedSeat.code})
              </button>

              {selectedSeat.isMaintenance ? (
                <button
                  type="button"
                  disabled
                  className="w-full h-10 px-4 rounded-lg bg-zinc-100 dark:bg-zinc-900 text-zinc-400 dark:text-zinc-500 border border-zinc-200 dark:border-zinc-800 font-medium text-xs sm:text-sm cursor-not-allowed"
                >
                  Ghế đang khóa bảo trì
                </button>
              ) : isBanned ? (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60 text-xs text-ptit dark:text-red-300 flex items-start gap-2">
                  <Ban className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Tài khoản đang tạm khóa đặt chỗ ({penalty.currentTierLabel}). Còn{' '}
                    <strong className="font-mono tabular-nums">
                      {formatBanCountdown(banRemainingSec)}
                    </strong>
                    .
                  </span>
                </div>
              ) : selectedSeat.status === 'available' && !hasActive ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => onHoldSeat?.(selectedSeat.code)}
                  className="w-full h-11 px-4 rounded-lg bg-ptit hover:bg-ptit-dark disabled:opacity-50 text-white font-semibold text-sm transition-[background-color,transform] duration-150 active:scale-[0.985] cursor-pointer"
                >
                  {submitting ? 'Đang giữ chỗ...' : 'Đặt giữ chỗ (5 phút thanh toán)'}
                </button>
              ) : selectedSeat.status === 'available' && hasActive ? (
                <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {activeBooking.status === 'active' ? (
                    <>
                      Bạn đang sử dụng ghế <strong className="text-zinc-950 dark:text-white">{activeBooking.seatCode}</strong>.
                      Nhấn <strong className="text-zinc-950 dark:text-white">Checkout</strong> phía trên trước khi đặt ghế mới.
                    </>
                  ) : (
                    <>
                      Bạn đang giữ ghế <strong className="text-zinc-950 dark:text-white">{activeBooking.seatCode}</strong> chờ thanh toán.
                    </>
                  )}
                </div>
              ) : selectedSeat.isMine ? (
                <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300">
                  Đây là vị trí hiện tại của bạn. Quản lý phiên ngồi ở thẻ phía trên.
                </div>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full h-10 px-4 rounded-lg bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 font-medium text-xs sm:text-sm cursor-not-allowed"
                >
                  {selectedSeat.status === 'pending_payment'
                    ? 'Ghế đang có người đợi thanh toán'
                    : 'Ghế này đã có người đặt'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
