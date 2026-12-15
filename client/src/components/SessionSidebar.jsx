// client/src/components/SessionSidebar.jsx
import {
  Clock,
  QrCode,
  Eye,
  Monitor,
  Zap,
  SunMedium,
  CheckCircle2,
  LogOut,
  Ban,
  Armchair,
  MapPin,
} from 'lucide-react';
import {
  formatMMSS,
  formatHHMMSS,
  formatBanCountdown,
  formatVND,
  getStatusLabel,
} from '../utils/format.js';

/**
 * Hình minh họa trực quan cho từng khu chỗ ngồi (PTIT PC / Bàn đôi / Ghế đơn / Cửa sổ)
 */
function SeatZoneIllustration({ seat }) {
  if (!seat) return null;

  const statusColor = seat.isMaintenance
    ? { accent: '#64748b', bg: 'from-slate-100 to-slate-200/70 dark:from-slate-800/70 dark:to-slate-900/70', ring: 'border-slate-300 dark:border-slate-700' }
    : seat.status === 'available'
    ? { accent: '#10b981', bg: 'from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30', ring: 'border-emerald-200 dark:border-emerald-800/60' }
    : seat.status === 'pending_payment'
    ? { accent: '#f59e0b', bg: 'from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30', ring: 'border-amber-200 dark:border-amber-800/60' }
    : { accent: '#e11d48', bg: 'from-rose-50 to-red-50 dark:from-rose-950/40 dark:to-red-950/30', ring: 'border-rose-200 dark:border-rose-800/60' };

  return (
    <div
      className={`relative rounded-2xl bg-gradient-to-br ${statusColor.bg} border ${statusColor.ring} p-3.5 overflow-hidden flex items-center justify-between gap-3`}
    >
      {/* Left: Big Seat Identity */}
      <div className="space-y-1 z-10">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <MapPin className="w-3.5 h-3.5 text-ptit" />
          Vị trí đang chọn
        </div>
        <div className="flex items-center gap-2">
          <span className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            {seat.code}
          </span>
          {seat.isMine && (
            <span className="px-2 py-0.5 rounded-full bg-ptit text-white text-[11px] font-extrabold shadow-xs">
              Của bạn
            </span>
          )}
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold ${
            seat.isMaintenance
              ? 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
              : seat.status === 'available'
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : seat.status === 'pending_payment'
              ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: statusColor.accent }}
          />
          {seat.isMaintenance ? 'Đang bảo trì' : getStatusLabel(seat.status)}
        </span>
      </div>

      {/* Right: Crisp Illustrated Zone Graphic */}
      <svg
        viewBox="0 0 120 86"
        className="w-28 h-20 shrink-0 drop-shadow-xs"
        aria-hidden="true"
      >
        {seat.zone === 'PTIT_PC' ? (
          <>
            {/* Bàn gỗ dài + Màn hình PC + Ghế xoay */}
            <rect x="10" y="50" width="100" height="10" rx="5" fill="#c69563" />
            <rect x="20" y="60" width="5" height="20" rx="2" fill="#334155" />
            <rect x="95" y="60" width="5" height="20" rx="2" fill="#334155" />
            <rect x="34" y="14" width="52" height="30" rx="4" fill="#0f172a" />
            <rect x="37" y="17" width="46" height="24" rx="2" fill="#0284c7" />
            <rect x="42" y="22" width="22" height="3" rx="1.5" fill="#7dd3fc" />
            <rect x="42" y="28" width="32" height="3" rx="1.5" fill="#38bdf8" />
            <rect x="56" y="44" width="8" height="6" fill="#475569" />
            <rect x="44" y="47" width="32" height="3" rx="1.5" fill="#1e293b" />
            <circle cx="96" cy="46" r="4" fill="#f59e0b" />
            <rect x="44" y="64" width="32" height="14" rx="6" fill={statusColor.accent} />
          </>
        ) : seat.zone === 'PC_12' ? (
          <>
            {/* Bàn đôi + Vách ngăn kín + Đèn bàn */}
            <rect x="12" y="48" width="96" height="10" rx="5" fill="#c69563" />
            <rect x="57" y="16" width="6" height="32" rx="2" fill="#334155" />
            <rect x="55" y="14" width="10" height="4" rx="1.5" fill="#784f2c" />
            <path d="M28 48 L28 32 L38 26" stroke="#334155" strokeWidth="3" fill="none" strokeLinecap="round" />
            <polygon points="33,24 44,24 41,31 36,31" fill="#f59e0b" />
            <rect x="22" y="62" width="26" height="16" rx="6" fill={statusColor.accent} />
            <rect x="72" y="62" width="26" height="16" rx="6" fill={statusColor.accent} opacity="0.55" />
          </>
        ) : seat.zone === 'CUA_SO' ? (
          <>
            {/* Cửa sổ trời xanh + mây + bàn hướng cửa sổ */}
            <rect x="12" y="8" width="96" height="40" rx="6" fill="#7dd3fc" stroke="#334155" strokeWidth="3" />
            <line x1="60" y1="8" x2="60" y2="48" stroke="#334155" strokeWidth="2.5" />
            <circle cx="32" cy="24" r="7" fill="#ffffff" opacity="0.85" />
            <circle cx="40" cy="25" r="5" fill="#ffffff" opacity="0.85" />
            <circle cx="88" cy="20" r="6" fill="#fef08a" />
            <rect x="10" y="50" width="100" height="10" rx="5" fill="#c69563" />
            <rect x="42" y="64" width="36" height="16" rx="7" fill={statusColor.accent} />
          </>
        ) : (
          <>
            {/* Khu ghế đơn: Bàn dài liền bo tròn 4 góc + 2 ghế đối diện */}
            <rect x="10" y="34" width="100" height="18" rx="9" fill="#c69563" stroke="#9b6e42" strokeWidth="2" />
            <rect x="50" y="40" width="20" height="6" rx="2" fill="#1e293b" />
            <rect x="24" y="14" width="26" height="15" rx="6" fill={statusColor.accent} />
            <rect x="70" y="14" width="26" height="15" rx="6" fill={statusColor.accent} opacity="0.65" />
            <rect x="24" y="57" width="26" height="15" rx="6" fill={statusColor.accent} opacity="0.65" />
            <rect x="70" y="57" width="26" height="15" rx="6" fill={statusColor.accent} />
          </>
        )}
      </svg>
    </div>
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
              (activeBooking.pricePerHour || 10000)) /
              1000
          ) * 1000
        )
      : 0;

  return (
    <div className="flex flex-col gap-3.5">
      {/* 1. THẺ PHIÊN CHỖ NGỒI CỦA BẠN */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {!activeBooking ? (
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-ptit flex items-center gap-1.5">
                <Armchair className="w-4 h-4" />
                Phiên chỗ ngồi của bạn
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold">
                Chưa đặt chỗ
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Nhấn ghế <strong className="text-emerald-600 dark:text-emerald-400">Xanh lá</strong>{' '}
              để ngồi thử góc nhìn 360°, hoặc bật <strong>Chế độ FPS</strong> (<strong>E</strong>{' '}
              chọn đặt • <strong>F</strong> ngồi thử).
            </p>
          </div>
        ) : activeBooking.status === 'pending_payment' ? (
          <div>
            <div className="bg-amber-400 text-slate-950 px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                Đang giữ chỗ • Chờ thanh toán
              </span>
              <span className="text-sm font-black bg-slate-950/15 px-2.5 py-0.5 rounded-lg">
                {activeBooking.seatCode}
              </span>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                <div>
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Thời gian thanh toán còn lại
                  </div>
                  <div className="text-3xl font-black font-mono text-amber-700 dark:text-amber-400">
                    {formatMMSS(holdRemainingSec)}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-600 dark:text-slate-300">
                  <div className="font-bold">{activeBooking.seatZoneName}</div>
                  <div className="font-mono font-bold text-ptit mt-0.5">
                    {activeBooking.paymentCode}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenPaymentModal}
                className="w-full py-3 px-4 rounded-xl bg-ptit hover:bg-ptit-dark text-white font-extrabold text-sm shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <QrCode className="w-5 h-5" />
                Mở mã QR Thanh toán ngay
              </button>
            </div>
          </div>
        ) : (
          /* Đã thanh toán -> Đang tính giờ + Nút Checkout ngay */
          <div>
            <div className="bg-ptit text-white px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Đã thanh toán • Đang tính giờ
              </span>
              <span className="text-sm font-black bg-white/20 px-2.5 py-0.5 rounded-lg">
                Ghế {activeBooking.seatCode}
              </span>
            </div>
            <div className="p-4 space-y-3">
              <div className="p-3.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                    Thời gian đã ngồi
                  </div>
                  <div className="text-3xl font-black font-mono text-ptit dark:text-red-400">
                    {formatHHMMSS(studyElapsedSec)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Từ: {activeBooking.paidAtVn}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Tạm tính</div>
                  <div className="text-base font-black text-slate-900 dark:text-white">
                    {formatVND(estimatedLiveFee)}
                  </div>
                  <button
                    type="button"
                    onClick={() => onFocusSeat3D?.(activeBooking.seatCode)}
                    className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/10 dark:bg-white/10 hover:bg-slate-900/20 dark:hover:bg-white/20 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> Về ghế 3D
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={onCheckoutSeat}
                className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-extrabold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                {submitting ? 'Đang Checkout...' : `Checkout ngay (Trả ghế ${activeBooking.seatCode})`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. THÔNG TIN CHI TIẾT GHẾ ĐANG CHỌN (TO RÕ, CÓ HÌNH MINH HỌA TRỰC QUAN) */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        {!selectedSeat ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Nhấn vào một ghế trên mô hình 3D hoặc sơ đồ 2D để xem chi tiết và đặt giữ chỗ.
          </p>
        ) : (
          <>
            {/* Visual Seat Preview Card */}
            <SeatZoneIllustration seat={selectedSeat} />

            {/* Structured Info Grid */}
            <div className="grid grid-cols-2 gap-2.5 text-xs sm:text-sm">
              <div className="col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-[11px] font-semibold text-slate-400">Khu vực</div>
                <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {selectedSeat.zoneName}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-[11px] font-semibold text-slate-400">Vị trí</div>
                <div className="font-bold text-slate-800 dark:text-slate-100 mt-0.5 text-xs">
                  {selectedSeat.tableGroup || `Hàng ${selectedSeat.row}, Cột ${selectedSeat.col}`}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/70 dark:border-emerald-800/60">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Đơn giá giờ
                </div>
                <div className="font-black text-emerald-700 dark:text-emerald-400 mt-0.5 text-base">
                  {formatVND(selectedSeat.pricePerHour)}/h
                </div>
              </div>
            </div>

            {/* Clear Large Amenity Cards */}
            <div className="grid grid-cols-3 gap-2">
              <div
                className={`p-2.5 rounded-xl border text-center space-y-1 ${
                  selectedSeat.hasPC
                    ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                    : 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Monitor className="w-4 h-4 mx-auto" />
                <div className="text-[11px] font-bold leading-tight">
                  {selectedSeat.hasPC ? 'Có PC sẵn' : 'Không PC'}
                </div>
              </div>

              <div className="p-2.5 rounded-xl border text-center space-y-1 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800">
                <Zap className="w-4 h-4 mx-auto" />
                <div className="text-[11px] font-bold leading-tight">Có ổ điện</div>
              </div>

              <div
                className={`p-2.5 rounded-xl border text-center space-y-1 ${
                  selectedSeat.nearWindow
                    ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                    : 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                <SunMedium className="w-4 h-4 mx-auto" />
                <div className="text-[11px] font-bold leading-tight">
                  {selectedSeat.nearWindow ? 'Gần cửa sổ' : 'Trong phòng'}
                </div>
              </div>
            </div>

            {/* Big Prominent Action Buttons */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => onFocusSeat3D?.(selectedSeat.code)}
                className="w-full py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-extrabold text-sm border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Eye className="w-4 h-4 text-sky-500" />
                Ngồi thử góc nhìn 360° ({selectedSeat.code})
              </button>

              {selectedSeat.isMaintenance ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3 px-4 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold text-sm cursor-not-allowed"
                >
                  Ghế đang khóa bảo trì
                </button>
              ) : isBanned ? (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs sm:text-sm text-rose-700 dark:text-rose-300 font-semibold flex items-start gap-2">
                  <Ban className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Bạn đang bị cấm đặt chỗ ({penalty.currentTierLabel}). Còn{' '}
                    <strong className="font-mono">{formatBanCountdown(banRemainingSec)}</strong>.
                  </span>
                </div>
              ) : selectedSeat.status === 'available' && !hasActive ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => onHoldSeat?.(selectedSeat.code)}
                  className="w-full py-3.5 px-4 rounded-xl bg-ptit hover:bg-ptit-dark disabled:opacity-60 text-white font-extrabold text-sm sm:text-base shadow-md shadow-ptit/25 transition cursor-pointer"
                >
                  {submitting ? 'Đang giữ chỗ...' : 'Đặt giữ chỗ (5 phút thanh toán)'}
                </button>
              ) : selectedSeat.status === 'available' && hasActive ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs sm:text-sm text-amber-800 dark:text-amber-200">
                  {activeBooking.status === 'active' ? (
                    <>
                      Bạn đang sử dụng ghế <strong>{activeBooking.seatCode}</strong>. Nhấn{' '}
                      <strong>Checkout ngay</strong> phía trên trước khi đặt ghế mới.
                    </>
                  ) : (
                    <>
                      Bạn đang giữ ghế <strong>{activeBooking.seatCode}</strong> chờ thanh toán.
                    </>
                  )}
                </div>
              ) : selectedSeat.isMine ? (
                <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs sm:text-sm text-sky-800 dark:text-sky-200 font-medium">
                  Đây là vị trí của bạn (xem thẻ <strong>Phiên chỗ ngồi của bạn</strong> ở trên).
                </div>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full py-3 px-4 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold text-sm cursor-not-allowed"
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
