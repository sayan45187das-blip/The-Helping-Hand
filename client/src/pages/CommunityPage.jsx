import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, apiUpload } from '../lib/api';

const TAGS = ['All', 'Noticeboard', 'Study Group', 'Campus Tip', 'PG & Hostel'];
const PAGE_SIZE = 5;

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'ST';

const timeAgo = (value) => {
  if (!value) return '';
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export default function CommunityPage() {
  const [posts, setPosts] = useState([]);
  const [tag, setTag] = useState('All');
  const [showNew, setShowNew] = useState(false);
  const [newPost, setNewPost] = useState({ title: '', content: '', tag: 'Noticeboard' });
  const [image, setImage] = useState(null);
  const [replyText, setReplyText] = useState({});
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', content: '', tag: 'Noticeboard' });
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const loadPosts = async (reset = true) => {
    const params = new URLSearchParams();
    if (tag !== 'All') params.set('tag', tag);
    params.set('limit', String(PAGE_SIZE));
    params.set('offset', reset ? '0' : String(nextOffset));

    const data = await apiFetch(`/api/posts?${params.toString()}`);
    setPosts((prev) => (reset ? data.posts || [] : [...prev, ...(data.posts || [])]));
    setHasMore(Boolean(data.hasMore));
    setNextOffset(data.nextOffset ?? 0);
  };

  useEffect(() => {
    loadPosts(true).catch(console.error);
  }, [tag]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setError('');
    try {
      let data;
      if (image) {
        const body = new FormData();
        body.append('title', newPost.title);
        body.append('content', newPost.content);
        body.append('tag', newPost.tag);
        body.append('image', image);
        data = await apiUpload('/api/posts', body);
      } else {
        data = await apiFetch('/api/posts', { method: 'POST', body: JSON.stringify(newPost) });
      }
      setPosts((prev) => [data.post, ...prev]);
      setNewPost({ title: '', content: '', tag: 'Noticeboard' });
      setImage(null);
      setShowNew(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLike = async (postId) => {
    const data = await apiFetch(`/api/posts/${postId}/like`, { method: 'POST' });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, liked_by_me: data.liked ? 1 : 0, likes_count: data.likes_count } : p
      )
    );
  };

  const handleReply = async (e, postId) => {
    e.preventDefault();
    const text = (replyText[postId] || '').trim();
    if (!text) return;
    try {
      const data = await apiFetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: text }),
      });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                replies: [...(p.replies || []), data.comment],
                comments_count: (p.comments_count || 0) + 1,
              }
            : p
        )
      );
      setReplyText((prev) => ({ ...prev, [postId]: '' }));
    } catch (err) {
      alert(err.message);
    }
  };

  const deleteComment = async (postId, commentId) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await apiFetch(`/api/comments/${commentId}`, { method: 'DELETE' });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                replies: (p.replies || []).filter((r) => r.id !== commentId),
                comments_count: Math.max(0, (p.comments_count || 1) - 1),
              }
            : p
        )
      );
    } catch (err) {
      alert(err.message);
    }
  };

  const openEdit = (post) => {
    setEditing(post.id);
    setEditForm({ title: post.title, content: post.content, tag: post.tag });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch(`/api/posts/${editing}`, {
        method: 'PUT',
        body: JSON.stringify(editForm),
      });
      setPosts((prev) => prev.map((p) => (p.id === editing ? { ...p, ...data.post } : p)));
      setEditing(null);
    } catch (err) {
      alert(err.message);
    }
  };

  const deletePost = async (postId) => {
    if (!window.confirm('Delete this post?')) return;
    try {
      await apiFetch(`/api/posts/${postId}`, { method: 'DELETE' });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      alert(err.message);
    }
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      await loadPosts(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {TAGS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTag(t)}
              className={`shrink-0 whitespace-nowrap px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                tag === t
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-[#FFF9F2] dark:bg-slate-800 text-[#3e4947] dark:text-slate-300 border border-[#e2d6c6]/70 dark:border-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-[#FF7A59] hover:bg-[#e86644] text-white text-xs font-bold shadow-coral flex items-center justify-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[16px]">edit_square</span>
          <span>New Community Post</span>
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={handleCreatePost}
          className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm space-y-4"
        >
          <h3 className="font-display font-bold text-lg">Post to Student Community</h3>
          {error && (
            <p className="text-xs font-semibold px-3 py-2 rounded-xl bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-200">
              {error}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Post headline..."
              value={newPost.title}
              onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
              className="sm:col-span-2 px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
            />
            <select
              value={newPost.tag}
              onChange={(e) => setNewPost({ ...newPost, tag: e.target.value })}
              className="px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
            >
              {TAGS.filter((t) => t !== 'All').map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <textarea
            required
            rows={3}
            placeholder="Share an announcement, study group invite, or campus tip..."
            value={newPost.content}
            onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
            className="w-full px-4 py-3 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
          />
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) => setImage(e.target.files?.[0] || null)}
            className="w-full text-xs file:mr-3 file:px-4 file:py-2 file:rounded-full file:border-0 file:bg-[#0F766E] file:text-white file:font-bold"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-full text-xs font-bold text-[#3e4947] dark:text-slate-300">
              Cancel
            </button>
            <button type="submit" className="px-6 py-2.5 rounded-full bg-[#0F766E] text-white text-xs font-bold">
              Publish Post
            </button>
          </div>
        </form>
      )}

      <div className="space-y-5">
        {posts.length === 0 && (
          <p className="text-sm text-[#3e4947] dark:text-slate-400">No posts yet — start the conversation.</p>
        )}

        {posts.map((post) => {
          const avatar = post.author?.avatar_url;
          return (
            <article
              key={post.id}
              className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <Link
                  to={post.user_id ? `/profile/${post.user_id}` : '/community'}
                  className="flex min-w-0 items-center gap-3 group hover:opacity-90"
                >
                  {avatar ? (
                    <img src={avatar} alt={post.author_name} className="w-9 h-9 rounded-full object-cover" />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center">
                      {initials(post.author_name)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#121c2a] dark:text-white group-hover:text-[#0F766E] dark:group-hover:text-[#7ed4d8]">
                      {post.author_name}
                    </p>
                    <p className="text-xs text-[#3e4947] dark:text-slate-400">
                      {post.author_role} · {timeAgo(post.created_at)}
                      {post.updated_at && post.updated_at !== post.created_at ? ' · edited' : ''}
                    </p>
                  </div>
                </Link>
                <span className="shrink-0 px-3 py-1 rounded-full bg-[#eff4ff] dark:bg-slate-800 text-[#0F766E] dark:text-[#7ed4d8] text-[11px] sm:text-xs font-bold">
                  {post.tag}
                </span>
              </div>

              {editing === post.id ? (
                <form onSubmit={saveEdit} className="space-y-3">
                  <input
                    type="text"
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                  />
                  <textarea
                    rows={3}
                    value={editForm.content}
                    onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm"
                  />
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-full text-xs font-bold">
                      Cancel
                    </button>
                    <button type="submit" className="px-5 py-2 rounded-full bg-[#0F766E] text-white text-xs font-bold">
                      Save
                    </button>
                  </div>
                </form>
              ) : (
                <div>
                  {post.title && (
                    <h3 className="font-display font-bold text-lg text-[#121c2a] dark:text-white">{post.title}</h3>
                  )}
                  <p className="text-sm text-[#3e4947] dark:text-slate-300 mt-1.5 leading-relaxed whitespace-pre-line">
                    {post.content}
                  </p>
                  {post.image_url && (
                    <img
                      src={post.image_url}
                      alt="Post attachment"
                      className="mt-3 rounded-2xl max-h-80 w-full object-cover border border-[#e2d6c6]/60 dark:border-slate-700"
                    />
                  )}
                </div>
              )}

              <div className="flex items-center gap-4 pt-2 border-t border-[#e2d6c6]/50 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleLike(post.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    post.liked_by_me
                      ? 'bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-300'
                      : 'bg-[#FFF9F2] dark:bg-slate-800 text-[#3e4947] dark:text-slate-300'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">favorite</span>
                  <span>{post.likes_count}</span>
                </button>
                <span className="text-xs text-[#3e4947] dark:text-slate-400">
                  {post.comments_count ?? (post.replies || []).length}{' '}
                  {(post.comments_count ?? (post.replies || []).length) === 1 ? 'comment' : 'comments'}
                </span>
                {post.is_owner && (
                  <div className="ml-auto flex gap-2">
                    <button type="button" onClick={() => openEdit(post)} className="text-xs font-bold text-[#0F766E] dark:text-[#7ed4d8]">
                      Edit
                    </button>
                    <button type="button" onClick={() => deletePost(post.id)} className="text-xs font-bold text-[#a7391e] dark:text-rose-300">
                      Delete
                    </button>
                  </div>
                )}
              </div>

              {(post.replies || []).length > 0 && (
                <div className="space-y-2 pl-3 sm:pl-4 border-l-2 border-[#0F766E]/25">
                  {post.replies.map((rep) => (
                    <div key={rep.id} className="text-xs bg-[#FFF9F2] dark:bg-slate-800/70 rounded-2xl p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={rep.author?.id ? `/profile/${rep.author.id}` : '/community'}
                            className="font-bold text-[#0F766E] dark:text-[#7ed4d8] mr-1.5 hover:underline"
                          >
                            {rep.author_name}
                          </Link>
                          <span className="text-[#121c2a] dark:text-slate-200">{rep.content}</span>
                        </div>
                        {rep.is_owner && (
                          <button
                            type="button"
                            onClick={() => deleteComment(post.id, rep.id)}
                            className="text-[10px] font-bold text-[#a7391e] dark:text-rose-300 shrink-0"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-[#3e4947]/70 dark:text-slate-500 mt-1">{timeAgo(rep.created_at)}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={(e) => handleReply(e, post.id)} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Write a comment..."
                  value={replyText[post.id] || ''}
                  onChange={(e) => setReplyText((prev) => ({ ...prev, [post.id]: e.target.value }))}
                  className="min-w-0 flex-1 px-4 py-2 rounded-full bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
                <button type="submit" className="shrink-0 px-4 py-2 rounded-full bg-[#0F766E] text-white text-xs font-bold">
                  Comment
                </button>
              </form>
            </article>
          );
        })}

        {hasMore && (
          <div className="text-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="px-6 py-2.5 rounded-full bg-white dark:bg-slate-800 border border-[#0F766E] text-[#0F766E] dark:text-[#7ed4d8] text-xs font-bold disabled:opacity-60"
            >
              {loadingMore ? 'Loading...' : 'Load more posts'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
