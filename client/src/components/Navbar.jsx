// client/src/components/Navbar.jsx
import { Link, useLocation } from 'react-router-dom';
import {
  Sun,
  Moon,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  History,
  UserCircle2,
  ClipboardCheck,
  MapPin,
  Shield,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatBanCountdown } from '../utils/format.js';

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

  return (
    <header className="shrink-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 shadow-xs">
      <div className="max-w-[1680px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Brand + Clear Larger Live Seat Counters */}
        <div className="flex items-center gap-3.5">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-ptit to-rose-700 text-white flex items-center justify-center font-extrabold text-lg shadow-sm group-hover:scale-105 transition">
              S
            </div>
            <div className="leading-tight">
              <div className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                Seat<span className="text-ptit">PTIT</span>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-red-50 text-ptit dark:bg-red-950/60 dark:text-red-300 border border-red-200/70 dark:border-red-800/60">
                  3D
                </span>
              </div>
            </div>
          </Link>

          {stats && !isStaffRoute && !isAdminRoute && (
            <div className="hidden xl:flex items-center gap-2 pl-3.5 border-l border-slate-200 dark:border-slate-800 text-xs sm:text-sm">
              <span className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 font-extrabold text-slate-800 dark:text-slate-100">
                Tổng {stats.total}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-extrabold border border-emerald-200/80 dark:border-emerald-800/70">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Trống: {stats.available}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-extrabold border border-amber-200/80 dark:border-amber-800/70">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                Đợi TT: {stats.pending_payment}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-extrabold border border-rose-200/80 dark:border-rose-800/70">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                Đã đặt: {stats.occupied}
              </span>
            </div>
          )}
        </div>

        {/* Right: Penalty + History + User + Theme + Logout */}
        <div className="flex items-center gap-2 ml-auto">
          {onOpenPenalty && (
            <button
              type="button"
              onClick={onOpenPenalty}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                isBanned
                  ? 'bg-rose-100 hover:bg-rose-200 dark:bg-rose-950/80 dark:hover:bg-rose-900 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-700 animate-pulse'
                  : penalty && (penalty.unpaidHoldCount > 0 || penalty.banLevel > 0)
                  ? 'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
              title="Xem quy tắc chống giữ chỗ không thanh toán & tiến độ vi phạm"
            >
              {isBanned ? (
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {isBanned
                  ? `Cấm: ${formatBanCountdown(banRemainingSec)}`
                  : `Quy tắc phạt (${penalty?.unpaidHoldCount || 0}/${penalty?.strikesNeededForNextBan || 3})`}
              </span>
              <span className="sm:hidden">
                {isBanned
                  ? formatBanCountdown(banRemainingSec)
                  : `${penalty?.unpaidHoldCount || 0}/${penalty?.strikesNeededForNextBan || 3}`}
              </span>
            </button>
          )}

          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
              title="Xem lịch sử đặt chỗ gần đây"
            >
              <History className="w-4 h-4 text-ptit shrink-0" />
              <span className="hidden sm:inline">Lịch sử</span>
              <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-ptit text-white font-extrabold leading-none">
                {historyCount}
              </span>
            </button>
          )}

          {(isStaffRoute || isAdminRoute) && (
            <Link
              to="/"
              title="Quay về sơ đồ đặt chỗ 3D"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition"
            >
              <MapPin className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Về sơ đồ 3D</span>
            </Link>
          )}

          {isStaff && !isStaffRoute && (
            <Link
              to="/receptionist"
              title="Chuyển nhanh sang trang Quầy Receptionist"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold bg-ptit hover:bg-ptit-dark text-white shadow-sm transition"
            >
              <ClipboardCheck className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Quầy Receptionist</span>
            </Link>
          )}

          {isAdmin && !isAdminRoute && (
            <Link
              to="/admin"
              title="Chuyển nhanh sang trang Quản trị Admin"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition"
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Quản trị Admin</span>
            </Link>
          )}

          {user && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <UserCircle2 className="w-4 h-4 text-ptit shrink-0" />
              <div className="leading-tight">
                <div className="text-xs font-bold text-slate-900 dark:text-white max-w-[130px] truncate">
                  {user.fullName}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                  {user.studentId}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Chuyển đổi giao diện Sáng / Tối"
            title={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          <button
            type="button"
            onClick={logout}
            title="Đăng xuất"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/60 text-slate-700 hover:text-rose-600 dark:text-slate-200 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Thoát</span>
          </button>
        </div>
      </div>
    </header>
  );
}
