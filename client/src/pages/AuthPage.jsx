import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const { user, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setGoogleLoading(false);
  }, [initialMode]);

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleGoogle = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err.message || 'Google sign-in failed');
      setGoogleLoading(false);
    }
  };

  const isSignup = mode === 'signup';

  return (
    <div className="bg-[#f8f9ff] dark:bg-slate-950 font-body text-[#121c2a] dark:text-slate-100 min-h-screen flex flex-col justify-between relative overflow-hidden">
      {/* Ambient background blobs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-[#ffdad2] dark:bg-[#0F766E]/20 opacity-40 blur-[130px] rounded-full" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[400px] bg-[#ffdea4] dark:bg-[#FF7A59]/10 opacity-30 blur-[140px] rounded-full" />
        <div className="absolute top-1/3 left-10 w-[450px] h-[450px] bg-[#9cf2e8] dark:bg-[#0F766E]/15 opacity-35 blur-[120px] rounded-full" />
      </div>

      {/* Top Header */}
      <header className="w-full pt-6 px-5 md:px-8 lg:px-12">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[#3e4947] dark:text-slate-300 hover:text-[#121c2a] dark:hover:text-white font-semibold text-sm rounded-full px-4 py-2 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            <span className="hidden sm:inline">Back to The Helping Hand</span>
            <span className="sm:hidden">Back</span>
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#FF7A59]" />
            <span className="font-display text-base font-bold tracking-tight">The Helping Hand</span>
          </div>
        </div>
      </header>

      {/* Main Card */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 shadow-xl rounded-3xl p-6 sm:p-10 flex flex-col relative border border-[#e2d6c6]/60 dark:border-slate-800">
          {/* Brand Pill */}
          <div className="flex justify-center mb-4">
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#eff4ff] dark:bg-slate-800 text-[#0F766E] dark:text-[#7ed4d8] shadow-xs">
              <span
                className="material-symbols-outlined text-[20px] text-[#a7391e] dark:text-[#FF7A59]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                volunteer_activism
              </span>
              <span className="font-bold text-sm tracking-tight">The Helping Hand</span>
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#FF7A59] ml-0.5" />
            </div>
          </div>

          {/* Segmented Pill Toggle */}
          <div className="grid grid-cols-2 p-1 bg-[#eff4ff] dark:bg-slate-800 rounded-full mb-6 text-center">
            <Link
              to="/login"
              onClick={() => setMode('login')}
              className={`py-2 px-4 rounded-full text-sm transition-all duration-200 ${
                !isSignup
                  ? 'bg-white dark:bg-slate-900 text-[#0F766E] dark:text-[#7ed4d8] shadow-sm font-bold'
                  : 'text-[#3e4947] dark:text-slate-400 font-semibold hover:text-[#121c2a]'
              }`}
            >
              Log In
            </Link>
            <Link
              to="/signup"
              onClick={() => setMode('signup')}
              className={`py-2 px-4 rounded-full text-sm transition-all duration-200 ${
                isSignup
                  ? 'bg-white dark:bg-slate-900 text-[#0F766E] dark:text-[#7ed4d8] shadow-sm font-bold'
                  : 'text-[#3e4947] dark:text-slate-400 font-semibold hover:text-[#121c2a]'
              }`}
            >
              Sign Up
            </Link>
          </div>

          <div className="text-center mb-6">
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight mb-1">
              {isSignup ? 'Create your account' : 'Welcome back'}
            </h1>
            <p className="text-sm text-[#3e4947] dark:text-slate-400">
              {isSignup
                ? 'Join our student and neighbor support community with your Google account.'
                : 'Log in to access your student dashboard with your Google account.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-2xl bg-[#ffdad6] dark:bg-rose-950/60 text-[#93000a] dark:text-rose-200 text-sm font-medium flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogle}
            disabled={googleLoading}
            className="w-full py-3.5 px-6 rounded-full bg-white dark:bg-slate-950 border border-[#e2d6c6] dark:border-slate-700 text-[#121c2a] dark:text-white font-display font-semibold text-sm shadow-sm hover:shadow-md disabled:opacity-60 transition-all flex items-center justify-center gap-3"
          >
            <svg viewBox="0 0 48 48" aria-hidden="true" className="w-5 h-5">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.94 23.94 0 0 0 0 24c0 3.86.92 7.5 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.46-9.9l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>
              {googleLoading
                ? 'Opening Google...'
                : isSignup
                  ? 'Sign up with Google'
                  : 'Continue with Google'}
            </span>
          </button>

          <div className="mt-5 text-center text-xs text-[#3e4947] dark:text-slate-400 leading-relaxed">
            {isSignup ? (
              <>
                Already have an account?{' '}
                <Link to="/login" className="font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline">
                  Log in
                </Link>
              </>
            ) : (
              <>
                New here?{' '}
                <Link to="/signup" className="font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline">
                  Create an account
                </Link>
              </>
            )}
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-[#3e4947] dark:text-slate-500">
        100% Free Campus Mutual Aid · Secure Student Session
      </footer>
    </div>
  );
}
