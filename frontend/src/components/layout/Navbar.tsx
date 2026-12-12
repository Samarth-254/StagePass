import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ProfileModal } from './ProfileModal';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = user?.role === 'admin';

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `border-b-2 px-1 py-4 text-sm font-semibold transition-colors whitespace-nowrap ${
      isActive
        ? 'border-rose-600 text-rose-600'
        : 'border-transparent text-slate-600 hover:text-slate-900'
    }`;

  const currentAdminTab = new URLSearchParams(location.search).get('tab') || 'analytics';
  const adminTabClass = (tab: string) =>
    `border-b-2 px-1 py-4 text-sm font-semibold transition-colors whitespace-nowrap ${
      location.pathname === '/admin' && currentAdminTab === tab
        ? 'border-rose-600 text-rose-600'
        : 'border-transparent text-slate-600 hover:text-slate-900'
    }`;

  const homePath = !isAuthenticated ? '/login' : isAdmin ? '/admin?tab=analytics' : '/events';

  return (
    <>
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
                  <>
                    <Link to="/admin?tab=analytics" className={adminTabClass('analytics')}>
                      Analytics
                    </Link>
                    <Link to="/admin?tab=events" className={adminTabClass('events')}>
                      Manage Events
                    </Link>
                    <Link to="/admin?tab=bookings" className={adminTabClass('bookings')}>
                      Bookings &amp; Attendees
                    </Link>
                  </>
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
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  aria-label="Open profile menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 text-sm font-bold text-white ring-2 ring-rose-100 transition-transform hover:scale-105 focus:outline-none focus-visible:ring-rose-500"
                >
                  {user.name.charAt(0).toUpperCase()}
                </button>

                {menuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
                    <div className="border-b border-slate-100 px-4 py-3">
                      <p className="truncate text-sm font-bold text-slate-900">{user.name}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                    <div className="p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setProfileOpen(true);
                        }}
                        className="flex w-full items-center rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Profile
                      </button>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center rounded-xl px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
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
            className="flex items-center gap-5 overflow-x-auto border-t border-slate-100 px-4 sm:hidden"
          >
            {isAdmin ? (
              <>
                <Link to="/admin?tab=analytics" className={adminTabClass('analytics')}>
                  Analytics
                </Link>
                <Link to="/admin?tab=events" className={adminTabClass('events')}>
                  Manage Events
                </Link>
                <Link to="/admin?tab=bookings" className={adminTabClass('bookings')}>
                  Bookings
                </Link>
              </>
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

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  );
}
