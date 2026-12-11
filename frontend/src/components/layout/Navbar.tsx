import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `border-b-2 px-1 py-4 text-sm font-semibold transition-colors ${
      isActive
        ? 'border-rose-600 text-rose-600'
        : 'border-transparent text-slate-600 hover:text-slate-900'
    }`;

  const homePath = !isAuthenticated ? '/login' : isAdmin ? '/admin' : '/events';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            to={homePath}
            className="flex items-center gap-2.5 rounded-lg text-lg font-extrabold tracking-tight text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-sm font-extrabold text-white shadow-xs">
              S
            </span>
            <span className="font-display">
              Stage<span className="text-rose-600">Pass</span>
            </span>
          </Link>

          {isAuthenticated && (
            <nav aria-label="Main navigation" className="hidden items-center gap-6 sm:flex">
              {isAdmin ? (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin Console
                </NavLink>
              ) : (
                <>
                  <NavLink to="/events" className={navLinkClass}>
                    Events
                  </NavLink>
                  <NavLink to="/bookings" className={navLinkClass}>
                    My Bookings
                  </NavLink>
                </>
              )}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <div className="hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 md:flex">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-[11px] font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="text-xs font-semibold text-slate-700">{user.name}</span>
              </div>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-rose-500"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>

      {isAuthenticated && (
        <nav
          aria-label="Mobile navigation"
          className="flex items-center gap-5 border-t border-slate-100 px-4 sm:hidden"
        >
          {isAdmin ? (
            <NavLink to="/admin" className={navLinkClass}>
              Admin Console
            </NavLink>
          ) : (
            <>
              <NavLink to="/events" className={navLinkClass}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
