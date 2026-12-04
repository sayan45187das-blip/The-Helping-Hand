import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { logout, setUser } = useAuth();
  const navigate = useNavigate();

  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savedMsg, setSavedMsg] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    apiFetch('/api/settings')
      .then((data) => {
        setAccount(data.account || {});
        if (data.settings?.theme && data.settings.theme !== theme) setTheme(data.settings.theme);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const flash = (msg) => {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const updateTheme = async (next) => {
    setTheme(next);
    try {
      await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify({ theme: next }) });
      flash('Appearance saved');
    } catch (err) {
      console.error(err);
    }
  };

  const saveAccount = async (e) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      const data = await apiFetch('/api/settings/account', {
        method: 'PUT',
        body: JSON.stringify(account),
      });
      setAccount(data.account);
      setUser((prev) => ({ ...prev, ...data.account }));
      flash('Account information saved');
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingAccount(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPasswordMsg({ type: '', text: '' });
    if (passwords.newPassword !== passwords.confirm) {
      return setPasswordMsg({ type: 'error', text: 'The new passwords do not match.' });
    }
    setSavingPassword(true);
    try {
      await apiFetch('/api/settings/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      });
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      setPasswordMsg({ type: 'success', text: 'Password updated.' });
    } catch (err) {
      setPasswordMsg({ type: 'error', text: err.message });
    } finally {
      setSavingPassword(false);
    }
  };

  const deleteAccount = async () => {
    if (!deletePassword) return;
    if (!window.confirm('This permanently deletes your account and all your data. Continue?')) return;
    try {
      await apiFetch('/api/settings/account', {
        method: 'DELETE',
        body: JSON.stringify({ password: deletePassword }),
      });
      await logout();
      navigate('/');
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) {
    return <p className="text-sm text-[#3e4947] dark:text-slate-400">Loading settings...</p>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      {savedMsg && (
        <div className="px-4 py-2.5 rounded-2xl bg-[#0F766E] text-white text-xs font-bold inline-flex items-center gap-2">
          <span className="material-symbols-outlined text-[16px]">check</span>
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Appearance */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm space-y-4">
        <h2 className="font-display font-bold text-lg">Appearance</h2>
        <p className="text-xs text-[#3e4947] dark:text-slate-400">
          Choose between Warm Light Mode and Slate Dark Mode across all dashboard pages.
        </p>
        <div className="grid grid-cols-2 gap-3 max-w-sm">
          {[
            { key: 'light', label: 'Light Mode', icon: 'light_mode' },
            { key: 'dark', label: 'Dark Mode', icon: 'dark_mode' },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => updateTheme(opt.key)}
              className={`p-4 rounded-2xl border text-left transition-all ${
                theme === opt.key
                  ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E]'
                  : 'border-[#e2d6c6]/70 dark:border-slate-700'
              }`}
            >
              <span className="material-symbols-outlined block mb-1">{opt.icon}</span>
              <span className="font-bold text-sm">{opt.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Account information */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm space-y-4">
        <div>
          <h2 className="font-display font-bold text-lg">Edit Account Information</h2>
          <p className="text-xs text-[#3e4947] dark:text-slate-400">
            These details appear on your profile and on requests you post.
          </p>
        </div>
        <form onSubmit={saveAccount} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { key: 'name', label: 'Full Name', type: 'text', required: true },
            { key: 'email', label: 'Email', type: 'email' },
            { key: 'phone', label: 'Phone (optional)', type: 'tel' },
            { key: 'department', label: 'Department', type: 'text' },
            { key: 'course', label: 'Course', type: 'text' },
            { key: 'semester', label: 'Semester', type: 'text' },
            { key: 'college', label: 'College', type: 'text' },
          ].map((field) => (
            <div key={field.key} className={field.key === 'college' || field.key === 'name' ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-bold mb-1.5">{field.label}</label>
              <input
                type={field.type}
                required={field.required}
                value={account?.[field.key] || ''}
                onChange={(e) => setAccount({ ...account, [field.key]: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
            </div>
          ))}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={savingAccount}
              className="px-6 py-2.5 rounded-full bg-[#0F766E] hover:bg-[#005c55] disabled:opacity-60 text-white font-bold text-sm"
            >
              {savingAccount ? 'Saving...' : 'Save Account Information'}
            </button>
          </div>
        </form>
      </section>

      {/* Password */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm space-y-4">
        <div>
          <h2 className="font-display font-bold text-lg">Change Password</h2>
          <p className="text-xs text-[#3e4947] dark:text-slate-400">
            Your current password is verified before a new one is stored (bcrypt hashed).
          </p>
        </div>
        {passwordMsg.text && (
          <p
            className={`text-xs font-semibold px-3 py-2 rounded-xl ${
              passwordMsg.type === 'error'
                ? 'bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-200'
                : 'bg-[#9cf2e8]/60 text-[#00201d] dark:bg-teal-950 dark:text-teal-200'
            }`}
          >
            {passwordMsg.text}
          </p>
        )}
        <form onSubmit={changePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { key: 'currentPassword', label: 'Current Password' },
            { key: 'newPassword', label: 'New Password' },
            { key: 'confirm', label: 'Confirm New Password' },
          ].map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-bold mb-1.5">{field.label}</label>
              <input
                type="password"
                required
                minLength={field.key === 'currentPassword' ? undefined : 8}
                value={passwords[field.key]}
                onChange={(e) => setPasswords({ ...passwords, [field.key]: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
            </div>
          ))}
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={savingPassword}
              className="px-6 py-2.5 rounded-full bg-[#FF7A59] hover:bg-[#e86644] disabled:opacity-60 text-white font-bold text-sm"
            >
              {savingPassword ? 'Updating...' : 'Change Password'}
            </button>
          </div>
        </form>
      </section>

      {/* Account management */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display font-bold text-base">Session</h2>
            <p className="text-xs text-[#3e4947] dark:text-slate-400">
              Sign out of your student account on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="px-5 py-2.5 rounded-full bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-200 font-bold text-xs"
          >
            Log Out
          </button>
        </div>

        <div className="pt-4 border-t border-[#e2d6c6]/60 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setDeleteOpen((v) => !v)}
            className="text-xs font-bold text-[#a7391e] dark:text-rose-300"
          >
            {deleteOpen ? 'Cancel account deletion' : 'Delete my account'}
          </button>
          {deleteOpen && (
            <div className="mt-3 space-y-2 max-w-sm">
              <p className="text-xs text-[#3e4947] dark:text-slate-400">
                This removes your profile, requests, resources, posts and conversations permanently.
              </p>
              <input
                type="password"
                placeholder="Confirm with your password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <button
                type="button"
                onClick={deleteAccount}
                className="px-5 py-2 rounded-full bg-[#a7391e] text-white text-xs font-bold"
              >
                Permanently delete
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
