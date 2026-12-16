// client/src/components/Navbar.jsx
import { Link, useLocation } from 'react-router-dom';
import {
  Sun,
  Moon,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  History,
  ClipboardCheck,
  MapPin,
  Shield,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatBanCountdown } from '../utils/format.js';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Navbar({
  stats,
  historyCount = 0,
  banRemainingSec = 0,
  onOpenPenalty,
  onOpenHistory,
}) {
  const { theme, toggleTheme } = useTheme();
  const { user, penalty, isAdmin, isStaff, logout } = useAuth();
  const location = useLocation();

  const isStaffRoute = location.pathname.startsWith('/receptionist');
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isBanned = Boolean(penalty?.isBanned && banRemainingSec > 0);
  const hasStrikes = Boolean(penalty && (penalty.unpaidHoldCount > 0 || penalty.banLevel > 0));

  return (
    <header className="shrink-0 z-40 h-14 bg-white dark:bg-[#111113] border-b border-zinc-200 dark:border-zinc-800/90">
      <div className="max-w-[1680px] h-full mx-auto px-3 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Flat Brand Mark + Quiet Inline Live Telemetry */}
        <div className="flex items-center gap-4 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <img
              src="/logo-seatptit.png"
              alt="SeatPTIT"
              className="w-9 h-9 object-contain shrink-0 transition-transform duration-150 group-hover:scale-105"
            />
            <div className="flex items-baseline gap-1.5">
              <span className="text-[17px] font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                Seat<span className="text-ptit">PTIT</span>
              </span>
              <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Thư viện
              </span>
            </div>
          </Link>

          {stats && !isStaffRoute && !isAdminRoute && (
            <div className="hidden xl:flex items-center gap-4 pl-4 border-l border-zinc-200 dark:border-zinc-800 text-xs tabular-nums">
              <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                <span>Tổng</span>
                <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {stats.total}
                </strong>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-500" />
                <span>Trống</span>
                <strong className="font-semibold text-zinc-950 dark:text-white">
                  {stats.available}
                </strong>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>Đợi TT</span>
                <strong className="font-semibold text-zinc-950 dark:text-white">
                  {stats.pending_payment}
                </strong>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                <span className="w-2 h-2 rounded-full bg-ptit" />
                <span>Đã đặt</span>
                <strong className="font-semibold text-zinc-950 dark:text-white">
                  {stats.occupied}
                </strong>
              </div>
            </div>
          )}
        </div>

        {/* Right: Uniform Flat Monochrome Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onOpenPenalty && (
            <button
              type="button"
              onClick={onOpenPenalty}
              className={`h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-lg text-xs font-medium border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer tabular-nums ${
                isBanned
                  ? 'bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/60 text-ptit dark:text-red-400 border-red-200 dark:border-red-900/70'
                  : 'bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800'
              }`}
              title="Xem quy tắc chống giữ chỗ không thanh toán & tiến độ vi phạm"
            >
              {isBanned ? (
                <ShieldAlert className="w-3.5 h-3.5 text-ptit dark:text-red-400 shrink-0" />
              ) : (
                <ShieldCheck
                  className={`w-3.5 h-3.5 shrink-0 ${
                    hasStrikes
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                />
              )}
              <span className="hidden sm:inline">
                {isBanned
                  ? `Bị cấm ${formatBanCountdown(banRemainingSec)}`
                  : 'Quy tắc phạt'}
              </span>
              {!isBanned && (
                <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 leading-none">
                  {penalty?.unpaidHoldCount || 0}/{penalty?.strikesNeededForNextBan || 3}
                </span>
              )}
            </button>
          )}

          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer tabular-nums"
              title="Mở lịch sử đặt chỗ chi tiết"
            >
              <History className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
              <span className="hidden sm:inline">Lịch sử</span>
              <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 leading-none">
                {historyCount}
              </span>
            </button>
          )}

          {(isStaffRoute || isAdminRoute) && (
            <Link
              to="/"
              title="Quay về sơ đồ đặt chỗ"
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 transition-[background-color,transform] duration-150 active:scale-[0.98]"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Về sơ đồ</span>
            </Link>
          )}

          {isStaff && !isStaffRoute && (
            <Link
              to="/receptionist"
              title="Chuyển sang trang Quầy Receptionist"
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 transition-[background-color,transform] duration-150 active:scale-[0.98]"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
              <span className="hidden lg:inline">Receptionist</span>
            </Link>
          )}

          {isAdmin && !isAdminRoute && (
            <Link
              to="/admin"
              title="Chuyển sang trang Quản trị Admin"
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 transition-[background-color,transform] duration-150 active:scale-[0.98]"
            >
              <Shield className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
              <span className="hidden lg:inline">Admin</span>
            </Link>
          )}

          <div className="hidden md:block w-px h-5 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />

          {user && (
            <div className="hidden md:flex items-center gap-2 pr-1">
              <span className="w-7 h-7 rounded-full bg-zinc-900 dark:bg-zinc-200 text-white dark:text-zinc-900 text-[11px] font-bold flex items-center justify-center shrink-0">
                {getInitials(user.fullName)}
              </span>
              <div className="leading-tight">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 max-w-[124px] truncate">
                  {user.fullName}
                </div>
                <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400 font-mono">
                  {user.studentId}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Chuyển đổi giao diện Sáng / Tối"
            title={
              theme === 'dark'
                ? 'Chuyển sang giao diện Sáng (Phím G)'
                : 'Chuyển sang giao diện Tối (Phím G)'
            }
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={logout}
            title="Đăng xuất"
            className="h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-lg bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white border border-zinc-200 dark:border-zinc-800 text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Thoát</span>
          </button>
        </div>
      </div>
    </header>
  );
}
