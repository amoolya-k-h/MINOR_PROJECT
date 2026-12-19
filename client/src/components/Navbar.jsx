import { useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Activity,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  Dumbbell,
  History,
  CalendarDays,
  Trophy,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const handleSectionLink = (sectionId) => {
    setMobileOpen(false);
    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate(`/#${sectionId}`);
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors duration-200 ${
      isActive ? 'text-[#A3E635]' : 'text-[#A1A1AA] hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#0B0F0D]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to={isAuthenticated ? '/dashboard' : '/'}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 group"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A3E635]/15 border border-[#A3E635]/30 text-[#A3E635] transition-transform duration-200 group-hover:scale-105">
            <Activity className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="text-base font-extrabold tracking-tight text-white">
              FITVISION <span className="text-[#A3E635]">AI</span>
            </span>
            <p className="hidden sm:block text-[10px] font-medium uppercase tracking-widest text-[#A1A1AA]">
              Personal AI Trainer
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        {!isAuthenticated ? (
          <nav className="hidden md:flex items-center gap-7">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/exercises" className={navLinkClass}>
              Exercises
            </NavLink>
            <button
              type="button"
              onClick={() => handleSectionLink('features')}
              className="text-sm font-medium text-[#A1A1AA] transition-colors hover:text-white"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => handleSectionLink('about')}
              className="text-sm font-medium text-[#A1A1AA] transition-colors hover:text-white"
            >
              About
            </button>
          </nav>
        ) : (
          <nav className="hidden lg:flex items-center gap-5">
            <NavLink to="/dashboard" className={navLinkClass}>
              <span className="flex items-center gap-1.5">
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </span>
            </NavLink>
            <NavLink to="/exercises" className={navLinkClass}>
              <span className="flex items-center gap-1.5">
                <Dumbbell className="h-4 w-4" />
                Exercises
              </span>
            </NavLink>
            <NavLink to="/history" className={navLinkClass}>
              <span className="flex items-center gap-1.5">
                <History className="h-4 w-4" />
                History
              </span>
            </NavLink>
            <NavLink to="/calendar" className={navLinkClass}>
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" />
                Calendar
              </span>
            </NavLink>
            <NavLink to="/leaderboard" className={navLinkClass}>
              <span className="flex items-center gap-1.5">
                <Trophy className="h-4 w-4" />
                Leaderboard
              </span>
            </NavLink>
            <NavLink to="/profile" className={navLinkClass}>
              <span className="flex items-center gap-1.5">
                <User className="h-4 w-4" />
                Profile
              </span>
            </NavLink>
          </nav>
        )}

        {/* Desktop Actions */}
        <div className="hidden lg:flex items-center gap-3">
          {!isAuthenticated ? (
            <>
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors hover:text-[#A3E635]"
              >
                Login
              </Link>
              <Link to="/register" className="btn-primary !py-2 !px-4">
                Get Started
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#141A17] px-3 py-1.5 text-sm text-white hover:border-[#A3E635]/40 transition-colors"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#A3E635]/20 text-xs font-bold text-[#A3E635]">
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </span>
                <span className="max-w-[100px] truncate font-medium">
                  {user?.name}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-sm font-medium text-[#A1A1AA] transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          )}
        </div>

        {/* Tablet/Mobile unauth CTA + Hamburger */}
        <div className="flex items-center gap-2 lg:hidden">
          {!isAuthenticated && (
            <div className="hidden sm:flex items-center gap-2 md:mr-1">
              <Link to="/login" className="px-3 py-1.5 text-sm font-semibold text-white">
                Login
              </Link>
              <Link to="/register" className="btn-primary !py-1.5 !px-3.5 text-xs">
                Get Started
              </Link>
            </div>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-xl border border-white/10 p-2 text-white hover:bg-[#141A17]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#0B0F0D] px-4 py-4 space-y-1.5">
          {!isAuthenticated ? (
            <>
              <NavLink
                to="/"
                end
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-[#141A17]"
              >
                Home
              </NavLink>
              <NavLink
                to="/exercises"
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-[#141A17]"
              >
                Exercises
              </NavLink>
              <button
                type="button"
                onClick={() => handleSectionLink('features')}
                className="block w-full text-left rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-[#141A17]"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => handleSectionLink('about')}
                className="block w-full text-left rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-[#141A17]"
              >
                About
              </button>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary !py-2.5"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary !py-2.5"
                >
                  Get Started
                </Link>
              </div>
            </>
          ) : (
            <>
              {[
                { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
                { to: '/exercises', label: 'Exercises', icon: Dumbbell },
                { to: '/history', label: 'History', icon: History },
                { to: '/calendar', label: 'Calendar', icon: CalendarDays },
                { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
                { to: '/profile', label: 'Profile', icon: User },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-white hover:bg-[#141A17]"
                  >
                    <Icon className="h-4 w-4 text-[#A3E635]" />
                    {item.label}
                  </NavLink>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}
