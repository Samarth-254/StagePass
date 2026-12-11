import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
      isActive
        ? 'bg-white/15 text-white shadow-sm ring-1 ring-white/20'
        : 'text-zinc-400 hover:bg-white/5 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-zinc-950/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-7">
          <Link
            to={isAuthenticated ? '/events' : '/login'}
            className="flex items-center gap-2.5 rounded-xl text-lg font-extrabold tracking-tight text-white focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-rose-500 text-sm font-extrabold text-white shadow-lg shadow-fuchsia-950/50">
              S
            </span>
            <span className="font-display">
              Stage<span className="text-fuchsia-400">Pass</span>
            </span>
          </Link>

          {isAuthenticated && (
            <nav aria-label="Main navigation" className="hidden items-center gap-1.5 sm:flex">
              <NavLink to="/events" className={navLinkClass}>
                Discover
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                My Tickets
              </NavLink>
              {user?.role === 'admin' && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              )}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 md:flex">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-rose-500 text-[10px] font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="text-xs font-medium text-zinc-200">{user.name}</span>
              </div>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-fuchsia-950/40 hover:brightness-110"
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
          className="flex items-center gap-1 border-t border-white/10 px-4 py-2 sm:hidden"
        >
          <NavLink to="/events" className={navLinkClass}>
            Discover
          </NavLink>
          <NavLink to="/bookings" className={navLinkClass}>
            My Tickets
          </NavLink>
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin
            </NavLink>
          )}
        </nav>
      )}
    </header>
  );
}
