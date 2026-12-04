import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, apiUpload, apiDownload } from '../lib/api';

const TYPES = ['All', 'Study Guide', 'Tenant Guide', 'Skill Swap', 'Career Prep'];
const SEMESTERS = ['All', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

const emptyForm = {
  title: '',
  description: '',
  type: 'Study Guide',
  subject: '',
  course: '',
  semester: '',
  format: 'Notes',
  link_or_content: '',
};

export default function ResourcesPage() {
  const [resources, setResources] = useState([]);
  const [type, setType] = useState('All');
  const [semester, setSemester] = useState('All');
  const [course, setCourse] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadResources = async () => {
    const params = new URLSearchParams();
    if (type !== 'All') params.set('type', type);
    if (semester !== 'All') params.set('semester', semester);
    if (course.trim()) params.set('course', course.trim());
    if (search.trim()) params.set('search', search.trim());
    const data = await apiFetch(`/api/resources?${params.toString()}`);
    setResources(data.resources || []);
  };

  useEffect(() => {
    loadResources().catch(console.error);
  }, [type, semester]);

  const toggleBookmark = async (id) => {
    const data = await apiFetch(`/api/resources/${id}/bookmark`, { method: 'POST' });
    setResources((prev) =>
      prev.map((r) => (r.id === id ? { ...r, bookmarked: data.bookmarked ? 1 : 0 } : r))
    );
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      if (file) body.append('file', file);

      const data = await apiUpload('/api/resources', body);
      setResources((prev) => [data.resource, ...prev]);
      setShowCreate(false);
      setForm(emptyForm);
      setFile(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (resource) => {
    try {
      await apiDownload(
        `/api/resources/${resource.id}/download`,
        resource.file_name || `${resource.title}.${resource.file_type || 'pdf'}`
      );
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (resource) => {
    if (!window.confirm(`Delete "${resource.title}"?`)) return;
    try {
      await apiFetch(`/api/resources/${resource.id}`, { method: 'DELETE' });
      setResources((prev) => prev.filter((r) => r.id !== resource.id));
      setSelected(null);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                type === t
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-[#FFF9F2] dark:bg-slate-800 text-[#3e4947] dark:text-slate-300 border border-[#e2d6c6]/70 dark:border-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:w-auto">
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="w-full px-3 py-2 rounded-full bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-xs font-semibold sm:w-auto"
          >
            {SEMESTERS.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All semesters' : `${s} semester`}
              </option>
            ))}
          </select>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadResources();
            }}
            className="flex w-full flex-wrap items-center gap-2 sm:w-auto"
          >
            <input
              type="text"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="Course"
              className="w-full px-3 py-2 rounded-full bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-xs sm:w-24"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or subject..."
              className="min-w-0 flex-1 px-4 py-2 rounded-full bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
            <button type="submit" className="px-4 py-2 rounded-full bg-[#0F766E] text-white text-xs font-bold">
              Filter
            </button>
          </form>

          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-[#FF7A59] hover:bg-[#e86644] text-white text-xs font-bold shadow-coral flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">upload_file</span>
            <span>Share Resource</span>
          </button>
        </div>
      </div>

      {resources.length === 0 ? (
        <p className="text-sm text-[#3e4947] dark:text-slate-400">No resources match this filter yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {resources.map((res) => (
            <div
              key={res.id}
              className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-[#eff4ff] dark:bg-slate-800 text-[#0F766E] dark:text-[#7ed4d8] text-xs font-bold">
                      {res.type}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#ffdea4]/50 text-[#6a4c00] dark:bg-amber-950 dark:text-amber-300 text-xs font-semibold">
                      {res.subject}
                    </span>
                    {(res.course || res.semester) && (
                      <span className="px-2.5 py-1 rounded-full bg-[#FFF9F2] dark:bg-slate-800 text-[#3e4947] dark:text-slate-300 text-[11px] font-semibold">
                        {[res.course, res.semester].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(res.id)}
                    aria-label="Bookmark resource"
                    className="p-1.5 rounded-full hover:bg-[#FFF9F2] dark:hover:bg-slate-800 text-[#0F766E] dark:text-[#FFC857]"
                  >
                    <span
                      className="material-symbols-outlined text-[22px]"
                      style={res.bookmarked ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    >
                      bookmark
                    </span>
                  </button>
                </div>
                <h3 className="font-display font-bold text-lg text-[#121c2a] dark:text-white">{res.title}</h3>
                <p className="text-sm text-[#3e4947] dark:text-slate-300 mt-1.5 leading-relaxed">{res.description}</p>
              </div>

              <div className="pt-4 border-t border-[#e2d6c6]/50 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-xs text-[#3e4947] dark:text-slate-400">
                  By{' '}
                  {res.user_id ? (
                    <Link to={`/profile/${res.user_id}`} className="font-bold hover:text-[#0F766E] dark:hover:text-[#7ed4d8] hover:underline">
                      {res.author_name}
                    </Link>
                  ) : (
                    <strong>{res.author_name}</strong>
                  )}{' '}
                  · {res.format}
                </span>
                <div className="flex items-center gap-2">
                  {res.is_owner && (
                    <button
                      type="button"
                      onClick={() => handleDelete(res)}
                      className="px-3 py-2 rounded-full bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-200 text-xs font-bold"
                    >
                      Delete
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelected(res)}
                    className="px-4 py-2 rounded-full bg-[#0F766E] hover:bg-[#005c55] text-white text-xs font-bold"
                  >
                    Open
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#e2d6c6]/70 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <span className="px-3 py-1 rounded-full bg-[#eff4ff] dark:bg-slate-800 text-[#0F766E] dark:text-[#7ed4d8] text-xs font-bold">
                {selected.type} · {selected.subject}
              </span>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <h3 className="font-display font-bold text-xl mb-2">{selected.title}</h3>
            <p className="text-sm text-[#3e4947] dark:text-slate-300 mb-4">{selected.description}</p>
            <div className="text-xs text-[#3e4947] dark:text-slate-400 mb-3 space-y-1">
              <p>
                Uploaded by{' '}
                {selected.user_id ? (
                  <Link to={`/profile/${selected.user_id}`} className="font-bold hover:underline">
                    {selected.author_name}
                  </Link>
                ) : (
                  <strong>{selected.author_name}</strong>
                )}{' '}
                on{' '}
                {selected.created_at ? new Date(selected.created_at).toLocaleDateString() : '—'}
              </p>
              <p>
                {[selected.course, selected.semester ? `${selected.semester} semester` : ''].filter(Boolean).join(' · ') ||
                  'Course not specified'}
                {selected.file_name ? ` · ${selected.file_name}` : ''}
              </p>
            </div>
            {selected.link_or_content && (
              <div className="p-4 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/70 dark:border-slate-700 text-sm whitespace-pre-line leading-relaxed max-h-56 overflow-y-auto">
                {selected.link_or_content}
              </div>
            )}
            {selected.file_url && (
              <button
                type="button"
                onClick={() => handleDownload(selected)}
                className="mt-4 w-full py-3 rounded-full bg-[#0F766E] text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">download</span>
                Download {selected.file_type?.toUpperCase() || 'file'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Upload modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#e2d6c6]/70 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-xl">Share Study Resource</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {error && (
              <p className="mb-3 text-xs font-semibold px-3 py-2 rounded-xl bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-200">
                {error}
              </p>
            )}

            <form onSubmit={handleCreate} className="space-y-3.5">
              <input
                type="text"
                required
                placeholder="Resource Title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                >
                  {TYPES.filter((t) => t !== 'All').map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Subject (e.g. Calculus)"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Course (e.g. B.Tech CSE)"
                  value={form.course}
                  onChange={(e) => setForm({ ...form, course: e.target.value })}
                  className="px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                />
                <select
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: e.target.value })}
                  className="px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                >
                  <option value="">Semester</option>
                  {SEMESTERS.filter((s) => s !== 'All').map((s) => (
                    <option key={s} value={s}>
                      {s} semester
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={2}
                placeholder="Short summary..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <textarea
                rows={3}
                placeholder="Optional notes shown on the resource page..."
                value={form.link_or_content}
                onChange={(e) => setForm({ ...form, link_or_content: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
              />
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  File (PDF, DOC/DOCX, PPT/PPTX, XLS, TXT, MD, ZIP — max 10 MB)
                </label>
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="w-full text-xs file:mr-3 file:px-4 file:py-2 file:rounded-full file:border-0 file:bg-[#0F766E] file:text-white file:font-bold"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-full bg-[#FF7A59] hover:bg-[#e86644] disabled:opacity-60 text-white font-bold text-sm shadow-coral"
              >
                {busy ? 'Uploading...' : 'Publish Resource'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
