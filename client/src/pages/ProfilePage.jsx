import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, apiUpload } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'ST';

export default function ProfilePage() {
  const { setUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const loadProfile = async () => {
    const data = await apiFetch('/api/profile/me');
    setProfile(data);
  };

  useEffect(() => {
    loadProfile().catch(console.error);
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const data = await apiFetch('/api/profile/me', {
        method: 'PUT',
        body: JSON.stringify(profile.user),
      });
      setProfile((prev) => ({ ...prev, user: { ...prev.user, ...data.user } }));
      setUser((prev) => ({ ...prev, ...data.user }));
      setSavedMsg('Profile updated!');
      setTimeout(() => setSavedMsg(''), 3000);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append('photo', file);
      const data = await apiUpload('/api/profile/me/photo', body);
      setProfile((prev) => ({ ...prev, user: { ...prev.user, ...data.user } }));
      setUser((prev) => ({ ...prev, ...data.user }));
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (!profile?.user) {
    return <p className="text-sm text-[#3e4947] dark:text-slate-400">Loading profile...</p>;
  }

  const user = profile.user;
  const stats = profile.stats || {};

  const fields = [
    { key: 'name', label: 'Full Name', required: true },
    { key: 'phone', label: 'Phone (optional)', type: 'tel' },
    { key: 'department', label: 'Department' },
    { key: 'course', label: 'Course' },
    { key: 'semester', label: 'Semester' },
    { key: 'college', label: 'College' },
    { key: 'campus', label: 'Campus / Hostel' },
    { key: 'year', label: 'Year' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form
        onSubmit={handleSave}
        className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm space-y-5"
      >
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto sm:gap-4">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt={user.name} className="w-16 h-16 rounded-full object-cover shadow-md" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#0F766E] text-white font-display font-extrabold text-xl flex items-center justify-center shadow-md">
                {user.avatar_initials || initials(user.name)}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display font-bold text-lg sm:text-xl truncate">{user.name}</h2>
              <p className="text-xs text-[#3e4947] dark:text-slate-400 truncate">{user.email}</p>
              <Link
                to={`/profile/${user.id}`}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline mt-0.5"
              >
                View public profile
                <span className="material-symbols-outlined text-[13px]">open_in_new</span>
              </Link>
              <span className="inline-block mt-1 px-3 py-0.5 rounded-full bg-[#FFC857]/25 text-[#6a4c00] dark:text-[#FFC857] text-xs font-bold">
                {user.volunteer_hours || 0} Volunteer Hours
              </span>
            </div>
          </div>

          <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
            {savedMsg && (
              <span className="px-3 py-1.5 rounded-full bg-[#9cf2e8] text-[#00201d] text-xs font-bold">{savedMsg}</span>
            )}
            <div>
              <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="px-4 py-2 rounded-full bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-xs font-bold disabled:opacity-60"
              >
                {uploading ? 'Uploading...' : 'Change Photo'}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {fields.map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-bold mb-1.5">{field.label}</label>
              <input
                type={field.type || 'text'}
                required={field.required}
                value={user[field.key] || ''}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, user: { ...prev.user, [field.key]: e.target.value } }))
                }
                className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-bold mb-1.5">Short Bio</label>
          <textarea
            rows={3}
            value={user.bio || ''}
            onChange={(e) => setProfile((prev) => ({ ...prev, user: { ...prev.user, bio: e.target.value } }))}
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold mb-1.5">Skills I Can Teach / Offer</label>
            <input
              type="text"
              value={user.skills_offered || ''}
              onChange={(e) =>
                setProfile((prev) => ({ ...prev, user: { ...prev.user, skills_offered: e.target.value } }))
              }
              className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5">Skills I Want to Learn</label>
            <input
              type="text"
              value={user.skills_needed || ''}
              onChange={(e) =>
                setProfile((prev) => ({ ...prev, user: { ...prev.user, skills_needed: e.target.value } }))
              }
              className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-7 py-3 rounded-full bg-[#0F766E] hover:bg-[#005c55] text-white font-bold text-sm shadow-md disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
          <h3 className="font-display font-bold text-base mb-3">Activity</h3>
          <div className="grid grid-cols-2 gap-3 text-center">
            {[
              { label: 'Requests', value: stats.requests || 0 },
              { label: 'Responses', value: stats.responsesReceived || 0 },
              { label: 'Resources', value: stats.resources || 0 },
              { label: 'Posts', value: stats.posts || 0 },
            ].map((item) => (
              <div key={item.label} className="p-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800">
                <p className="font-display text-xl font-extrabold text-[#0F766E] dark:text-[#7ed4d8]">{item.value}</p>
                <p className="text-[11px] font-semibold text-[#3e4947] dark:text-slate-400">{item.label}</p>
              </div>
            ))}
          </div>
          {profile.volunteer && (
            <div className="mt-3 p-3 rounded-2xl bg-[#0F766E]/10 text-xs">
              <p className="font-bold text-[#0F766E] dark:text-[#7ed4d8]">Volunteer</p>
              <p className="text-[#3e4947] dark:text-slate-300 mt-1">
                {profile.volunteer.expertise || profile.volunteer.skills}
              </p>
              <p className="text-[#3e4947] dark:text-slate-400 mt-0.5">{profile.volunteer.availability}</p>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
          <h3 className="font-display font-bold text-base mb-3">My Help Requests ({profile.myRequests.length})</h3>
          {profile.myRequests.length === 0 ? (
            <p className="text-xs text-[#3e4947] dark:text-slate-400">You haven't posted any help requests yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {profile.myRequests.map((r) => (
                <div key={r.id} className="p-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-xs">
                  <p className="font-bold">{r.title}</p>
                  <p className="text-[#3e4947] dark:text-slate-400 mt-0.5">
                    {r.category} · {r.status} · {r.offers_count} response{r.offers_count === 1 ? '' : 's'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
          <h3 className="font-display font-bold text-base mb-3">Students Who Responded to Me</h3>
          {profile.receivedResponses.length === 0 ? (
            <p className="text-xs text-[#3e4947] dark:text-slate-400">No responses to your requests yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto">
              {profile.receivedResponses.map((r) => (
                <div key={r.id} className="p-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-xs">
                  <Link
                    to={r.user_id || r.helper?.id ? `/profile/${r.user_id || r.helper?.id}` : '/find-help'}
                    className="font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline"
                  >
                    {r.helper_name}
                  </Link>
                  <p className="text-[#3e4947] dark:text-slate-300 mt-0.5">{r.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
          <h3 className="font-display font-bold text-base mb-3">Requests I Responded To</h3>
          {profile.respondedRequests.length === 0 ? (
            <p className="text-xs text-[#3e4947] dark:text-slate-400">You haven't offered help yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto">
              {profile.respondedRequests.map((r) => (
                <div key={r.id} className="p-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-xs">
                  <p className="font-bold">{r.title}</p>
                  <p className="text-[#3e4947] dark:text-slate-400 mt-0.5">
                    by {r.author_name} · {r.status}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
          <h3 className="font-display font-bold text-base mb-3">My Study Resources ({profile.resources.length})</h3>
          {profile.resources.length === 0 ? (
            <p className="text-xs text-[#3e4947] dark:text-slate-400">No uploads yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto">
              {profile.resources.map((r) => (
                <div key={r.id} className="p-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-xs">
                  <p className="font-bold">{r.title}</p>
                  <p className="text-[#3e4947] dark:text-slate-400 mt-0.5">
                    {r.subject} · {r.file_type ? r.file_type.toUpperCase() : r.format}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
          <h3 className="font-display font-bold text-base mb-3">My Community Posts ({profile.posts.length})</h3>
          {profile.posts.length === 0 ? (
            <p className="text-xs text-[#3e4947] dark:text-slate-400">No posts yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto">
              {profile.posts.map((p) => (
                <div key={p.id} className="p-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-xs">
                  <p className="font-bold">{p.title || p.content.slice(0, 60)}</p>
                  <p className="text-[#3e4947] dark:text-slate-400 mt-0.5">
                    {p.tag} · {p.likes_count} likes
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
          <h3 className="font-display font-bold text-base mb-3">Bookmarked Resources ({profile.bookmarkedResources.length})</h3>
          {profile.bookmarkedResources.length === 0 ? (
            <p className="text-xs text-[#3e4947] dark:text-slate-400">Bookmark guides in Study Resources to see them here.</p>
          ) : (
            <div className="space-y-2.5">
              {profile.bookmarkedResources.map((b) => (
                <div key={b.id} className="p-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-xs">
                  <p className="font-bold">{b.title}</p>
                  <p className="text-[#3e4947] dark:text-slate-400 mt-0.5">
                    {b.type} · {b.subject}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
