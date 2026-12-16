// client/src/components/PaymentQRModal.jsx
import { useEffect, useState } from 'react';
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

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !booking) return null;

  const totalSec = 300;
  const pct = Math.max(0, Math.min(100, (remainingSeconds / totalSec) * 100));
  const isUrgent = remainingSeconds <= 60;

  const copyText = async (label, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const strikesNext = (penalty?.unpaidHoldCount || 0) + 1;
  const strikesNeeded = penalty?.strikesNeededForNextBan || 3;
  const willTriggerBan = strikesNext >= strikesNeeded;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto animate-ui-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bg-white dark:bg-[#111113] w-full max-w-2xl rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden my-auto animate-ui-modal">
        {/* Flat Monochrome Header */}
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
              <QrCode className="w-4 h-4 text-zinc-800 dark:text-zinc-200" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-zinc-50 leading-tight truncate">
                Thanh toán giữ chỗ • Ghế {booking.seatCode}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                {booking.seatZoneName} • Quét VietQR trong 5 phút để bắt đầu tính giờ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            aria-label="Đóng cửa sổ thanh toán"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Countdown Progress Bar */}
        <div className="px-5 pt-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-400">
              <Clock className={`w-3.5 h-3.5 ${isUrgent ? 'text-ptit' : 'text-zinc-500'}`} />
              Thời gian thanh toán còn lại
            </span>
            <span
              className={`font-mono text-base font-bold tabular-nums ${
                isUrgent ? 'text-ptit' : 'text-zinc-950 dark:text-zinc-50'
              }`}
            >
              {formatMMSS(remainingSeconds)}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${
                isUrgent ? 'bg-ptit' : 'bg-zinc-900 dark:bg-zinc-100'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Body: QR + Transfer Spec Table */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-5 flex flex-col items-center">
            <div className="w-full max-w-[232px] rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-white">
              <img
                src="/qr-payment.png"
                alt="Mã QR thanh toán Vietcombank - NGUYEN NGOC MINH - 9855499988"
                className="w-full h-auto block object-contain"
              />
            </div>
            <span className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400 text-center">
              Quét bằng ứng dụng Ngân hàng / VietQR
            </span>
          </div>

          <div className="md:col-span-7 space-y-3">
            <dl className="rounded-xl bg-zinc-50 dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200/70 dark:divide-zinc-800 text-xs px-3.5">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-zinc-500 dark:text-zinc-400">Ngân hàng</dt>
                <dd className="font-semibold text-zinc-900 dark:text-zinc-100">Vietcombank (VCB)</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-zinc-500 dark:text-zinc-400">Chủ tài khoản</dt>
                <dd className="font-semibold text-zinc-900 dark:text-zinc-100">NGUYEN NGOC MINH</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-zinc-500 dark:text-zinc-400">Số tài khoản</dt>
                <dd>
                  <button
                    type="button"
                    onClick={() => copyText('acct', '9855499988')}
                    className="inline-flex items-center gap-1.5 font-mono font-bold text-zinc-950 dark:text-zinc-50 hover:text-ptit transition-colors cursor-pointer"
                  >
                    9855499988
                    {copiedField === 'acct' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 opacity-50" />
                    )}
                  </button>
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-zinc-500 dark:text-zinc-400">Nội dung CK</dt>
                <dd>
                  <button
                    type="button"
                    onClick={() => copyText('memo', booking.paymentCode)}
                    className="inline-flex items-center gap-1.5 font-mono font-bold text-ptit dark:text-red-400 cursor-pointer"
                  >
                    {booking.paymentCode}
                    {copiedField === 'memo' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 opacity-60" />
                    )}
                  </button>
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-zinc-500 dark:text-zinc-400">Đơn giá tính giờ</dt>
                <dd className="font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                  {formatVND(booking.pricePerHour)} / giờ
                </dd>
              </div>
            </dl>

            {/* Quiet Note Box */}
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-300 space-y-1 leading-relaxed">
              <div className="font-semibold text-zinc-800 dark:text-zinc-100 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-500" />
                Lưu ý trước khi xác nhận
              </div>
              <p>
                • Xác nhận thanh toán sẽ bắt đầu tính giờ và hiển thị nút <strong>Checkout</strong> trực tiếp.
              </p>
              <p>
                • Quá 5 phút hoặc hủy không thanh toán tính{' '}
                <strong>
                  {strikesNext}/{strikesNeeded} lần vi phạm
                </strong>
                {willTriggerBan && (
                  <span className="text-ptit dark:text-red-400 font-semibold">
                    {' '}
                    (kích hoạt cấm đặt chỗ: {penalty?.nextTierLabel})
                  </span>
                )}
                .
              </p>
            </div>

            <div className="space-y-2 pt-0.5">
              <button
                type="button"
                disabled={submitting || remainingSeconds <= 0}
                onClick={onConfirmPay}
                className="w-full h-11 px-4 rounded-lg bg-ptit hover:bg-ptit-dark disabled:opacity-50 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.985] cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submitting ? 'Đang xác nhận...' : 'Xác nhận đã thanh toán & Bắt đầu tính giờ'}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => onCancelHold('cancel')}
                className="w-full h-9 px-3 rounded-lg bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 border border-zinc-200 dark:border-zinc-800 text-xs font-medium transition-colors cursor-pointer"
              >
                Hủy giữ chỗ (Tính 1 lần không thanh toán)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
