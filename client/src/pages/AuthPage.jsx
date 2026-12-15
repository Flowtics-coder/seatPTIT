// client/src/pages/AuthPage.jsx
import { useState } from 'react';
import {
  Sun,
  Moon,
  LogIn,
  UserPlus,
  ShieldCheck,
  Box,
  QrCode,
  Clock,
  Sparkles,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function AuthPage() {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [loginForm, setLoginForm] = useState({
    identifier: '',
    password: '',
  });

  const [registerForm, setRegisterForm] = useState({
    fullName: '',
    studentId: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(loginForm.identifier, loginForm.password);
      showToast(`Chào mừng ${data.user.fullName} quay lại SeatPTIT!`, 'success');
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (registerForm.password !== registerForm.confirmPassword) {
      setError('Mật khẩu xác nhận không khớp');
      return;
    }
    setSubmitting(true);
    try {
      const data = await register({
        fullName: registerForm.fullName,
        studentId: registerForm.studentId,
        email: registerForm.email,
        password: registerForm.password,
      });
      showToast(`Tạo tài khoản thành công! Xin chào ${data.user.fullName}.`, 'success');
    } catch (err) {
      const firstDetail = err.details?.[0]?.message;
      setError(firstDetail || err.message || 'Đăng ký thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-rose-50/70 dark:from-slate-950 dark:via-slate-900 dark:to-rose-950/30 flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-ptit to-rose-700 text-white flex items-center justify-center font-extrabold text-lg shadow">
            S
          </div>
          <div>
            <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Seat<span className="text-ptit">PTIT</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Hệ thống đặt chỗ tự học 3D • Thư viện PTIT
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span>Chế độ Sáng</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-slate-700" />
              <span>Chế độ Tối</span>
            </>
          )}
        </button>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Feature Pitch */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 dark:bg-red-950/60 border border-red-200/80 dark:border-red-800/60 text-ptit dark:text-red-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            Bắt buộc đăng ký / đăng nhập tài khoản để đặt chỗ ngồi
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              Khám phá không gian 3D &amp; đặt chỗ ngồi trực quan tại{' '}
              <span className="text-ptit">SEATPTIT</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Đi dạo góc nhìn thứ nhất như game FPS, ngồi thử từng ghế xoay 360°, giữ chỗ 5 phút
              thanh toán VietQR, tự động tính giờ và nhấn Checkout trực tiếp ngay trên màn hình.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <Box className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Không gian 3D chân thực (148 ghế)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PTIT PC (24), Khu bàn đôi (12), Khu ghế đơn 3 dãy tách đôi (96), Đối diện cửa sổ
                (16), 6 Kệ sách rộng &amp; 16 Tủ đồ đóng mở được.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <QrCode className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Giữ chỗ 5 phút &amp; Thanh toán VietQR
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Xanh lá = Trống, Vàng = Đợi thanh toán 5p, Đỏ = Đã đặt &amp; đang tính giờ sử dụng.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Chống giữ chỗ ảo công bằng
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                3 lần giữ không thanh toán phạt tăng dần: 5p → 30p → 1h → 12h → 1 ngày → 1 tuần → 1
                tháng → 6 tháng → 1 năm (reset sau 1 ngày giờ VN).
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Checkout trực tiếp trên web
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sau khi thanh toán, đồng hồ bắt đầu tính giờ và nút Checkout hiển thị ngay lập tức;
                cần Checkout trước khi đặt chỗ ngồi tiếp theo.
              </p>
            </div>
          </div>
        </div>

        {/* Right Auth Card — KHÔNG hiển thị tài khoản có sẵn, yêu cầu người dùng đăng ký hoặc tự nhập */}
        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            {/* Tabs */}
            <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800/80 p-1.5 gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl text-sm font-bold transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-slate-900 text-ptit shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LogIn className="w-4 h-4" />
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl text-sm font-bold transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-900 text-ptit shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Đăng ký tài khoản
              </button>
            </div>

            <div className="p-6 space-y-5">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Email hoặc Mã sinh viên
                    </label>
                    <input
                      type="text"
                      required
                      value={loginForm.identifier}
                      onChange={(e) =>
                        setLoginForm((f) => ({ ...f, identifier: e.target.value }))
                      }
                      placeholder="Nhập Email hoặc Mã sinh viên của bạn..."
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-ptit"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Mật khẩu
                    </label>
                    <div className="relative">
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        value={loginForm.password}
                        onChange={(e) =>
                          setLoginForm((f) => ({ ...f, password: e.target.value }))
                        }
                        placeholder="Nhập mật khẩu..."
                        className="w-full px-3.5 py-2.5 pr-10 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-ptit"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        tabIndex={-1}
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl bg-ptit hover:bg-ptit-dark disabled:opacity-60 text-white font-bold text-sm shadow-md shadow-ptit/20 transition cursor-pointer"
                  >
                    {submitting ? 'Đang đăng nhập...' : 'Đăng nhập vào SeatPTIT'}
                  </button>

                  <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
                    Chưa có tài khoản?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError('');
                      }}
                      className="font-bold text-ptit hover:underline cursor-pointer"
                    >
                      Đăng ký tài khoản mới ngay
                    </button>
                  </p>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Họ và tên
                    </label>
                    <input
                      type="text"
                      required
                      value={registerForm.fullName}
                      onChange={(e) =>
                        setRegisterForm((f) => ({ ...f, fullName: e.target.value }))
                      }
                      placeholder="VD: Nguyễn Văn A"
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-ptit"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Mã sinh viên
                      </label>
                      <input
                        type="text"
                        required
                        value={registerForm.studentId}
                        onChange={(e) =>
                          setRegisterForm((f) => ({
                            ...f,
                            studentId: e.target.value.toUpperCase(),
                          }))
                        }
                        placeholder="VD: B25DCCN001"
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm uppercase bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-ptit"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={registerForm.email}
                        onChange={(e) =>
                          setRegisterForm((f) => ({ ...f, email: e.target.value }))
                        }
                        placeholder="email@ptit.edu.vn"
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-ptit"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Mật khẩu (≥ 6 ký tự)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={registerForm.password}
                        onChange={(e) =>
                          setRegisterForm((f) => ({ ...f, password: e.target.value }))
                        }
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-ptit"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Nhập lại mật khẩu
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={registerForm.confirmPassword}
                        onChange={(e) =>
                          setRegisterForm((f) => ({ ...f, confirmPassword: e.target.value }))
                        }
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-ptit"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl bg-ptit hover:bg-ptit-dark disabled:opacity-60 text-white font-bold text-sm shadow-md shadow-ptit/20 transition cursor-pointer"
                  >
                    {submitting ? 'Đang tạo tài khoản...' : 'Đăng ký & Vào đặt chỗ'}
                  </button>

                  <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
                    Đã có tài khoản?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError('');
                      }}
                      className="font-bold text-ptit hover:underline cursor-pointer"
                    >
                      Quay lại đăng nhập
                    </button>
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
