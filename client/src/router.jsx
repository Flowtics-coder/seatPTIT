// client/src/router.jsx
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AuthPage from './pages/AuthPage.jsx';
import BookingPage from './pages/BookingPage.jsx';
import ReceptionistPage from './pages/ReceptionistPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

function FullScreenSpinner() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 gap-3">
      <div className="w-10 h-10 rounded-full border-4 border-ptit border-t-transparent animate-spin" />
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        Đang tải phiên SeatPTIT...
      </p>
    </div>
  );
}

function ProtectedRoute({ children, staffOnly = false, adminOnly = false }) {
  const { loading, isAuthenticated, isStaff, isAdmin } = useAuth();
  if (loading) return <FullScreenSpinner />;
  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  if (staffOnly && !isStaff) return <Navigate to="/" replace />;
  return children;
}

function GuestOnlyRoute({ children }) {
  const { loading, isAuthenticated } = useAuth();
  if (loading) return <FullScreenSpinner />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return children;
}

export const router = createBrowserRouter(
  [
    {
      path: '/auth',
      element: (
        <GuestOnlyRoute>
          <AuthPage />
        </GuestOnlyRoute>
      ),
    },
    {
      path: '/',
      element: (
        <ProtectedRoute>
          <BookingPage />
        </ProtectedRoute>
      ),
    },
    {
      path: '/receptionist',
      element: (
        <ProtectedRoute staffOnly>
          <ReceptionistPage />
        </ProtectedRoute>
      ),
    },
    {
      path: '/admin',
      element: (
        <ProtectedRoute adminOnly>
          <AdminPage />
        </ProtectedRoute>
      ),
    },
    {
      path: '*',
      element: <Navigate to="/" replace />,
    },
  ],
  { basename: import.meta.env.BASE_URL }
);
