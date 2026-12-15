// client/src/components/PaymentQRModal.jsx
import { useState } from 'react';
import {
  X,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  AlertTriangle,
  QrCode,
} from 'lucide-react';
import { formatMMSS, formatVND } from '../utils/format.js';

export default function PaymentQRModal({
  open,
  booking,
  remainingSeconds = 0,
  penalty,
  submitting,
  onClose,
  onConfirmPay,
  onCancelHold,
}) {
  const [copiedField, setCopiedField] = useState('');

  if (!open || !booking) return null;

  const totalSec = 300; // 5 phút
  const pct = Math.max(0, Math.min(100, (remainingSeconds / totalSec) * 100));
  const isUrgent = remainingSeconds <= 60;

  const copyText = async (label, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      // Fallback bỏ qua nếu không hỗ trợ clipboard
    }
  };

  const strikesNext = (penalty?.unpaidHoldCount || 0) + 1;
  const strikesNeeded = penalty?.strikesNeededForNextBan || 3;
  const willTriggerBan = strikesNext >= strikesNeeded;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-950/15 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold leading-tight">
                Thanh toán giữ chỗ • Ghế {booking.seatCode}
              </h3>
              <p className="text-xs font-semibold opacity-85">
                {booking.seatZoneName} • Quét VietQR trong 5 phút để bắt đầu tính giờ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-950/15 transition cursor-pointer"
            aria-label="Đóng cửa sổ thanh toán"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Countdown progress bar */}
        <div className="px-5 pt-4">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Clock className={`w-4 h-4 ${isUrgent ? 'text-rose-500 animate-pulse' : 'text-amber-500'}`} />
              Thời gian thanh toán còn lại
            </span>
            <span
              className={`font-mono text-lg font-extrabold ${
                isUrgent ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {formatMMSS(remainingSeconds)}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${
                isUrgent ? 'bg-rose-500' : 'bg-amber-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Body: QR Image (Image 2) + Transfer Details */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          {/* Left: Exact Vietcombank VietQR Image */}
          <div className="md:col-span-5 flex flex-col items-center">
            <div className="w-full max-w-[240px] rounded-2xl overflow-hidden border-2 border-slate-200 dark:border-slate-700 shadow-lg bg-white">
              <img
                src="/qr-payment.png"
                alt="Mã QR thanh toán Vietcombank - NGUYEN NGOC MINH - 9855499988"
                className="w-full h-auto block object-contain"
              />
            </div>
            <span className="mt-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 text-center">
              Quét bằng app Ngân hàng / VietQR
            </span>
          </div>

          {/* Right: Info & Actions */}
          <div className="md:col-span-7 space-y-3.5">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Ngân hàng</span>
                <span className="font-bold text-slate-900 dark:text-white">Vietcombank (VCB)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Chủ tài khoản</span>
                <span className="font-bold text-slate-900 dark:text-white">NGUYEN NGOC MINH</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Số tài khoản</span>
                <button
                  type="button"
                  onClick={() => copyText('acct', '9855499988')}
                  className="inline-flex items-center gap-1.5 font-mono font-extrabold text-slate-900 dark:text-white hover:text-ptit cursor-pointer"
                >
                  9855499988
                  {copiedField === 'acct' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 opacity-60" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Nội dung CK</span>
                <button
                  type="button"
                  onClick={() => copyText('memo', booking.paymentCode)}
                  className="inline-flex items-center gap-1.5 font-mono font-extrabold text-ptit dark:text-red-400 cursor-pointer"
                >
                  {booking.paymentCode}
                  {copiedField === 'memo' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 opacity-70" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400">Đơn giá tính giờ</span>
                <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                  {formatVND(booking.pricePerHour)} / giờ
                </span>
              </div>
            </div>

            {/* Warning box */}
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Lưu ý quan trọng:
              </div>
              <p>
                • Sau khi nhấn <strong>Xác nhận thanh toán</strong>, ghế chuyển sang màu{' '}
                <strong className="text-rose-600 dark:text-rose-400">Đỏ</strong>, bắt đầu tính giờ và
                hiển thị nút <strong>Checkout ngay</strong> trực tiếp trên màn hình.
              </p>
              <p>
                • Quá 5 phút hoặc hủy không thanh toán sẽ bị tính{' '}
                <strong>
                  {strikesNext}/{strikesNeeded} lần vi phạm
                </strong>
                {willTriggerBan && (
                  <span className="text-rose-600 dark:text-rose-400 font-bold">
                    {' '}
                    (Sẽ kích hoạt cấm đặt chỗ: {penalty?.nextTierLabel}!)
                  </span>
                )}
              </p>
            </div>

            {/* Primary Confirm Button */}
            <button
              type="button"
              disabled={submitting || remainingSeconds <= 0}
              onClick={onConfirmPay}
              className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              {submitting ? 'Đang xác nhận thanh toán...' : 'Xác nhận đã thanh toán & Bắt đầu tính giờ'}
            </button>

            {/* Secondary Cancel button */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => onCancelHold('cancel')}
              className="w-full py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold transition cursor-pointer"
            >
              Hủy giữ chỗ (Tính 1 lần không thanh toán)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
