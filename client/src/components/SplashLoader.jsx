// client/src/components/SplashLoader.jsx
import { useEffect, useState } from 'react';

const LOAD_DURATION_MS = 2150; // ~2.15s tiến trình 0 -> 100%
const FADE_OUT_MS = 380; // ~0.38s fade-out mượt (tổng ~2.5s)

function getStatusText(progress) {
  if (progress < 35) return 'Đang khởi tạo không gian Thư viện PTIT...';
  if (progress < 75) return 'Đang đồng bộ 148 chỗ ngồi realtime...';
  if (progress < 100) return 'Đang hoàn thiện sơ đồ 2D & 3D...';
  return 'Sẵn sàng!';
}

export default function SplashLoader() {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const duration = prefersReduced ? 600 : LOAD_DURATION_MS;
    const startTime = performance.now();
    let rafId = 0;
    let unmountTimer = 0;

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(Math.min(100, Math.round(eased * 100)));

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setExiting(true);
        unmountTimer = window.setTimeout(() => {
          setVisible(false);
        }, FADE_OUT_MS);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (unmountTimer) window.clearTimeout(unmountTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Đang tải SeatPTIT"
      className={`fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#F7F7F8] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 select-none transition-all duration-[380ms] ease-out ${
        exiting ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Quầng sáng đỏ PTIT rất dịu ở trung tâm */}
      <div
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full opacity-90 dark:opacity-60 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(200,16,46,0.11) 0%, rgba(200,16,46,0.03) 45%, transparent 72%)',
        }}
      />

      {/* Trung tâm tối giản theo đúng tông màu web SeatPTIT */}
      <div className="splash-pop-in relative z-10 flex flex-col items-center text-center px-6 w-full max-w-sm">
        {/* Vòng xoay đơn sắc đỏ PTIT + Logo */}
        <div className="relative w-28 h-28 flex items-center justify-center mb-6">
          {/* Vòng nhịp thở nhẹ phía ngoài */}
          <div
            aria-hidden="true"
            className="splash-pulse-ring absolute -inset-2 rounded-full border border-ptit/30 dark:border-ptit/40"
          />

          {/* Vòng tròn mảnh xoay mượt màu đỏ PTIT */}
          <div
            aria-hidden="true"
            className="splash-spin absolute inset-0 rounded-full border-[3px] border-zinc-200 dark:border-zinc-800 border-t-ptit dark:border-t-ptit"
          />

          {/* Logo SeatPTIT trên nền tròn sạch */}
          <div className="relative w-20 h-20 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-sm flex items-center justify-center overflow-hidden">
            {!logoError ? (
              <img
                src="/logo-seatptit.png"
                alt="SeatPTIT"
                onError={() => setLogoError(true)}
                className="w-16 h-16 object-contain"
              />
            ) : (
              <span className="text-3xl font-extrabold text-ptit">S</span>
            )}
          </div>
        </div>

        {/* Tên thương hiệu đồng bộ hoàn toàn với Navbar */}
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-none mb-2">
          <span className="text-zinc-900 dark:text-white">Seat</span>
          <span className="text-ptit">PTIT</span>
        </h1>

        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500 dark:text-zinc-400 mb-6">
          Thư viện PTIT 3D • 148 Chỗ ngồi
        </p>

        {/* Thanh tiến trình đỏ PTIT gọn đẹp */}
        <div className="w-full max-w-[270px] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-500 dark:text-zinc-400 font-medium truncate pr-2">
              {getStatusText(progress)}
            </span>
            <span className="font-mono font-bold text-ptit shrink-0">{progress}%</span>
          </div>

          <div className="relative h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
            <div
              className="relative h-full rounded-full bg-gradient-to-r from-ptit-dark to-ptit overflow-hidden transition-[width] duration-75 ease-out"
              style={{ width: `${progress}%` }}
            >
              <div
                aria-hidden="true"
                className="splash-bar-sheen absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
