import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';

const CATEGORIES = ['All', 'Academic Help', 'Daily Needs', 'PG & Hostel', 'Tech Support'];
const STATUSES = ['Pending', 'Accepted', 'Completed', 'Cancelled'];

const STATUS_STYLES = {
  Pending: 'bg-[#ffdea4]/60 text-[#6a4c00] dark:bg-amber-950 dark:text-amber-300',
  Accepted: 'bg-[#9cf2e8]/60 text-[#0F766E] dark:bg-teal-950 dark:text-teal-300',
  Completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Cancelled: 'bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-300',
};

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'ST';

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export default function FindHelpPage() {
  const [tab, setTab] = useState('requests');
  const [requests, setRequests] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [myVolunteer, setMyVolunteer] = useState(null);
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const [showAskModal, setShowAskModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [newReq, setNewReq] = useState({
    title: '',
    description: '',
    category: 'Academic Help',
    urgency: 'Normal',
    location: '',
  });

  const [offerTarget, setOfferTarget] = useState(null);
  const [offerMessage, setOfferMessage] = useState('');
  const [responsesTarget, setResponsesTarget] = useState(null);
  const [responses, setResponses] = useState([]);

  const [volunteerForm, setVolunteerForm] = useState({
    department: '',
    semester: '',
    expertise: '',
    availability: '',
    description: '',
  });
  const [showVolunteerModal, setShowVolunteerModal] = useState(false);
  const [contactTarget, setContactTarget] = useState(null);
  const [contactMessage, setContactMessage] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('category', category);
      if (status !== 'All') params.set('status', status);
      if (search.trim()) params.set('search', search.trim());

      const [reqData, volData, mine] = await Promise.all([
        apiFetch(`/api/help/requests?${params.toString()}`),
        apiFetch('/api/volunteers'),
        apiFetch('/api/volunteers/me'),
      ]);
      setRequests(reqData.requests || []);
      setVolunteers(volData.volunteers || []);
      setMyVolunteer(mine.volunteer || null);
      if (mine.volunteer) {
        setVolunteerForm({
          department: mine.volunteer.department || '',
          semester: mine.volunteer.semester || '',
          expertise: mine.volunteer.expertise || mine.volunteer.skills || '',
          availability: mine.volunteer.availability || '',
          description: mine.volunteer.description || '',
        });
      } else {
        const own = (volData.volunteers || []).find((v) => v.is_mine);
        setMyVolunteer(own || null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [category, status]);

  const openEdit = (req) => {
    setEditing(req.id);
    setNewReq({
      title: req.title,
      description: req.description,
      category: req.category === 'Academic' ? 'Academic Help' : req.category,
      urgency: req.urgency,
      location: req.location || '',
    });
    setShowAskModal(true);
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        const data = await apiFetch(`/api/help/requests/${editing}`, {
          method: 'PUT',
          body: JSON.stringify(newReq),
        });
        setRequests((prev) => prev.map((r) => (r.id === editing ? { ...r, ...data.request } : r)));
        showToast('Help request updated.');
      } else {
        const data = await apiFetch('/api/help/requests', {
          method: 'POST',
          body: JSON.stringify(newReq),
        });
        setRequests((prev) => [data.request, ...prev]);
        showToast('Help request posted to the campus feed!');
      }
      setShowAskModal(false);
      setEditing(null);
      setNewReq({ title: '', description: '', category: 'Academic Help', urgency: 'Normal', location: '' });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this help request?')) return;
    try {
      await apiFetch(`/api/help/requests/${id}`, { method: 'DELETE' });
      setRequests((prev) => prev.filter((r) => r.id !== id));
      showToast('Help request deleted.');
    } catch (err) {
      alert(err.message);
    }
  };

  const updateStatus = async (id, nextStatus) => {
    try {
      const data = await apiFetch(`/api/help/requests/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: data.request.status } : r)));
      showToast(`Status set to ${nextStatus}.`);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleOfferSubmit = async (e) => {
    e.preventDefault();
    if (!offerTarget) return;
    try {
      const data = await apiFetch(`/api/help/requests/${offerTarget.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ message: offerMessage }),
      });
      setRequests((prev) =>
        prev.map((r) =>
          r.id === offerTarget.id
            ? { ...r, ...data.request, has_responded: true }
            : r
        )
      );
      setOfferTarget(null);
      setOfferMessage('');
      showToast('Your offer of assistance was sent!');
    } catch (err) {
      alert(err.message);
    }
  };

  const viewResponses = async (req) => {
    try {
      const data = await apiFetch(`/api/help/requests/${req.id}/responses`);
      setResponses(data.responses || []);
      setResponsesTarget(req);
    } catch (err) {
      alert(err.message);
    }
  };

  const saveVolunteer = async (e) => {
    e.preventDefault();
    try {
      if (myVolunteer) {
        const data = await apiFetch(`/api/volunteers/${myVolunteer.id}`, {
          method: 'PUT',
          body: JSON.stringify(volunteerForm),
        });
        setMyVolunteer(data.volunteer);
        showToast('Volunteer profile updated.');
      } else {
        const data = await apiFetch('/api/volunteers', {
          method: 'POST',
          body: JSON.stringify(volunteerForm),
        });
        setMyVolunteer(data.volunteer);
        showToast('You are now in the volunteer network!');
      }
      setShowVolunteerModal(false);
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const leaveVolunteerNetwork = async () => {
    if (!myVolunteer || !window.confirm('Remove your volunteer registration?')) return;
    try {
      await apiFetch(`/api/volunteers/${myVolunteer.id}`, { method: 'DELETE' });
      setMyVolunteer(null);
      loadData();
      showToast('Volunteer registration removed.');
    } catch (err) {
      alert(err.message);
    }
  };

  const contactVolunteer = async (e) => {
    e.preventDefault();
    if (!contactTarget) return;
    try {
      await apiFetch(`/api/volunteers/${contactTarget.id}/contact`, {
        method: 'POST',
        body: JSON.stringify({ message: contactMessage }),
      });
      setContactTarget(null);
      setContactMessage('');
      showToast('Your request was sent to the volunteer.');
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const openRequestsCount = useMemo(
    () => requests.filter((r) => r.status === 'Pending' || r.status === 'Accepted').length,
    [requests]
  );

  return (
    <div className="space-y-6">
      {toast && (
        <div className="px-4 py-3 rounded-2xl bg-[#0F766E] text-white text-sm font-semibold shadow-lg flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{toast}</span>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="grid w-full grid-cols-2 gap-1 self-stretch rounded-full bg-[#eff4ff] p-1 dark:bg-slate-800 sm:inline-flex sm:w-auto sm:self-start">
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`px-2 py-2 rounded-full text-xs font-bold transition-all sm:px-5 sm:text-sm ${
              tab === 'requests' ? 'bg-[#0F766E] text-white shadow-sm' : 'text-[#3e4947] dark:text-slate-300'
            }`}
          >
            Help Requests ({openRequestsCount} open)
          </button>
          <button
            type="button"
            onClick={() => setTab('volunteers')}
            className={`px-2 py-2 rounded-full text-xs font-bold transition-all sm:px-5 sm:text-sm ${
              tab === 'volunteers' ? 'bg-[#0F766E] text-white shadow-sm' : 'text-[#3e4947] dark:text-slate-300'
            }`}
          >
            Volunteer Network ({volunteers.length})
          </button>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
          {tab === 'volunteers' && (
            <button
              type="button"
              onClick={() => setShowVolunteerModal(true)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-white dark:bg-slate-800 border border-[#0F766E] text-[#0F766E] dark:text-[#7ed4d8] font-bold text-sm"
            >
              {myVolunteer ? 'Edit My Volunteer Profile' : 'Become a Volunteer'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setNewReq({ title: '', description: '', category: 'Academic Help', urgency: 'Normal', location: '' });
              setShowAskModal(true);
            }}
            className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#FF7A59] hover:bg-[#e86644] text-white font-bold text-sm shadow-coral flex items-center justify-center gap-2 transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">add_circle</span>
            <span>Ask For Help</span>
          </button>
        </div>
      </div>

      {tab === 'requests' ? (
        <>
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                    category === cat
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-white dark:bg-slate-900 text-[#3e4947] dark:text-slate-300 border border-[#e2d6c6]/70 dark:border-slate-800 hover:border-[#0F766E]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-full bg-white dark:bg-slate-900 border border-[#e2d6c6]/80 dark:border-slate-700 text-xs font-semibold sm:w-auto"
              >
                <option value="All">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadData();
                }}
                className="flex w-full items-center gap-2 sm:w-auto"
              >
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search requests or area..."
                  className="min-w-0 flex-1 px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E] sm:flex-none"
                />
                <button type="submit" className="px-4 py-2 rounded-full bg-[#0F766E] text-white text-xs font-bold">
                  Search
                </button>
              </form>
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-[#3e4947] dark:text-slate-400">Loading help requests...</p>
          ) : requests.length === 0 ? (
            <p className="text-sm text-[#3e4947] dark:text-slate-400">No help requests match this filter yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {requests.map((req) => {
                const authorName = req.author?.name || req.author_name;
                const avatar = req.author?.avatar_url || req.author_avatar;
                return (
                  <div
                    key={req.id}
                    className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="px-3 py-1 rounded-full bg-[#eff4ff] dark:bg-slate-800 text-[#0F766E] dark:text-[#7ed4d8] text-xs font-bold">
                          {req.category}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATUS_STYLES[req.status] || STATUS_STYLES.Pending}`}>
                          {req.status}
                        </span>
                      </div>

                      <Link
                        to={req.user_id ? `/profile/${req.user_id}` : '/find-help'}
                        className="flex items-center gap-2.5 mb-2 group hover:opacity-90"
                      >
                        {avatar ? (
                          <img src={avatar} alt={authorName} className="w-8 h-8 rounded-full object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#0F766E] text-white text-[11px] font-bold flex items-center justify-center">
                            {initials(authorName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#121c2a] dark:text-slate-100 truncate">{authorName}</p>
                          <p className="text-[11px] text-[#3e4947] dark:text-slate-400 group-hover:text-[#0F766E] dark:group-hover:text-[#7ed4d8]">
                            {formatDate(req.created_at)} {req.urgency === 'Urgent' ? '· Urgent' : ''}
                          </p>
                        </div>
                      </Link>

                      <h3 className="font-display font-bold text-lg text-[#121c2a] dark:text-white leading-snug">
                        {req.title}
                      </h3>
                      <p className="text-sm text-[#3e4947] dark:text-slate-300 mt-2 leading-relaxed whitespace-pre-line">
                        {req.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#e2d6c6]/50 dark:border-slate-800 space-y-3">
                      <div className="text-xs text-[#3e4947] dark:text-slate-400 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">location_on</span>
                          {req.location || 'Campus-wide'}
                        </span>
                        <span>
                          {req.offers_count} {req.offers_count === 1 ? 'response' : 'responses'}
                        </span>
                      </div>

                      {req.is_owner ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={req.status}
                            onChange={(e) => updateStatus(req.id, e.target.value)}
                            className="px-3 py-1.5 rounded-full bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-xs font-bold"
                          >
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => viewResponses(req)}
                            className="px-3 py-1.5 rounded-full bg-[#eff4ff] dark:bg-slate-800 text-[#0F766E] dark:text-[#7ed4d8] text-xs font-bold"
                          >
                            View Responders
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(req)}
                            className="px-3 py-1.5 rounded-full bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-xs font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(req.id)}
                            className="px-3 py-1.5 rounded-full bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-200 text-xs font-bold"
                          >
                            Delete
                          </button>
                        </div>
                      ) : req.has_responded ? (
                        <p className="text-xs font-bold text-[#0F766E] dark:text-[#7ed4d8]">
                          You offered assistance — the owner can see your name and message.
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setOfferTarget(req)}
                          className="w-full px-4 py-2 rounded-full bg-[#0F766E] hover:bg-[#005c55] text-white text-xs font-bold transition-colors"
                        >
                          Offer Assistance
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {myVolunteer && (
            <div className="bg-[#0F766E]/10 border border-[#0F766E]/30 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold text-[#0F766E] dark:text-[#7ed4d8]">
                You are registered as a volunteer ({myVolunteer.availability || 'availability not set'}).
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowVolunteerModal(true)}
                  className="px-3 py-1.5 rounded-full bg-[#0F766E] text-white text-xs font-bold"
                >
                  Update
                </button>
                <button
                  type="button"
                  onClick={leaveVolunteerNetwork}
                  className="px-3 py-1.5 rounded-full bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-200 text-xs font-bold"
                >
                  Remove
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {volunteers.map((v) => (
              <div
                key={v.id}
                className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    {v.user?.avatar_url || v.avatar_url ? (
                      <img
                        src={v.user?.avatar_url || v.avatar_url}
                        alt={v.name}
                        className="w-11 h-11 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#0F766E] text-white font-bold flex items-center justify-center">
                        {initials(v.name)}
                      </div>
                    )}
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#9cf2e8]/50 text-[#0F766E] dark:bg-teal-950 dark:text-teal-300 text-xs font-bold">
                      <span className="material-symbols-outlined text-[14px]">verified</span>
                      Verified
                    </span>
                  </div>
                  <Link
                    to={v.user_id ? `/profile/${v.user_id}` : '/find-help'}
                    className="font-display font-bold text-base text-[#121c2a] dark:text-white hover:text-[#0F766E] dark:hover:text-[#7ed4d8] transition-colors"
                  >
                    {v.name}
                  </Link>
                  <p className="text-xs font-semibold text-[#FF7A59]">{v.role}</p>
                  <p className="text-xs text-[#3e4947] dark:text-slate-400 mt-2">
                    {[v.department, v.semester].filter(Boolean).join(' · ') || v.area}
                  </p>
                  <p className="text-xs text-[#121c2a] dark:text-slate-200 mt-2 font-medium">
                    Expertise: {v.expertise || v.skills}
                  </p>
                  {v.description && (
                    <p className="text-xs text-[#3e4947] dark:text-slate-400 mt-1">{v.description}</p>
                  )}
                </div>
                <div className="pt-3 border-t border-[#e2d6c6]/50 dark:border-slate-800 space-y-2">
                  <div className="text-xs text-[#3e4947] dark:text-slate-400 flex items-center justify-between">
                    <span>{v.availability}</span>
                    <span className="font-bold text-[#0F766E] dark:text-[#7ed4d8]">★ {v.rating}</span>
                  </div>
                  {!v.is_mine && (
                    <button
                      type="button"
                      onClick={() => setContactTarget(v)}
                      className="w-full px-3 py-1.5 rounded-full bg-[#0F766E] text-white text-xs font-bold"
                    >
                      Contact Volunteer
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Ask / edit request modal */}
      {showAskModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#e2d6c6]/70 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-xl">{editing ? 'Edit Help Request' : 'Ask For Help'}</h3>
              <button
                type="button"
                onClick={() => {
                  setShowAskModal(false);
                  setEditing(null);
                }}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleSubmitRequest} className="space-y-4">
              <input
                type="text"
                required
                placeholder="Short title (e.g. Need OS Deadlocks notes)"
                value={newReq.title}
                onChange={(e) => setNewReq({ ...newReq, title: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <textarea
                required
                rows={3}
                placeholder="Describe what you need help with..."
                value={newReq.description}
                onChange={(e) => setNewReq({ ...newReq, description: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newReq.category}
                  onChange={(e) => setNewReq({ ...newReq, category: e.target.value })}
                  className="px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={newReq.urgency}
                  onChange={(e) => setNewReq({ ...newReq, urgency: e.target.value })}
                  className="px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                >
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
              <input
                type="text"
                placeholder="Campus location (optional)"
                value={newReq.location}
                onChange={(e) => setNewReq({ ...newReq, location: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <button type="submit" className="w-full py-3 rounded-full bg-[#FF7A59] hover:bg-[#e86644] text-white font-bold text-sm shadow-coral">
                {editing ? 'Save Changes' : 'Post Help Request'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Offer assistance */}
      {offerTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-[#e2d6c6]/70 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg">Offer Assistance</h3>
              <button type="button" onClick={() => setOfferTarget(null)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <p className="text-xs text-[#3e4947] dark:text-slate-400 mb-4">
              Replying to{' '}
              <span className="font-bold text-[#121c2a] dark:text-white">
                {offerTarget.author?.name || offerTarget.author_name}
              </span>
              : "{offerTarget.title}"
            </p>
            <form onSubmit={handleOfferSubmit} className="space-y-4">
              <textarea
                required
                rows={3}
                value={offerMessage}
                onChange={(e) => setOfferMessage(e.target.value)}
                placeholder="Write a quick note on how and when you can help..."
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <button type="submit" className="w-full py-3 rounded-full bg-[#0F766E] hover:bg-[#005c55] text-white font-bold text-sm">
                Send Offer
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Responders list (owner only) */}
      {responsesTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-[#e2d6c6]/70 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg">Students who responded</h3>
              <button type="button" onClick={() => setResponsesTarget(null)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <p className="text-xs text-[#3e4947] dark:text-slate-400 mb-4">"{responsesTarget.title}"</p>
            {responses.length === 0 ? (
              <p className="text-sm text-[#3e4947] dark:text-slate-400">No one has responded yet.</p>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {responses.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800">
                    <div className="flex items-center gap-2">
                      {r.helper?.avatar_url ? (
                        <img src={r.helper.avatar_url} alt={r.helper_name} className="w-8 h-8 rounded-full object-cover" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#0F766E] text-white text-[11px] font-bold flex items-center justify-center">
                          {initials(r.helper_name)}
                        </div>
                      )}
                      <div>
                        <Link
                          to={
                            r.helper?.id || r.user_id ? `/profile/${r.helper?.id || r.user_id}` : '/find-help'
                          }
                          className="text-sm font-bold hover:text-[#0F766E] dark:hover:text-[#7ed4d8]"
                        >
                          {r.helper?.name || r.helper_name}
                        </Link>
                        <p className="text-[11px] text-[#3e4947] dark:text-slate-400">
                          {[r.helper?.department, r.helper?.semester].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs mt-2 text-[#3e4947] dark:text-slate-300">{r.message}</p>
                    {r.helper?.email && (
                      <p className="text-[11px] mt-1 text-[#0F766E] dark:text-[#7ed4d8]">{r.helper.email}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Volunteer registration */}
      {showVolunteerModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#e2d6c6]/70 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-xl">
                {myVolunteer ? 'Update Volunteer Profile' : 'Join the Volunteer Network'}
              </h3>
              <button type="button" onClick={() => setShowVolunteerModal(false)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={saveVolunteer} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Department"
                  value={volunteerForm.department}
                  onChange={(e) => setVolunteerForm({ ...volunteerForm, department: e.target.value })}
                  className="px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                />
                <input
                  type="text"
                  placeholder="Semester"
                  value={volunteerForm.semester}
                  onChange={(e) => setVolunteerForm({ ...volunteerForm, semester: e.target.value })}
                  className="px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Areas of expertise (e.g. DBMS, Calculus)"
                value={volunteerForm.expertise}
                onChange={(e) => setVolunteerForm({ ...volunteerForm, expertise: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Availability (e.g. Weekdays 6-9 PM)"
                value={volunteerForm.availability}
                onChange={(e) => setVolunteerForm({ ...volunteerForm, availability: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Short description for other students"
                value={volunteerForm.description}
                onChange={(e) => setVolunteerForm({ ...volunteerForm, description: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <button type="submit" className="w-full py-3 rounded-full bg-[#0F766E] hover:bg-[#005c55] text-white font-bold text-sm">
                {myVolunteer ? 'Save Volunteer Profile' : 'Register as Volunteer'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Contact volunteer */}
      {contactTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-[#e2d6c6]/70 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg">Contact {contactTarget.name}</h3>
              <button type="button" onClick={() => setContactTarget(null)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <p className="text-xs text-[#3e4947] dark:text-slate-400 mb-4">
              Your message is saved as a help request the volunteer can see.
            </p>
            <form onSubmit={contactVolunteer} className="space-y-4">
              <textarea
                required
                rows={3}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Explain what you need help with..."
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <button type="submit" className="w-full py-3 rounded-full bg-[#0F766E] text-white font-bold text-sm">
                Send Request
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
