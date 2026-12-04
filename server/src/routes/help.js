import { Router } from 'express';
import { sb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { fail, text, int } from '../lib/http.js';

const router = Router();
export const legacyRouter = Router();
const enc = encodeURIComponent;

router.use(requireAuth);
legacyRouter.use(requireAuth);

export const HELP_CATEGORIES = ['Tech Support', 'PG & Hostel', 'Daily Needs', 'Academic Help'];
export const HELP_STATUSES = ['Pending', 'Accepted', 'Completed', 'Cancelled'];

function normalizeCategory(value) {
  const raw = text(value, 60);
  if (raw.toLowerCase() === 'academic') return 'Academic Help';
  const match = HELP_CATEGORIES.find((c) => c.toLowerCase() === raw.toLowerCase());
  return match || raw;
}

function normalizeStatus(value) {
  const raw = text(value, 30);
  if (raw === 'Open') return 'Pending';
  if (raw === 'Resolved' || raw === 'Done') return 'Completed';
  const match = HELP_STATUSES.find((s) => s.toLowerCase() === raw.toLowerCase());
  return match || null;
}

async function attachAuthors(rows) {
  if (!rows?.length) return rows || [];
  const ids = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];
  if (!ids.length) return rows;

  const { data } = await sb(
    `users?select=id,name,avatar_url,avatar_initials,department,course,semester&id=in.(${ids.join(',')})`
  );
  const byId = new Map((data || []).map((u) => [u.id, u]));

  return rows.map((row) => ({
    ...row,
    author: byId.get(row.user_id) || null,
    author_avatar: byId.get(row.user_id)?.avatar_url || '',
  }));
}

function categoryFilter(category) {
  if (!category || category === 'All') return '';
  const normalized = normalizeCategory(category);
  if (normalized === 'Academic Help') {
    return `&or=${enc('(category.eq.Academic Help,category.eq.Academic)')}`;
  }
  return `&category=eq.${enc(normalized)}`;
}

async function requireOwner(req, res, requestId) {
  const { data, error } = await sb(`help_requests?select=*&id=eq.${requestId}`);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) {
    res.status(404).json({ error: 'Help request not found.' });
    return null;
  }
  if (Number(row.user_id) !== Number(req.user.id)) {
    res.status(403).json({ error: 'Only the student who posted this request can change it.' });
    return null;
  }
  return row;
}

export async function listRequests(req, res) {
  try {
    const { category, status, search, mine, limit, offset } = req.query;
    const pageSize = Math.min(Math.max(int(limit, 50), 1), 100);
    const start = Math.max(int(offset, 0), 0);

    let path = `help_requests?select=*&order=created_at.desc&limit=${pageSize}&offset=${start}`;
    path += categoryFilter(category);
    if (status && status !== 'All') {
      const normalized = normalizeStatus(status);
      if (normalized) path += `&status=eq.${enc(normalized)}`;
    }
    if (mine === 'true') path += `&user_id=eq.${Number(req.user.id)}`;
    if (search) {
      const term = text(search, 80).replace(/[(),*]/g, ' ').trim();
      if (term) {
        path += `&or=${enc(
          `(title.ilike.*${term}*,description.ilike.*${term}*,location.ilike.*${term}*)`
        )}`;
      }
    }

    const { data, error } = await sb(path);
    if (error) throw new Error(error.message);

    const withAuthors = await attachAuthors(data || []);
    const ids = withAuthors.map((r) => r.id);
    let responded = new Set();

    if (ids.length) {
      const { data: offers } = await sb(
        `help_offers?select=request_id&user_id=eq.${Number(req.user.id)}&request_id=in.(${ids.join(',')})`
      );
      responded = new Set((offers || []).map((o) => o.request_id));
    }

    res.json({
      requests: withAuthors.map((r) => ({
        ...r,
        is_owner: Number(r.user_id) === Number(req.user.id),
        has_responded: responded.has(r.id),
      })),
    });
  } catch (err) {
    fail(res, err, 'Failed to load help requests.');
  }
}

export async function createRequest(req, res) {
  try {
    const body = { ...(req.fields || {}), ...(req.body && !Buffer.isBuffer(req.body) ? req.body : {}) };
    const title = text(body.title, 140);
    const description = text(body.description, 4000);
    const category = normalizeCategory(body.category);

    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description are required.' });
    }
    if (!HELP_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: `Category must be one of: ${HELP_CATEGORIES.join(', ')}.` });
    }

    const { data, error } = await sb('help_requests', {
      method: 'POST',
      body: {
        user_id: Number(req.user.id),
        author_name: req.user.name,
        title,
        description,
        category,
        urgency: body.urgency === 'Urgent' ? 'Urgent' : 'Normal',
        location: text(body.location, 160),
        status: 'Pending',
        offers_count: 0,
      },
    });
    if (error) throw new Error(error.message);

    res.status(201).json({ request: { ...data[0], is_owner: true, has_responded: false } });
  } catch (err) {
    fail(res, err, 'Failed to create the help request.');
  }
}

export async function getRequest(req, res) {
  try {
    const id = int(req.params.id, 0);
    const { data, error } = await sb(`help_requests?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const row = data?.[0];
    if (!row) return res.status(404).json({ error: 'Help request not found.' });

    const [enriched] = await attachAuthors([row]);
    res.json({ request: { ...enriched, is_owner: Number(row.user_id) === Number(req.user.id) } });
  } catch (err) {
    fail(res, err, 'Failed to load the help request.');
  }
}

export async function updateRequest(req, res) {
  try {
    const id = int(req.params.id, 0);
    const existing = await requireOwner(req, res, id);
    if (!existing) return;

    const body = { ...(req.fields || {}), ...(req.body && !Buffer.isBuffer(req.body) ? req.body : {}) };
    const patch = { updated_at: new Date().toISOString() };

    if (body.title !== undefined) {
      const title = text(body.title, 140);
      if (!title) return res.status(400).json({ error: 'Title cannot be empty.' });
      patch.title = title;
    }
    if (body.description !== undefined) {
      const description = text(body.description, 4000);
      if (!description) return res.status(400).json({ error: 'Description cannot be empty.' });
      patch.description = description;
    }
    if (body.category !== undefined) {
      const category = normalizeCategory(body.category);
      if (!HELP_CATEGORIES.includes(category)) {
        return res.status(400).json({ error: `Category must be one of: ${HELP_CATEGORIES.join(', ')}.` });
      }
      patch.category = category;
    }
    if (body.urgency !== undefined) patch.urgency = body.urgency === 'Urgent' ? 'Urgent' : 'Normal';
    if (body.location !== undefined) patch.location = text(body.location, 160);
    if (body.status !== undefined) {
      const status = normalizeStatus(body.status);
      if (!status) return res.status(400).json({ error: 'Invalid status.' });
      patch.status = status;
    }

    const { data, error } = await sb(`help_requests?id=eq.${id}`, { method: 'PATCH', body: patch });
    if (error) throw new Error(error.message);
    res.json({ request: { ...data[0], is_owner: true } });
  } catch (err) {
    fail(res, err, 'Failed to update the help request.');
  }
}

export async function deleteRequest(req, res) {
  try {
    const id = int(req.params.id, 0);
    const existing = await requireOwner(req, res, id);
    if (!existing) return;

    const { error } = await sb(`help_requests?id=eq.${id}`, { method: 'DELETE' });
    if (error) throw new Error(error.message);
    res.json({ deleted: true, id });
  } catch (err) {
    fail(res, err, 'Failed to delete the help request.');
  }
}

export async function respondToRequest(req, res) {
  try {
    const requestId = int(req.params.id, 0);
    const body = { ...(req.fields || {}), ...(req.body && !Buffer.isBuffer(req.body) ? req.body : {}) };
    const message = text(body.message, 2000);
    if (!message) return res.status(400).json({ error: 'Please include a short message with your response.' });

    const { data: rows, error } = await sb(`help_requests?select=id,user_id,offers_count&id=eq.${requestId}`);
    if (error) throw new Error(error.message);
    const helpRequest = rows?.[0];
    if (!helpRequest) return res.status(404).json({ error: 'Help request not found.' });
    if (Number(helpRequest.user_id) === Number(req.user.id)) {
      return res.status(400).json({ error: 'You cannot respond to your own help request.' });
    }

    const { data: existing } = await sb(
      `help_offers?select=id&request_id=eq.${requestId}&user_id=eq.${Number(req.user.id)}`
    );
    if (existing?.length) {
      return res.status(409).json({ error: 'You have already responded to this request.' });
    }

    const { data: userRows } = await sb(
      `users?select=id,name,avatar_url,avatar_initials,department,course,semester,email,phone&id=eq.${Number(req.user.id)}`
    );

    const inserted = await sb('help_offers', {
      method: 'POST',
      body: {
        request_id: requestId,
        user_id: Number(req.user.id),
        helper_name: req.user.name,
        message,
      },
    });
    if (inserted.error) {
      if (String(inserted.error.code) === '23505') {
        return res.status(409).json({ error: 'You have already responded to this request.' });
      }
      throw new Error(inserted.error.message);
    }

    const updated = await sb(`help_requests?id=eq.${requestId}`, {
      method: 'PATCH',
      body: { offers_count: (helpRequest.offers_count || 0) + 1, updated_at: new Date().toISOString() },
    });
    if (updated.error) throw new Error(updated.error.message);

    res.status(201).json({
      response: { ...inserted.data[0], helper: userRows?.[0] || null },
      request: updated.data[0],
    });
  } catch (err) {
    fail(res, err, 'Failed to send your response.');
  }
}

export async function listResponses(req, res) {
  try {
    const requestId = int(req.params.id, 0);
    const { data: rows, error } = await sb(`help_requests?select=id,user_id,title&id=eq.${requestId}`);
    if (error) throw new Error(error.message);
    const helpRequest = rows?.[0];
    if (!helpRequest) return res.status(404).json({ error: 'Help request not found.' });

    const isOwner = Number(helpRequest.user_id) === Number(req.user.id);

    const [{ data: offers }, { data: users }] = await Promise.all([
      sb(`help_offers?select=*&request_id=eq.${requestId}&order=created_at.asc`),
      sb('users?select=id,name,email,phone,avatar_url,avatar_initials,department,course,semester'),
    ]);

    const byId = new Map((users || []).map((u) => [u.id, u]));
    const mine = (offers || []).filter((o) => Number(o.user_id) === Number(req.user.id));

    if (!isOwner && mine.length === 0) {
      return res.status(403).json({ error: 'Only the request owner can see who responded.' });
    }

    const visible = isOwner ? offers || [] : mine;

    res.json({
      is_owner: isOwner,
      responses: visible.map((o) => ({ ...o, helper: byId.get(o.user_id) || null })),
    });
  } catch (err) {
    fail(res, err, 'Failed to load responses.');
  }
}

export async function setRequestStatus(req, res) {
  try {
    const id = int(req.params.id, 0);
    const existing = await requireOwner(req, res, id);
    if (!existing) return;

    const body = { ...(req.fields || {}), ...(req.body && !Buffer.isBuffer(req.body) ? req.body : {}) };
    const status = normalizeStatus(body.status);
    if (!status) return res.status(400).json({ error: `Status must be one of: ${HELP_STATUSES.join(', ')}.` });

    const { data, error } = await sb(`help_requests?id=eq.${id}`, {
      method: 'PATCH',
      body: { status, updated_at: new Date().toISOString() },
    });
    if (error) throw new Error(error.message);
    res.json({ request: data[0] });
  } catch (err) {
    fail(res, err, 'Failed to update the status.');
  }
}

// --- canonical routes: /api/help/requests -------------------------------
router.get('/requests', listRequests);
router.post('/requests', createRequest);
router.get('/requests/:id', getRequest);
router.put('/requests/:id', updateRequest);
router.delete('/requests/:id', deleteRequest);
router.post('/requests/:id/respond', respondToRequest);
router.get('/requests/:id/responses', listResponses);
router.patch('/requests/:id/status', setRequestStatus);
router.put('/requests/:id/status', setRequestStatus);

// --- legacy routes: /api/help-requests ----------------------------------
legacyRouter.get('/', listRequests);
legacyRouter.post('/', createRequest);
legacyRouter.get('/:id', getRequest);
legacyRouter.put('/:id', updateRequest);
legacyRouter.delete('/:id', deleteRequest);
legacyRouter.post('/:id/offer', respondToRequest);
legacyRouter.post('/:id/respond', respondToRequest);
legacyRouter.get('/:id/responses', listResponses);
legacyRouter.patch('/:id/status', setRequestStatus);

export default router;
