import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';

const QUICK_LINKS = [
  {
    to: '/chatbot',
    title: 'AI Chatbot',
    desc: 'Ask Helping Hand AI about notes, hostels, or campus help.',
    icon: 'smart_toy',
    color: 'bg-[#0F766E]/10 text-[#0F766E] dark:bg-[#0F766E]/25 dark:text-[#7ed4d8]',
  },
  {
    to: '/find-help',
    title: 'Find Help',
    desc: 'Browse open student requests or connect with volunteers.',
    icon: 'volunteer_activism',
    color: 'bg-[#FF7A59]/15 text-[#a7391e] dark:bg-[#FF7A59]/20 dark:text-[#FF7A59]',
  },
  {
    to: '/resources',
    title: 'Study Resources',
    desc: 'Formula sheets, tenant survival guides, and skill swaps.',
    icon: 'menu_book',
    color: 'bg-[#FFC857]/25 text-[#6a4c00] dark:bg-[#FFC857]/20 dark:text-[#FFC857]',
  },
  {
    to: '/community',
    title: 'Student Community',
    desc: 'Resident noticeboard, study circles, and peer updates.',
    icon: 'groups',
    color: 'bg-sky-500/10 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  },
];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/dashboard')
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-3xl bg-white dark:bg-slate-900 border border-[#e2d6c6]/60 dark:border-slate-800" />
        ))}
      </div>
    );
  }

  const stats = data?.stats || {};
  const user = data?.user || {};

  return (
    <div className="space-y-7">
      {/* Welcome Banner */}
      <section className="bg-gradient-to-r from-[#0F766E] to-[#167c80] rounded-3xl p-6 sm:p-8 text-white shadow-warm-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold uppercase tracking-wider mb-3">
            <span className="w-2 h-2 rounded-full bg-[#FFC857]" />
            {user.campus || 'Campus Network'}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {user.name?.split(' ')[0] || 'Student'}!
          </h2>
          <p className="text-white/85 text-sm sm:text-base mt-1 max-w-xl">
            Select any tool from the sidebar or quick actions below to open its dedicated workspace.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            to="/chatbot"
            className="px-5 py-2.5 rounded-full bg-white text-[#0F766E] font-bold text-sm shadow-sm hover:bg-[#FFF9F2] transition-colors flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">smart_toy</span>
            <span>Open AI Chatbot</span>
          </Link>
          <Link
            to="/find-help"
            className="px-5 py-2.5 rounded-full bg-[#FF7A59] hover:bg-[#e86644] text-white font-bold text-sm shadow-coral transition-colors flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">add_circle</span>
            <span>Request Help</span>
          </Link>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Open Help Requests', value: stats.openRequestsCount ?? 0, icon: 'volunteer_activism', to: '/find-help' },
          { label: 'Campus Volunteers', value: stats.volunteersCount ?? 0, icon: 'verified_user', to: '/find-help' },
          { label: 'Study Resources', value: stats.resourcesCount ?? 0, icon: 'menu_book', to: '/resources' },
          { label: 'Community Posts', value: stats.communityCount ?? 0, icon: 'forum', to: '/community' },
        ].map((kpi) => (
          <Link
            key={kpi.label}
            to={kpi.to}
            className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm hover:shadow-warm-lg hover:-translate-y-0.5 transition-all flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-[#3e4947] dark:text-slate-400 uppercase tracking-wider">
                {kpi.label}
              </p>
              <p className="font-display text-3xl font-extrabold text-[#121c2a] dark:text-white mt-1">
                {kpi.value}
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 text-[#0F766E] dark:text-[#7ed4d8] flex items-center justify-center">
              <span className="material-symbols-outlined text-[26px]">{kpi.icon}</span>
            </div>
          </Link>
        ))}
      </section>

      {/* Quick Navigation Workspace Cards */}
      <section>
        <h3 className="font-display text-lg font-bold text-[#121c2a] dark:text-white mb-4">
          Jump to a Dedicated Page
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {QUICK_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="group bg-white dark:bg-slate-900 rounded-3xl p-5 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm hover:shadow-warm-lg transition-all flex flex-col justify-between"
            >
              <div>
                <div className={`w-11 h-11 rounded-2xl ${item.color} flex items-center justify-center mb-3`}>
                  <span className="material-symbols-outlined text-[24px]">{item.icon}</span>
                </div>
                <h4 className="font-display font-bold text-base text-[#121c2a] dark:text-white group-hover:text-[#0F766E] dark:group-hover:text-[#7ed4d8] transition-colors">
                  {item.title}
                </h4>
                <p className="text-xs text-[#3e4947] dark:text-slate-400 mt-1 leading-relaxed">
                  {item.desc}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] dark:text-[#7ed4d8]">
                <span>Open Page</span>
                <span className="material-symbols-outlined text-[15px] group-hover:translate-x-1 transition-transform">
                  arrow_forward
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Compact Recent Activity Preview (Links to dedicated pages) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-base">Recent Help Requests</h3>
            <Link to="/find-help" className="text-xs font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline">
              View All →
            </Link>
          </div>
          <div className="space-y-3">
            {(data?.recentRequests || []).map((req) => (
              <div
                key={req.id}
                className="p-3.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800/70 border border-[#e2d6c6]/50 dark:border-slate-700/70 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#121c2a] dark:text-slate-100 truncate">
                    {req.title}
                  </p>
                  <p className="text-xs text-[#3e4947] dark:text-slate-400 mt-0.5">
                    {req.category} · {req.location}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                    req.urgency === 'Urgent'
                      ? 'bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-300'
                      : 'bg-[#9cf2e8]/50 text-[#0F766E] dark:bg-teal-950 dark:text-teal-300'
                  }`}
                >
                  {req.urgency}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-base">Top Study Resources</h3>
            <Link to="/resources" className="text-xs font-bold text-[#0F766E] dark:text-[#7ed4d8] hover:underline">
              Browse Library →
            </Link>
          </div>
          <div className="space-y-3">
            {(data?.recentResources || []).map((res) => (
              <div
                key={res.id}
                className="p-3.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800/70 border border-[#e2d6c6]/50 dark:border-slate-700/70 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#121c2a] dark:text-slate-100 truncate">
                    {res.title}
                  </p>
                  <p className="text-xs text-[#3e4947] dark:text-slate-400 mt-0.5">
                    {res.type} · {res.subject} · by {res.author_name}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-[#e2d6c6]/70 dark:border-slate-700 text-[11px] font-bold text-[#0F766E] dark:text-[#7ed4d8] shrink-0">
                  {res.format}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
