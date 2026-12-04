import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../lib/api';

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'ST';

const splitSkills = (value = '') =>
  String(value)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const monthYear = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '';

const STATUS_STYLES = {
  Pending: 'bg-[#ffdea4]/60 text-[#6a4c00] dark:bg-amber-950 dark:text-amber-300',
  Accepted: 'bg-[#9cf2e8]/60 text-[#0F766E] dark:bg-teal-950 dark:text-teal-300',
  Completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Cancelled: 'bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-300',
};

function Badge({ children, tone = 'teal' }) {
  const tones = {
    teal: 'bg-white/15 text-white',
    gold: 'bg-[#FFC857] text-[#6a4c00]',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold ${tones[tone]}`}>
      {children}
    </span>
  );
}

function Empty({ children }) {
  return <p className="text-xs text-[#3e4947] dark:text-slate-400">{children}</p>;
}

export default function StudentProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    apiFetch(`/api/profile/${id}`)
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load this profile.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const sendContact = async (e) => {
    e.preventDefault();
    if (!profile?.volunteer) return;
    setSending(true);
    try {
      await apiFetch(`/api/volunteers/${profile.volunteer.id}/contact`, {
        method: 'POST',
        body: JSON.stringify({ message: contactMessage }),
      });
      setContactOpen(false);
      setContactMessage('');
      showToast('Your message was sent to this student.');
    } catch (err) {
      alert(err.message);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-44 rounded-3xl bg-white dark:bg-slate-900 border border-[#e2d6c6]/60 dark:border-slate-800" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-3xl bg-white dark:bg-slate-900 border border-[#e2d6c6]/60 dark:border-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !profile?.user) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 sm:p-12 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#ffdad2] text-[#a7391e] flex items-center justify-center mb-4">
          <span className="material-symbols-outlined text-[28px]">person_off</span>
        </div>
        <h2 className="font-display font-bold text-xl text-[#121c2a] dark:text-white">Profile not available</h2>
        <p className="text-sm text-[#3e4947] dark:text-slate-400 mt-2">{error || 'This student could not be found.'}</p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mt-5 px-6 py-2.5 rounded-full bg-[#0F766E] text-white text-sm font-bold"
        >
          Go back
        </button>
      </div>
    );
  }

  const { user, volunteer, stats } = profile;
  const offered = splitSkills(user.skills_offered);
  const learning = splitSkills(user.skills_needed);
  const metaLine = [user.course || user.department, user.semester || user.year].filter(Boolean).join(' · ');

  return (
    <div className="space-y-6">
      {toast && (
        <div className="px-4 py-3 rounded-2xl bg-[#0F766E] text-white text-sm font-semibold shadow-lg flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{toast}</span>
        </div>
      )}

      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline"
      >
        <span className="material-symbols-outlined text-[18px]">arrow_back</span>
        Back
      </button>

      {/* Identity hero */}
      <section className="bg-gradient-to-br from-[#0F766E] to-[#167c80] rounded-3xl p-6 sm:p-8 text-white shadow-warm-lg">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6 text-center sm:text-left">
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.name}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover ring-4 ring-white/30 mx-auto sm:mx-0 shrink-0"
            />
          ) : (
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-[#FF7A59] text-white font-display font-extrabold text-3xl flex items-center justify-center ring-4 ring-white/30 mx-auto sm:mx-0 shrink-0">
              {user.avatar_initials || initials(user.name)}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2 mb-1.5">
              {volunteer && (
                <Badge tone="gold">
                  <span className="material-symbols-outlined text-[14px]">verified</span>
                  Volunteer
                </Badge>
              )}
              {profile.is_me && <Badge>This is you</Badge>}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight break-words">
              {user.name}
            </h1>
            <p className="text-white/85 text-sm mt-1">
              {[metaLine, user.college].filter(Boolean).join(' · ') || 'Student community member'}
            </p>
            <p className="text-white/70 text-xs mt-1 flex items-center justify-center sm:justify-start gap-1">
              <span className="material-symbols-outlined text-[15px]">location_on</span>
              {user.campus || 'Campus-wide'}
              {user.created_at ? ` · Joined ${monthYear(user.created_at)}` : ''}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 shrink-0 w-full sm:w-auto">
            {profile.is_me ? (
              <Link
                to="/profile"
                className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-white text-[#0F766E] font-bold text-sm text-center hover:bg-[#FFF9F2] transition-colors"
              >
                Edit My Profile
              </Link>
            ) : (
              <>
                {volunteer && (
                  <button
                    type="button"
                    onClick={() => setContactOpen(true)}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-[#FF7A59] hover:bg-[#e86644] text-white font-bold text-sm shadow-coral transition-colors"
                  >
                    Ask For Help
                  </button>
                )}
                <Link
                  to="/find-help"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold text-sm text-center transition-colors"
                >
                  Browse Feed
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Stat strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Help Requests', value: stats.requests, icon: 'volunteer_activism' },
          { label: 'Times Helped', value: stats.responsesGiven, icon: 'handshake' },
          { label: 'Resources', value: stats.resources, icon: 'menu_book' },
          { label: 'Posts', value: stats.posts, icon: 'forum' },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-[#0F766E] dark:text-[#7ed4d8] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">{item.icon}</span>
            </div>
            <div className="min-w-0">
              <p className="font-display text-2xl font-extrabold text-[#121c2a] dark:text-white leading-none">
                {item.value ?? 0}
              </p>
              <p className="text-[11px] font-semibold text-[#3e4947] dark:text-slate-400 mt-1 truncate">{item.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
            <h2 className="font-display font-bold text-base mb-3">About</h2>
            {user.bio ? (
              <p className="text-sm text-[#3e4947] dark:text-slate-300 leading-relaxed whitespace-pre-line">{user.bio}</p>
            ) : (
              <Empty>This student hasn't written a bio yet.</Empty>
            )}

            {volunteer && (volunteer.expertise || volunteer.skills) && (
              <div className="mt-4 p-3.5 rounded-2xl bg-[#0F766E]/10 dark:bg-[#0F766E]/20">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#7ed4d8]">
                  Volunteer expertise
                </p>
                <p className="text-sm text-[#121c2a] dark:text-slate-200 mt-1">
                  {volunteer.expertise || volunteer.skills}
                </p>
                <p className="text-xs text-[#3e4947] dark:text-slate-400 mt-1 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">schedule</span>
                  {volunteer.availability || 'Availability not set'}
                </p>
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
            <h2 className="font-display font-bold text-base mb-4">Skills</h2>
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#3e4947] dark:text-slate-400 mb-2">
                  Can help with
                </p>
                {offered.length ? (
                  <div className="flex flex-wrap gap-2">
                    {offered.map((skill) => (
                      <span
                        key={skill}
                        className="px-3 py-1 rounded-full bg-[#9cf2e8]/40 dark:bg-teal-950 text-[#0F766E] dark:text-teal-300 text-xs font-semibold"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <Empty>No skills listed yet.</Empty>
                )}
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#3e4947] dark:text-slate-400 mb-2">
                  Wants to learn
                </p>
                {learning.length ? (
                  <div className="flex flex-wrap gap-2">
                    {learning.map((skill) => (
                      <span
                        key={skill}
                        className="px-3 py-1 rounded-full bg-[#FFC857]/25 text-[#6a4c00] dark:bg-amber-950 dark:text-amber-300 text-xs font-semibold"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <Empty>Nothing listed yet.</Empty>
                )}
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display font-bold text-base">Help Requests</h2>
              <Link to="/find-help" className="text-xs font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline">
                Open feed
              </Link>
            </div>
            {profile.recentRequests.length === 0 ? (
              <Empty>No help requests posted yet.</Empty>
            ) : (
              <div className="space-y-2.5">
                {profile.recentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800/70 border border-[#e2d6c6]/50 dark:border-slate-700/70"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#121c2a] dark:text-slate-100">{req.title}</p>
                        <p className="text-xs text-[#3e4947] dark:text-slate-400 mt-0.5">
                          {req.category} · {req.location || 'Campus-wide'} · {req.offers_count || 0}{' '}
                          {(req.offers_count || 0) === 1 ? 'response' : 'responses'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                          STATUS_STYLES[req.status] || STATUS_STYLES.Pending
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display font-bold text-base">Community Posts</h2>
              <Link to="/community" className="text-xs font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline">
                Visit community
              </Link>
            </div>
            {profile.recentPosts.length === 0 ? (
              <Empty>No community posts yet.</Empty>
            ) : (
              <div className="space-y-2.5">
                {profile.recentPosts.map((post) => (
                  <div
                    key={post.id}
                    className="p-3.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800/70 border border-[#e2d6c6]/50 dark:border-slate-700/70"
                  >
                    {post.title && (
                      <p className="text-sm font-bold text-[#121c2a] dark:text-slate-100">{post.title}</p>
                    )}
                    <p className="text-xs text-[#3e4947] dark:text-slate-300 mt-0.5 line-clamp-2">{post.content}</p>
                    <p className="text-[11px] text-[#3e4947] dark:text-slate-400 mt-1.5">
                      {post.tag} · {post.likes_count || 0} likes · {post.comments_count || 0} comments
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
            <h2 className="font-display font-bold text-base mb-3">Volunteer</h2>
            {volunteer ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#3e4947] dark:text-slate-400">Rating</span>
                  <span className="font-bold text-[#0F766E] dark:text-[#7ed4d8]">★ {volunteer.rating ?? '—'}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#3e4947] dark:text-slate-400">Students helped</span>
                  <span className="font-bold text-[#121c2a] dark:text-white">{volunteer.helped_count || 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#3e4947] dark:text-slate-400">Volunteer hours</span>
                  <span className="font-bold text-[#121c2a] dark:text-white">{stats.volunteerHours}</span>
                </div>
                {volunteer.description && (
                  <p className="text-xs text-[#3e4947] dark:text-slate-400 pt-2 border-t border-[#e2d6c6]/50 dark:border-slate-800">
                    {volunteer.description}
                  </p>
                )}
                {!profile.is_me && (
                  <button
                    type="button"
                    onClick={() => setContactOpen(true)}
                    className="w-full px-4 py-2.5 rounded-full bg-[#0F766E] hover:bg-[#005c55] text-white text-xs font-bold transition-colors"
                  >
                    Contact {user.name.split(' ')[0]}
                  </button>
                )}
              </div>
            ) : (
              <Empty>Not registered in the volunteer network.</Empty>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="font-display font-bold text-base">Study Resources</h2>
              <Link to="/resources" className="text-xs font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline">
                Library
              </Link>
            </div>
            {profile.recentResources.length === 0 ? (
              <Empty>No shared resources yet.</Empty>
            ) : (
              <div className="space-y-2.5">
                {profile.recentResources.map((res) => (
                  <div key={res.id} className="p-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-xs">
                    <p className="font-bold text-[#121c2a] dark:text-slate-100">{res.title}</p>
                    <p className="text-[#3e4947] dark:text-slate-400 mt-0.5">
                      {res.subject} · {res.type}
                      {res.format ? ` · ${res.format}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
            <h2 className="font-display font-bold text-base mb-3">Contact</h2>
            <div className="space-y-2">
              {user.email && (
                <a
                  href={`mailto:${user.email}`}
                  className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-xs font-semibold text-[#121c2a] dark:text-slate-200 hover:text-[#0F766E] dark:hover:text-[#7ed4d8] transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px] text-[#0F766E] dark:text-[#7ed4d8]">mail</span>
                  <span className="break-all">{user.email}</span>
                </a>
              )}
              {user.phone && (
                <a
                  href={`tel:${user.phone}`}
                  className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-xs font-semibold text-[#121c2a] dark:text-slate-200 hover:text-[#0F766E] dark:hover:text-[#7ed4d8] transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px] text-[#0F766E] dark:text-[#7ed4d8]">call</span>
                  <span>{user.phone}</span>
                </a>
              )}
              {!user.email && !user.phone && <Empty>No contact details shared.</Empty>}
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
            <h2 className="font-display font-bold text-base mb-3">Campus Details</h2>
            <dl className="space-y-2.5 text-sm">
              {[
                ['College', user.college],
                ['Department', user.department],
                ['Course', user.course],
                ['Semester', user.semester],
                ['Year', user.year],
                ['Major', user.major],
                ['Campus', user.campus],
              ]
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-3">
                    <dt className="text-[#3e4947] dark:text-slate-400 text-xs">{label}</dt>
                    <dd className="font-semibold text-[#121c2a] dark:text-slate-200 text-xs text-right break-words">
                      {value}
                    </dd>
                  </div>
                ))}
            </dl>
            {!user.college && !user.department && !user.course && !user.semester && !user.year && !user.major && (
              <Empty>No campus details shared.</Empty>
            )}
          </section>
        </div>
      </div>

      {contactOpen && volunteer && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-[#e2d6c6]/70 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg">Ask {user.name.split(' ')[0]} for help</h3>
              <button
                type="button"
                onClick={() => setContactOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <p className="text-xs text-[#3e4947] dark:text-slate-400 mb-4">
              Your message is posted as a help request the volunteer can see.
            </p>
            <form onSubmit={sendContact} className="space-y-4">
              <textarea
                required
                rows={3}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Explain what you need help with..."
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <button
                type="submit"
                disabled={sending}
                className="w-full py-3 rounded-full bg-[#0F766E] hover:bg-[#005c55] text-white font-bold text-sm disabled:opacity-60"
              >
                {sending ? 'Sending...' : 'Send Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
