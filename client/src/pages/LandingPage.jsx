import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="bg-[#FFF9F2] dark:bg-slate-950 font-body text-[#1F2937] dark:text-slate-100 antialiased selection:bg-[#FFC857]/40 selection:text-[#0F766E] overflow-x-hidden min-h-screen flex flex-col justify-between">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 w-full z-50 bg-[#FFF9F2]/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-[#0F766E]/10 dark:border-slate-800 transition-all">
        <div className="h-20 max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-xl py-1"
          >
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#0F766E] to-[#14b8a6] p-[1.5px] shadow-[0_4px_14px_rgba(15,118,110,0.22)] transition-transform duration-300 group-hover:scale-105">
              <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center">
                <span className="material-symbols-outlined text-[#0F766E] dark:text-[#7ed4d8] text-[22px]">
                  school
                </span>
              </div>
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-display font-extrabold text-lg sm:text-xl text-[#0F766E] dark:text-[#7ed4d8] tracking-tight">
                The Helping Hand
              </span>
              <span className="hidden text-[10px] uppercase font-bold tracking-wider text-[#FF7A59] font-display mt-0.5 min-[400px]:block">
                Student Support Platform
              </span>
            </div>
          </Link>

          <nav aria-label="Main Navigation" className="hidden lg:flex items-center gap-6 text-sm font-semibold text-[#1F2937]/80 dark:text-slate-300">
            <a href="#features" className="hover:text-[#0F766E] dark:hover:text-[#7ed4d8] transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-[#0F766E] dark:hover:text-[#7ed4d8] transition-colors">How It Works</a>
            <a href="#community-care" className="hover:text-[#0F766E] dark:hover:text-[#7ed4d8] transition-colors">Campus Care</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {user ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="font-display text-[14px] font-semibold px-5 py-2.5 rounded-full bg-[#0F766E] hover:bg-[#005c55] text-white shadow-md transition-all flex items-center gap-1.5"
              >
                <span>Open Dashboard</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-block font-display text-[14px] font-semibold text-[#1F2937] dark:text-slate-200 hover:text-[#0F766E] hover:bg-white/80 dark:hover:bg-slate-800 px-4 py-2 rounded-full transition-all duration-200"
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  className="font-display text-[13px] sm:text-[14px] font-semibold px-4 sm:px-5 py-2.5 rounded-full bg-[#FF7A59] hover:bg-[#e86644] text-white shadow-[0_4px_18px_rgba(255,122,89,0.35)] hover:shadow-[0_6px_22px_rgba(255,122,89,0.45)] transition-all duration-200 hover:-translate-y-0.5 flex items-center gap-1.5"
                >
                  <span>Sign Up</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </Link>
              </>
            )}

            <button
              type="button"
              aria-label="Toggle mobile menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl text-[#0F766E] dark:text-[#7ed4d8] hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="material-symbols-outlined text-[24px]">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden px-5 py-4 bg-white/95 dark:bg-slate-900/95 border-b border-[#047857]/15 backdrop-blur-lg flex flex-col gap-2 shadow-lg">
            <a onClick={() => setMobileMenuOpen(false)} className="font-display text-[15px] font-medium py-2 px-3 rounded-lg hover:bg-[#FFF9F2] dark:hover:bg-slate-800" href="#features">Features</a>
            <a onClick={() => setMobileMenuOpen(false)} className="font-display text-[15px] font-medium py-2 px-3 rounded-lg hover:bg-[#FFF9F2] dark:hover:bg-slate-800" href="#how-it-works">How It Works</a>
            <a onClick={() => setMobileMenuOpen(false)} className="font-display text-[15px] font-medium py-2 px-3 rounded-lg hover:bg-[#FFF9F2] dark:hover:bg-slate-800" href="#community-care">Campus Care</a>
            {!user && (
              <div className="mt-1 grid grid-cols-2 gap-2 border-t border-[#0F766E]/10 pt-3 dark:border-slate-800">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 rounded-full text-center text-sm font-semibold border border-[#0F766E]/25 text-[#0F766E] dark:text-[#7ed4d8]"
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 rounded-full text-center text-sm font-semibold bg-[#FF7A59] text-white"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Hero Section */}
      <main className="relative w-full flex-1 flex flex-col items-center justify-center pt-28 pb-16 overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div className="absolute -top-36 left-1/2 -translate-x-1/2 w-[850px] h-[550px] rounded-full bg-gradient-to-b from-[#FFC857]/20 via-[#FF7A59]/10 to-transparent blur-[120px]" />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[900px] h-[450px] rounded-full bg-[#0F766E]/10 blur-[130px]" />
          <div className="absolute top-1/4 -left-28 w-[380px] h-[380px] rounded-full bg-[#FFC857]/15 blur-[100px]" />
          <div className="absolute top-1/3 -right-28 w-[420px] h-[420px] rounded-full bg-[#0F766E]/15 blur-[110px]" />

          <div className="hero-mask absolute inset-0 w-full h-full pointer-events-none">
            <div className="absolute top-12 left-[8%] text-[#0F766E] opacity-40 anim-float-1">
              <span className="material-symbols-outlined text-[36px]">menu_book</span>
            </div>
            <div className="absolute top-16 right-[9%] text-[#0F766E] opacity-40 anim-float-2">
              <span className="material-symbols-outlined text-[36px]">school</span>
            </div>
            <div className="absolute top-[30%] left-[13%] text-[#FF7A59] opacity-40 anim-float-3">
              <span className="material-symbols-outlined text-[30px]">volunteer_activism</span>
            </div>
            <div className="absolute top-[25%] right-[16%] text-[#0F766E] opacity-40 anim-float-4">
              <span className="material-symbols-outlined text-[32px]">lightbulb</span>
            </div>
            <div className="absolute bottom-[25%] left-[10%] text-[#0F766E] opacity-40 anim-float-5">
              <span className="material-symbols-outlined text-[32px]">smart_toy</span>
            </div>
            <div className="absolute bottom-[28%] right-[11%] text-[#FF7A59] opacity-40 anim-float-6">
              <span className="material-symbols-outlined text-[32px]">groups</span>
            </div>
          </div>
        </div>

        <section className="relative z-10 w-full max-w-[1100px] mx-auto px-5 sm:px-8 py-8 flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center mb-5 group cursor-default">
            <div className="absolute -inset-3 bg-gradient-to-r from-[#FFC857]/50 to-[#FF7A59]/40 rounded-full blur-xl group-hover:blur-2xl transition-all duration-500 opacity-80" />
            <div className="relative w-20 h-20 rounded-2xl bg-white/95 dark:bg-slate-900 border border-[#0F766E]/20 shadow-[0_12px_32px_rgba(15,118,110,0.18)] flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
              <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF7A59] opacity-75" />
                <span className="relative inline-flex rounded-full h-4 w-4 bg-[#FF7A59] text-white items-center justify-center text-[10px] font-bold">✦</span>
              </span>
              <span className="material-symbols-outlined text-[#0F766E] dark:text-[#7ed4d8] text-[42px]">
                school
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 border border-[#0F766E]/20 shadow-sm mb-5 backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF7A59] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF7A59]" />
            </span>
            <span className="font-display font-bold text-xs uppercase tracking-wider text-[#0F766E] dark:text-[#7ed4d8]">
              <span className="text-[#FFC857] mr-1">✦</span>100% Free Campus Network
            </span>
            <span className="text-[#cbd5e1] font-light">|</span>
            <span className="font-display font-medium text-xs text-[#1F2937]/70 dark:text-slate-300 hidden sm:inline">
              Student Life Operating System
            </span>
          </div>

          <h1 className="font-display text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#0F766E] dark:text-[#7ed4d8] max-w-4xl mx-auto leading-[1.08]">
            THE{' '}
            <span className="bg-gradient-to-r from-[#0F766E] via-[#14b8a6] to-[#0d9488] bg-clip-text text-transparent">
              HELPING
            </span>{' '}
            HAND
          </h1>

          <p className="font-display text-lg sm:text-2xl text-[#1F2937] dark:text-slate-100 mt-4 font-semibold tracking-tight max-w-2xl">
            Your Companion in Every Step of Student Life.
          </p>

          <p className="font-body text-base sm:text-lg text-[#1F2937]/80 dark:text-slate-300 mt-3 max-w-2xl leading-relaxed">
            From academics and study resources to AI assistance, peer volunteers, and everyday student needs — everything you need, organized into dedicated spaces.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-8 w-full max-w-md">
            <Link
              to={user ? '/dashboard' : '/signup'}
              className="w-full sm:w-auto min-w-[180px] px-8 py-3.5 rounded-full bg-[#FF7A59] hover:bg-[#e86644] text-white font-display font-semibold text-[15px] shadow-coral transition-all duration-300 hover:-translate-y-0.5 flex items-center justify-center gap-2 group"
            >
              <span>{user ? 'Go to Dashboard' : 'Get Started'}</span>
              <span className="material-symbols-outlined text-[19px] group-hover:translate-x-1 transition-transform">
                arrow_forward
              </span>
            </Link>
            <Link
              to={user ? '/resources' : '/login'}
              className="w-full sm:w-auto min-w-[180px] px-8 py-3.5 rounded-full bg-white/95 dark:bg-slate-900 hover:bg-white text-[#0F766E] dark:text-[#7ed4d8] font-display font-semibold text-[15px] border border-[#0F766E]/25 shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 flex items-center justify-center gap-2"
            >
              <span>Explore Resources</span>
              <span className="material-symbols-outlined text-[19px] text-[#FF7A59]">explore</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 mt-9 text-[#1F2937] dark:text-slate-200 font-display font-medium text-xs sm:text-sm">
            <span className="inline-flex items-center gap-1.5 bg-white/80 dark:bg-slate-900/80 px-3.5 py-1.5 rounded-full border border-[#0F766E]/15 shadow-xs">
              <span className="material-symbols-outlined text-[#0F766E] text-[18px]">verified</span>
              100% Free for Students
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white/80 dark:bg-slate-900/80 px-3.5 py-1.5 rounded-full border border-[#0F766E]/15 shadow-xs">
              <span className="material-symbols-outlined text-[#FF7A59] text-[18px]">domain_verification</span>
              Verified Campus Support
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white/80 dark:bg-slate-900/80 px-3.5 py-1.5 rounded-full border border-[#0F766E]/15 shadow-xs">
              <span className="material-symbols-outlined text-[#0F766E] text-[18px]">groups</span>
              Peer-to-Peer Solidarity
            </span>
          </div>
        </section>

        {/* Scrolling Landing Sections */}
        <section id="features" className="relative z-10 w-full max-w-[1100px] mx-auto px-5 sm:px-8 pt-16 pb-8">
          <div className="text-center mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#121c2a] dark:text-white">
              Dedicated Tools for Every Student Need
            </h2>
            <p className="text-sm sm:text-base text-[#3e4947] dark:text-slate-400 mt-2">
              Sign in to unlock your multi-page student workspace with persistent sidebar navigation.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: 'smart_toy', title: 'AI Chatbot', desc: 'Instant answers on study guides, hostel checklists, and campus support.' },
              { icon: 'volunteer_activism', title: 'Find Help', desc: 'Post urgent requests or connect with verified peer volunteers nearby.' },
              { icon: 'menu_book', title: 'Study Resources', desc: 'Formula sheets, tenant survival guides, and 1-on-1 skill swaps.' },
              { icon: 'groups', title: 'Student Community', desc: 'Resident noticeboard, study circles, and campus-wide tips.' },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm hover:shadow-warm-lg transition-all"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#0F766E]/10 dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-[#7ed4d8] flex items-center justify-center mb-4">
                  <span className="material-symbols-outlined text-[24px]">{item.icon}</span>
                </div>
                <h3 className="font-display font-bold text-lg text-[#121c2a] dark:text-white mb-1.5">{item.title}</h3>
                <p className="text-sm text-[#3e4947] dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="relative z-10 w-full max-w-[1100px] mx-auto px-5 sm:px-8 py-10">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-[#FFC857]/25 text-[#6a4c00] dark:text-[#FFC857] text-xs font-bold mb-2">
                Help each other. No money needed.
              </span>
              <h2 className="font-display text-2xl font-bold text-[#121c2a] dark:text-white">
                Ready to join your campus network?
              </h2>
              <p className="text-sm text-[#3e4947] dark:text-slate-400 mt-1">
                Create an account or log in with Google to explore every page.
              </p>
            </div>
            <Link
              to="/login"
              className="px-7 py-3.5 rounded-full bg-[#0F766E] hover:bg-[#005c55] text-white font-display font-semibold text-sm shadow-md transition-all shrink-0"
            >
              Sign In to Student Dashboard
            </Link>
          </div>
        </section>
      </main>

      <footer id="community-care" className="w-full py-5 text-center text-xs text-[#1F2937]/60 dark:text-slate-400 font-display border-t border-[#0F766E]/10 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 backdrop-blur-sm relative z-10">
        © {new Date().getFullYear()} The Helping Hand · Student Mutual Aid & Support Platform
      </footer>
    </div>
  );
}
