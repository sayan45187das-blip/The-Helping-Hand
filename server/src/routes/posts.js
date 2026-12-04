import { Router } from 'express';
import { sb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { fail, text, int } from '../lib/http.js';
import { rawMultipart, readBody, saveUpload, removeUpload, UploadError } from '../lib/upload.js';

const router = Router();
const commentsRouter = Router();
const enc = encodeURIComponent;

router.use(requireAuth);
commentsRouter.use(requireAuth);

async function attachAuthors(posts) {
  if (!posts?.length) return posts || [];
  const ids = [...new Set(posts.map((p) => p.user_id).filter(Boolean))];
  const { data } = await sb(
    `users?select=id,name,avatar_url,avatar_initials,department,course,semester&id=in.(${ids.join(',')})`
  );
  const byId = new Map((data || []).map((u) => [u.id, u]));
  return posts.map((p) => ({ ...p, author: byId.get(p.user_id) || null }));
}

async function decorate(userId, posts) {
  if (!posts.length) return [];
  const ids = posts.map((p) => p.id);

  const [likesRes, commentsRes, commentAuthors] = await Promise.all([
    sb(`community_likes?select=post_id&user_id=eq.${userId}&post_id=in.(${ids.join(',')})`),
    sb(`community_replies?select=*&post_id=in.(${ids.join(',')})&order=created_at.asc`),
    sb('users?select=id,name,avatar_url,avatar_initials'),
  ]);

  const liked = new Set((likesRes.data || []).map((l) => l.post_id));
  const replies = commentsRes.data || [];
  const users = new Map((commentAuthors.data || []).map((u) => [u.id, u]));

  return posts.map((post) => {
    const postReplies = replies
      .filter((r) => r.post_id === post.id)
      .map((r) => ({
        ...r,
        author: users.get(r.user_id) || null,
        is_owner: Number(r.user_id) === Number(userId),
      }));

    return {
      ...post,
      liked_by_me: liked.has(post.id) ? 1 : 0,
      comments_count: postReplies.length,
      replies: postReplies,
      is_owner: Number(post.user_id) === Number(userId),
    };
  });
}

router.get('/', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const { tag, limit, offset } = req.query;
    const pageSize = Math.min(Math.max(int(limit, 10), 1), 50);
    const start = Math.max(int(offset, 0), 0);

    let path = `community_posts?select=*&order=created_at.desc&limit=${pageSize + 1}&offset=${start}`;
    if (tag && tag !== 'All') path += `&tag=eq.${enc(String(tag))}`;

    const { data, error } = await sb(path);
    if (error) throw new Error(error.message);

    const rows = data || [];
    const hasMore = rows.length > pageSize;
    const page = rows.slice(0, pageSize);

    const posts = await decorate(userId, await attachAuthors(page));
    res.json({ posts, hasMore, nextOffset: start + page.length });
  } catch (err) {
    fail(res, err, 'Failed to load the community feed.');
  }
});

router.post('/', rawMultipart, readBody, async (req, res) => {
  try {
    const body = req.fields || {};
    const title = text(body.title, 180);
    const content = text(body.content, 5000);
    if (!content) return res.status(400).json({ error: 'Post content cannot be empty.' });

    const image = req.files?.image || req.files?.photo;
    let imageUrl = text(body.image_url, 500);

    if (image) {
      try {
        const stored = saveUpload(image, 'image');
        imageUrl = stored.url;
      } catch (err) {
        if (err instanceof UploadError) return res.status(err.status).json({ error: err.message });
        throw err;
      }
    }

    const { data, error } = await sb('community_posts', {
      method: 'POST',
      body: {
        user_id: Number(req.user.id),
        author_name: req.user.name,
        author_role: 'Student',
        tag: text(body.tag, 40) || 'Noticeboard',
        title,
        content,
        image_url: imageUrl,
      },
    });
    if (error) throw new Error(error.message);

    res.status(201).json({
      post: { ...data[0], liked_by_me: 0, comments_count: 0, replies: [], is_owner: true },
    });
  } catch (err) {
    fail(res, err, 'Failed to publish the post.');
  }
});

router.put('/:id', rawMultipart, readBody, async (req, res) => {
  try {
    const id = int(req.params.id, 0);
    const { data: rows, error } = await sb(`community_posts?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const post = rows?.[0];
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    if (Number(post.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only edit your own posts.' });
    }

    const body = req.fields || {};
    const patch = { updated_at: new Date().toISOString() };
    if (body.title !== undefined) patch.title = text(body.title, 180);
    if (body.content !== undefined) {
      const content = text(body.content, 5000);
      if (!content) return res.status(400).json({ error: 'Post content cannot be empty.' });
      patch.content = content;
    }
    if (body.tag !== undefined) patch.tag = text(body.tag, 40) || 'Noticeboard';

    const image = req.files?.image || req.files?.photo;
    if (image) {
      try {
        patch.image_url = saveUpload(image, 'image').url;
      } catch (err) {
        if (err instanceof UploadError) return res.status(err.status).json({ error: err.message });
        throw err;
      }
    } else if (body.image_url !== undefined) {
      patch.image_url = text(body.image_url, 500);
    }

    const { data, error: patchError } = await sb(`community_posts?id=eq.${id}`, {
      method: 'PATCH',
      body: patch,
    });
    if (patchError) throw new Error(patchError.message);
    res.json({ post: { ...data[0], is_owner: true } });
  } catch (err) {
    fail(res, err, 'Failed to update the post.');
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = int(req.params.id, 0);
    const { data: rows, error } = await sb(`community_posts?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const post = rows?.[0];
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    if (Number(post.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only delete your own posts.' });
    }

    const { error: deleteError } = await sb(`community_posts?id=eq.${id}`, { method: 'DELETE' });
    if (deleteError) throw new Error(deleteError.message);
    if (post.image_url?.startsWith('/uploads/')) {
      removeUpload(post.image_url);
    }

    res.json({ deleted: true, id });
  } catch (err) {
    fail(res, err, 'Failed to delete the post.');
  }
});

router.post('/:id/like', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const postId = int(req.params.id, 0);

    const [postRes, likeRes] = await Promise.all([
      sb(`community_posts?select=likes_count&id=eq.${postId}`),
      sb(`community_likes?select=post_id&user_id=eq.${userId}&post_id=eq.${postId}`),
    ]);
    if (postRes.error) throw new Error(postRes.error.message);
    const post = postRes.data?.[0];
    if (!post) return res.status(404).json({ error: 'Post not found.' });

    const alreadyLiked = Boolean(likeRes.data?.length);
    let nextCount = post.likes_count || 0;

    if (alreadyLiked) {
      const removed = await sb(`community_likes?user_id=eq.${userId}&post_id=eq.${postId}`, {
        method: 'DELETE',
      });
      if (removed.error) throw new Error(removed.error.message);
      nextCount = Math.max(0, nextCount - 1);
    } else {
      const added = await sb('community_likes', {
        method: 'POST',
        body: { user_id: userId, post_id: postId },
      });
      if (added.error) {
        // Unique primary key means a duplicate like can never be stored.
        if (String(added.error.code) === '23505') {
          return res.json({ liked: true, likes_count: nextCount });
        }
        throw new Error(added.error.message);
      }
      nextCount += 1;
    }

    const updated = await sb(`community_posts?id=eq.${postId}`, {
      method: 'PATCH',
      body: { likes_count: nextCount },
    });
    if (updated.error) throw new Error(updated.error.message);

    res.json({ liked: !alreadyLiked, likes_count: nextCount });
  } catch (err) {
    fail(res, err, 'Failed to update the like.');
  }
});

router.get('/:id/comments', async (req, res) => {
  try {
    const postId = int(req.params.id, 0);
    const userId = Number(req.user.id);
    const [commentsRes, usersRes] = await Promise.all([
      sb(`community_replies?select=*&post_id=eq.${postId}&order=created_at.asc`),
      sb('users?select=id,name,avatar_url,avatar_initials'),
    ]);
    if (commentsRes.error) throw new Error(commentsRes.error.message);

    const users = new Map((usersRes.data || []).map((u) => [u.id, u]));
    res.json({
      comments: (commentsRes.data || []).map((c) => ({
        ...c,
        author: users.get(c.user_id) || null,
        is_owner: Number(c.user_id) === userId,
      })),
    });
  } catch (err) {
    fail(res, err, 'Failed to load comments.');
  }
});

async function createComment(req, res) {
  try {
    const postId = int(req.params.id, 0);
    const body = req.body || {};
    const content = text(body.content, 2000);
    if (!content) return res.status(400).json({ error: 'Comment cannot be empty.' });

    const { data: postRows, error } = await sb(`community_posts?select=id&id=eq.${postId}`);
    if (error) throw new Error(error.message);
    if (!postRows?.length) return res.status(404).json({ error: 'Post not found.' });

    const inserted = await sb('community_replies', {
      method: 'POST',
      body: {
        post_id: postId,
        user_id: Number(req.user.id),
        author_name: req.user.name,
        content,
      },
    });
    if (inserted.error) throw new Error(inserted.error.message);
    res.status(201).json({ comment: { ...inserted.data[0], is_owner: true } });
  } catch (err) {
    fail(res, err, 'Failed to post the comment.');
  }
}

router.post('/:id/comments', createComment);
// Legacy endpoint used by the earlier community page.
router.post('/:id/reply', createComment);

commentsRouter.delete('/:id', async (req, res) => {
  try {
    const id = int(req.params.id, 0);
    const { data: rows, error } = await sb(`community_replies?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const comment = rows?.[0];
    if (!comment) return res.status(404).json({ error: 'Comment not found.' });
    if (Number(comment.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only delete your own comments.' });
    }

    const { error: deleteError } = await sb(`community_replies?id=eq.${id}`, { method: 'DELETE' });
    if (deleteError) throw new Error(deleteError.message);
    res.json({ deleted: true, id });
  } catch (err) {
    fail(res, err, 'Failed to delete the comment.');
  }
});

export { commentsRouter };
export default router;
