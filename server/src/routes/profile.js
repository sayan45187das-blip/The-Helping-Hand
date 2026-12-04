import { Router } from 'express';
import { sb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { fail, text, int } from '../lib/http.js';
import { rawMultipart, readBody, saveUpload, removeUpload, UploadError } from '../lib/upload.js';

const router = Router();
router.use(requireAuth);

function makeInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const PROFILE_FIELDS = [
  'id', 'name', 'email', 'phone', 'department', 'course', 'semester', 'college',
  'avatar_url', 'avatar_initials', 'campus', 'major', 'year', 'bio',
  'skills_offered', 'skills_needed', 'volunteer_hours', 'created_at',
].join(',');

async function loadProfile(userId) {
  const [userRes, myRequestsRes, resourcesRes, postsRes, volunteerRes, bookmarksRes] =
    await Promise.all([
      sb(`users?select=${PROFILE_FIELDS}&id=eq.${userId}`),
      sb(`help_requests?select=*&user_id=eq.${userId}&order=created_at.desc`),
      sb(`resources?select=*&user_id=eq.${userId}&order=created_at.desc`),
      sb(`community_posts?select=*&user_id=eq.${userId}&order=created_at.desc`),
      sb(`volunteers?select=*&user_id=eq.${userId}`),
      sb(`resource_bookmarks?select=resource_id&user_id=eq.${userId}`),
    ]);

  if (userRes.error) throw new Error(userRes.error.message);
  const user = userRes.data?.[0];
  if (!user) {
    const err = new Error('User not found.');
    err.status = 404;
    throw err;
  }

  const myRequestIds = (myRequestsRes.data || []).map((r) => r.id);
  const [receivedRes, respondedRes] = await Promise.all([
    myRequestIds.length
      ? sb(`help_offers?select=*&request_id=in.(${myRequestIds.join(',')})&order=created_at.desc`)
      : Promise.resolve({ data: [] }),
    sb(`help_offers?select=*&user_id=eq.${userId}&order=created_at.desc`),
  ]);

  const respondedIds = [...new Set((respondedRes.data || []).map((o) => o.request_id))];
  const respondedRequestsRes = respondedIds.length
    ? await sb(`help_requests?select=*&id=in.(${respondedIds.join(',')})&order=created_at.desc`)
    : { data: [] };

  const bookmarkedIds = (bookmarksRes.data || []).map((b) => b.resource_id);
  const bookmarkedResourcesRes = bookmarkedIds.length
    ? await sb(`resources?select=*&id=in.(${bookmarkedIds.join(',')})&order=created_at.desc`)
    : { data: [] };

  return {
    user,
    stats: {
      requests: (myRequestsRes.data || []).length,
      responsesReceived: (receivedRes.data || []).length,
      requestsResponded: (respondedRes.data || []).length,
      resources: (resourcesRes.data || []).length,
      posts: (postsRes.data || []).length,
    },
    myRequests: myRequestsRes.data || [],
    receivedResponses: receivedRes.data || [],
    respondedRequests: respondedRequestsRes.data || [],
    volunteer: volunteerRes.data?.[0] || null,
    resources: resourcesRes.data || [],
    posts: postsRes.data || [],
    bookmarkedResources: bookmarkedResourcesRes.data || [],
  };
}

async function getProfile(req, res) {
  try {
    res.json(await loadProfile(Number(req.user.id)));
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) return fail(res, err, 'Failed to load your profile.');
    res.status(status).json({ error: err.message });
  }
}

async function updateProfile(req, res) {
  try {
    const userId = Number(req.user.id);
    const body = req.body || {};

    const name = body.name !== undefined ? text(body.name, 120) : undefined;
    if (name !== undefined && !name) {
      return res.status(400).json({ error: 'Name cannot be empty.' });
    }

    const patch = { updated_at: new Date().toISOString() };
    if (name !== undefined) {
      patch.name = name;
      patch.avatar_initials = makeInitials(name);
    }
    for (const [field, max] of [
      ['phone', 40], ['department', 120], ['course', 120], ['semester', 40],
      ['college', 160], ['campus', 160], ['major', 120], ['year', 40],
      ['bio', 2000], ['skills_offered', 500], ['skills_needed', 500],
    ]) {
      if (body[field] !== undefined) patch[field] = text(body[field], max);
    }

    const { data, error } = await sb(`users?id=eq.${userId}`, { method: 'PATCH', body: patch });
    if (error) throw new Error(error.message);

    const safe = { ...data[0] };
    delete safe.password_hash;
    res.json({ user: safe });
  } catch (err) {
    fail(res, err, 'Failed to save your profile.');
  }
}

async function updatePhoto(req, res) {
  try {
    const userId = Number(req.user.id);
    const file = req.files?.photo || req.files?.avatar || req.files?.image;
    if (!file) return res.status(400).json({ error: 'Choose an image file to upload.' });

    let stored;
    try {
      stored = saveUpload(file, 'image');
    } catch (err) {
      if (err instanceof UploadError) return res.status(err.status).json({ error: err.message });
      throw err;
    }

    const { data: previous } = await sb(`users?select=avatar_url&id=eq.${userId}`);

    const { data, error } = await sb(`users?id=eq.${userId}`, {
      method: 'PATCH',
      body: { avatar_url: stored.url, updated_at: new Date().toISOString() },
    });
    if (error) throw new Error(error.message);

    const old = previous?.[0]?.avatar_url;
    if (old?.startsWith('/uploads/')) {
      removeUpload(old);
    }

    const safe = { ...data[0] };
    delete safe.password_hash;
    res.json({ user: safe, avatar_url: stored.url });
  } catch (err) {
    fail(res, err, 'Failed to upload your profile picture.');
  }
}

// Public view of another student's profile. Shows the details they entered; never exposes the password hash.
const PUBLIC_USER_FIELDS = [
  'id', 'name', 'email', 'phone', 'avatar_url', 'avatar_initials', 'campus',
  'major', 'year', 'college', 'department', 'course', 'semester', 'bio',
  'skills_offered', 'skills_needed', 'volunteer_hours', 'created_at',
].join(',');

async function getPublicProfile(req, res) {
  try {
    const userId = int(req.params.id, 0);
    if (!userId) return res.status(400).json({ error: 'Invalid profile id.' });

    const { data: users, error } = await sb(`users?select=${PUBLIC_USER_FIELDS}&id=eq.${userId}`);
    if (error) throw new Error(error.message);
    const user = users?.[0];
    if (!user) return res.status(404).json({ error: 'That student profile does not exist.' });

    const [volRes, reqRes, offerRes, resRes, postRes] = await Promise.all([
      sb(`volunteers?select=*&user_id=eq.${userId}`),
      sb(
        `help_requests?select=id,title,category,status,urgency,location,offers_count,created_at&user_id=eq.${userId}&order=created_at.desc`
      ),
      sb(`help_offers?select=id,request_id,created_at&user_id=eq.${userId}&order=created_at.desc`),
      sb(
        `resources?select=id,title,subject,type,format,downloads,created_at&user_id=eq.${userId}&order=created_at.desc`
      ),
      sb(
        `community_posts?select=id,title,content,tag,likes_count,created_at&user_id=eq.${userId}&order=created_at.desc`
      ),
    ]);

    // A failed PostgREST select used to be swallowed and returned an empty list,
    // which is why a student's posts could vanish from their public profile.
    for (const result of [volRes, reqRes, offerRes, resRes, postRes]) {
      if (result?.error) throw new Error(result.error.message);
    }

    const volunteer = volRes.data?.[0] || null;
    const requests = reqRes.data || [];
    const offers = offerRes.data || [];
    const resources = resRes.data || [];
    const posts = postRes.data || [];

    // community_posts has no comment counter column; count the replies instead.
    const postIds = posts.map((p) => p.id);
    const { data: replyRows, error: replyError } = postIds.length
      ? await sb(`community_replies?select=post_id&post_id=in.(${postIds.join(',')})`)
      : { data: [] };
    if (replyError) throw new Error(replyError.message);

    const commentCounts = new Map();
    for (const row of replyRows || []) {
      commentCounts.set(row.post_id, (commentCounts.get(row.post_id) || 0) + 1);
    }
    const postsWithCounts = posts.map((p) => ({ ...p, comments_count: commentCounts.get(p.id) || 0 }));

    res.json({
      user,
      is_me: Number(req.user.id) === userId,
      volunteer,
      stats: {
        requests: requests.length,
        responsesGiven: offers.length,
        resources: resources.length,
        posts: posts.length,
        volunteerHours: Number(user.volunteer_hours) || 0,
      },
      recentRequests: requests.slice(0, 5),
      recentPosts: postsWithCounts.slice(0, 4),
      recentResources: resources.slice(0, 4),
    });
  } catch (err) {
    fail(res, err, 'Failed to load that student profile.');
  }
}

router.get('/me', getProfile);
router.get('/:id', getPublicProfile);
router.get('/', getProfile);
router.put('/me', updateProfile);
router.put('/', updateProfile);
router.post('/me/photo', rawMultipart, readBody, updatePhoto);
router.post('/photo', rawMultipart, readBody, updatePhoto);

export default router;
