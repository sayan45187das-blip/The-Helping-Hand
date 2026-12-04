import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/chatbot', label: 'AI Chatbot', icon: 'smart_toy' },
  { to: '/find-help', label: 'Find Help', icon: 'volunteer_activism' },
  { to: '/resources', label: 'Study Resources', icon: 'menu_book' },
  { to: '/community', label: 'Student Community', icon: 'groups' },
  { to: '/profile', label: 'My Profile', icon: 'person' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

const PAGE_TITLES = {
  '/dashboard': { title: 'Student Dashboard', subtitle: 'Your campus overview & quick actions' },
  '/chatbot': { title: 'Helping Hand AI', subtitle: '24/7 academic, hostel & campus assistant' },
  '/find-help': { title: 'Find Help & Volunteers', subtitle: 'Request peer support or offer assistance' },
  '/resources': { title: 'Study Resources', subtitle: 'Guides, notes, tenant survival & skill swaps' },
  '/community': { title: 'Student Community', subtitle: 'Resident noticeboard & peer discussions' },
  '/profile': { title: 'My Profile', subtitle: 'Your campus identity, skills & activity' },
  '/settings': { title: 'Settings', subtitle: 'Appearance, account & security' },
};

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const currentMeta =
    PAGE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/profile/')
      ? { title: 'Student Profile', subtitle: 'Campus identity, skills & activity' }
      : { title: 'The Helping Hand', subtitle: 'Student Life Operating System' });

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const SidebarContent = ({ onNavigate }) => (
    <div className="flex flex-col h-full justify-between py-5 px-4">
      <div>
        {/* Brand */}
        <div
          onClick={() => {
            navigate('/dashboard');
            onNavigate?.();
          }}
          className="flex items-center gap-3 px-2 mb-7 cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#0F766E] to-[#14b8a6] p-[1.5px] shadow-md group-hover:scale-105 transition-transform">
            <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center">
              <span className="material-symbols-outlined text-[#0F766E] dark:text-[#7ed4d8] text-[22px]">
                school
              </span>
            </div>
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display font-extrabold text-base text-[#0F766E] dark:text-[#7ed4d8] tracking-tight">
              The Helping Hand
            </span>
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#FF7A59] mt-0.5">
              Student Platform
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Dashboard Navigation" className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => onNavigate?.()}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-full font-display text-[14px] font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-[#0F766E] text-white shadow-md shadow-[#0F766E]/20'
                    : 'text-[#3e4947] dark:text-slate-300 hover:bg-[#0F766E]/10 dark:hover:bg-slate-800 hover:text-[#0F766E] dark:hover:text-[#7ed4d8]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`material-symbols-outlined text-[20px] ${
                      isActive ? 'text-[#FFC857]' : ''
                    }`}
                    style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Bottom User Card & Logout */}
      <div className="pt-4 border-t border-[#e2d6c6]/60 dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800/80 border border-[#e2d6c6]/60 dark:border-slate-700">
          <div className="w-9 h-9 rounded-full bg-[#FF7A59] text-white font-bold text-sm flex items-center justify-center shrink-0">
            {user?.avatar_initials || 'ST'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#121c2a] dark:text-slate-100 truncate">
              {user?.name || 'Student'}
            </p>
            <p className="text-xs text-[#3e4947] dark:text-slate-400 truncate">
              {user?.campus || 'Campus Member'}
            </p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          type="button"
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-[#a7391e] dark:text-rose-300 bg-[#ffdad2]/60 dark:bg-rose-950/50 hover:bg-[#ffdad2] dark:hover:bg-rose-900/60 transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">logout</span>
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FFF9F2] dark:bg-slate-950 text-[#121c2a] dark:text-slate-100 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white/95 dark:bg-slate-900/95 border-r border-[#e2d6c6]/70 dark:border-slate-800 z-30 backdrop-blur-md">
        <SidebarContent />
      </aside>

      {/* Mobile/Tablet Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-2xl z-10 flex flex-col overflow-y-auto">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
        {/* Sticky Top Navbar */}
        <header className="sticky top-0 z-20 h-16 bg-[#FFF9F2]/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-[#e2d6c6]/70 dark:border-slate-800 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#0F766E] dark:text-[#7ed4d8] hover:bg-white dark:hover:bg-slate-800 border border-[#e2d6c6]/70 dark:border-slate-700"
            >
              <span className="material-symbols-outlined text-[22px]">menu</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-base sm:text-xl text-[#121c2a] dark:text-slate-100 truncate">
                {currentMeta.title}
              </h1>
              <p className="hidden sm:block text-xs text-[#3e4947] dark:text-slate-400 truncate">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/find-help')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FF7A59] hover:bg-[#e86644] text-white text-xs font-bold shadow-sm hover:shadow-coral transition-all"
            >
              <span className="material-symbols-outlined text-[16px]">add_circle</span>
              <span>Ask For Help</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="p-2 rounded-full bg-white dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-[#0F766E] dark:text-[#FFC857] hover:shadow-sm transition-all"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              <span className="material-symbols-outlined text-[20px]">
                {theme === 'dark' ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="w-9 h-9 rounded-full bg-[#0F766E] text-white font-bold text-xs flex items-center justify-center shadow-sm hover:opacity-90 transition-opacity"
              title="My Profile"
            >
              {user?.avatar_initials || 'ST'}
            </button>
          </div>
        </header>

        {/* Dedicated Page Content (Only active route renders here) */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-3 py-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
