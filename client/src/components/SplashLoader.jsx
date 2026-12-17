// client/src/components/SplashLoader.jsx
import { useEffect, useState } from 'react';

const LOAD_DURATION_MS = 2250; // ~2.25s tiến trình 0 -> 100%
const FADE_OUT_MS = 450; // ~0.45s hiệu ứng mở màn mượt (tổng ~2.7s)

function getStatusText(progress) {
  if (progress < 34) return 'Đang khởi tạo không gian Thư viện PTIT 3D...';
  if (progress < 72) return 'Đang đồng bộ 148 chỗ ngồi & dữ liệu realtime...';
  if (progress < 100) return 'Đang hoàn thiện ánh sáng & sơ đồ 2D/3D...';
  return 'Sẵn sàng trải nghiệm SeatPTIT!';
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

    const duration = prefersReduced ? 650 : LOAD_DURATION_MS;
    const startTime = performance.now();
    let rafId = 0;
    let unmountTimer = 0;

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Easing mượt: tăng tốc đầu, êm dần cuối
      const eased = 1 - Math.pow(1 - t, 3);
      const pct = Math.min(100, Math.round(eased * 100));
      setProgress(pct);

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
      className={`fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#07080F] text-white select-none transition-all duration-[450ms] ease-out ${
        exiting ? 'opacity-0 scale-[1.04] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Nền lưới kiến trúc 3D mờ tinh tế */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.09]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(circle at center, black 25%, transparent 80%)',
          WebkitMaskImage: 'radial-gradient(circle at center, black 25%, transparent 80%)',
        }}
      />

      {/* 3 quầng sáng Aurora sặc sỡ (GPU translate3d, siêu nhẹ) */}
      <div
        aria-hidden="true"
        className="splash-aurora-a absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(244,63,94,0.68) 0%, rgba(249,115,22,0.28) 42%, transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="splash-aurora-b absolute -bottom-28 -right-24 w-[460px] h-[460px] rounded-full opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(6,182,212,0.62) 0%, rgba(99,102,241,0.34) 44%, transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="splash-aurora-a absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(168,85,247,0.45) 0%, rgba(236,72,153,0.18) 45%, transparent 70%)',
        }}
      />

      {/* Trung tâm: Vòng hào quang lăng kính + Logo + Tiêu đề + Thanh tiến trình */}
      <div className="splash-pop-in relative z-10 flex flex-col items-center text-center px-6 w-full max-w-md">
        {/* Cụm vòng hào quang 2 lớp + Logo SeatPTIT */}
        <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center mb-7">
          {/* Ánh hào quang tỏa nhẹ phía sau */}
          <div
            aria-hidden="true"
            className="splash-spin absolute -inset-3 rounded-full opacity-55 blur-xl"
            style={{
              background:
                'conic-gradient(from 0deg, #f43f5e, #f59e0b, #10b981, #06b6d4, #6366f1, #ec4899, #f43f5e)',
            }}
          />

          {/* Vòng ngoài xoay lăng kính đa sắc */}
          <div
            aria-hidden="true"
            className="splash-spin absolute inset-0 rounded-full p-[3px]"
            style={{
              background:
                'conic-gradient(from 0deg, #fb7185, #fbbf24, #34d399, #22d3ee, #818cf8, #f472b6, #fb7185)',
            }}
          >
            <div className="w-full h-full rounded-full bg-[#090B16]" />
          </div>

          {/* Vòng quỹ đạo trong xoay ngược chiều */}
          <div
            aria-hidden="true"
            className="splash-spin-reverse absolute inset-2.5 rounded-full border border-dashed border-white/25"
          >
            <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_10px_#22d3ee]" />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_10px_#fb7185]" />
          </div>

          {/* Logo SeatPTIT nổi bật ở giữa */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-white/15 to-white/5 border border-white/20 backdrop-blur-md flex items-center justify-center shadow-2xl overflow-hidden">
            {!logoError ? (
              <img
                src="/logo-seatptit.png"
                alt="SeatPTIT"
                onError={() => setLogoError(true)}
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-[0_4px_14px_rgba(244,63,94,0.45)]"
              />
            ) : (
              <span className="text-3xl font-black tracking-tight bg-gradient-to-br from-rose-400 via-amber-300 to-cyan-300 bg-clip-text text-transparent">
                S
              </span>
            )}
          </div>
        </div>

        {/* Tên thương hiệu ánh sáng đa sắc */}
        <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-none mb-2">
          <span className="text-white">Seat</span>
          <span
            className="splash-text-shimmer bg-clip-text text-transparent"
            style={{
              backgroundImage:
                'linear-gradient(90deg, #fb7185 0%, #fcd34d 25%, #34d399 50%, #22d3ee 75%, #fb7185 100%)',
            }}
          >
            PTIT
          </span>
        </h1>

        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.26em] text-slate-300/85 mb-7">
          Thư viện PTIT 3D • 148 Chỗ ngồi
        </p>

        {/* Thanh tiến trình sặc sỡ + % */}
        <div className="w-full max-w-[300px] space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-300 truncate pr-2">{getStatusText(progress)}</span>
            <span className="font-mono font-extrabold text-transparent bg-gradient-to-r from-amber-300 via-cyan-300 to-rose-300 bg-clip-text shrink-0">
              {progress}%
            </span>
          </div>

          <div className="relative h-2.5 w-full rounded-full bg-white/10 border border-white/10 overflow-hidden shadow-inner">
            <div
              className="relative h-full rounded-full overflow-hidden transition-[width] duration-75 ease-out"
              style={{
                width: `${progress}%`,
                background:
                  'linear-gradient(90deg, #f43f5e 0%, #f59e0b 28%, #10b981 55%, #06b6d4 78%, #8b5cf6 100%)',
                boxShadow: '0 0 18px rgba(34, 211, 238, 0.45)',
              }}
            >
              <div
                aria-hidden="true"
                className="splash-bar-sheen absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
