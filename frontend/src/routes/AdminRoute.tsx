import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function AdminRoute() {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user?.role !== 'admin') {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-fuchsia-400">403</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-white">Access restricted</h1>
        <p className="mt-2 text-sm text-zinc-400">
          You need administrator permissions to view this page.
        </p>
        <Link
          to="/events"
          className="mt-6 inline-flex items-center rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:brightness-110"
        >
          Back to Discover
        </Link>
      </div>
    );
  }

  return <Outlet />;
}
