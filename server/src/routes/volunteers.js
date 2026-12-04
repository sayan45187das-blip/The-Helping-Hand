import { Router } from 'express';
import { sb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { fail, text, int } from '../lib/http.js';

const router = Router();
const enc = encodeURIComponent;
router.use(requireAuth);

async function attachUsers(rows) {
  if (!rows?.length) return rows || [];
  const ids = [...new Set(rows.map((v) => v.user_id).filter(Boolean))];
  if (!ids.length) return rows;

  const { data } = await sb(
    `users?select=id,name,avatar_url,avatar_initials,email,phone,department,course,semester&id=in.(${ids.join(',')})`
  );
  const byId = new Map((data || []).map((u) => [u.id, u]));
  return rows.map((v) => ({ ...v, user: byId.get(v.user_id) || null }));
}

router.get('/', async (req, res) => {
  try {
    const { department, semester, search } = req.query;
    let path = 'volunteers?select=*&order=helped_count.desc';

    if (department && department !== 'All') path += `&department=eq.${enc(String(department))}`;
    if (semester && semester !== 'All') path += `&semester=eq.${enc(String(semester))}`;
    if (search) {
      const term = text(search, 60).replace(/[(),*]/g, ' ').trim();
      if (term) {
        path += `&or=${enc(
          `(name.ilike.*${term}*,expertise.ilike.*${term}*,skills.ilike.*${term}*,department.ilike.*${term}*)`
        )}`;
      }
    }

    const { data, error } = await sb(path);
    if (error) throw new Error(error.message);

    const volunteers = await attachUsers(data || []);
    res.json({
      volunteers: volunteers.map((v) => ({
        ...v,
        is_mine: Number(v.user_id) === Number(req.user.id),
      })),
    });
  } catch (err) {
    fail(res, err, 'Failed to load volunteers.');
  }
});

router.get('/me', async (req, res) => {
  try {
    const { data, error } = await sb(
      `volunteers?select=*&user_id=eq.${Number(req.user.id)}`
    );
    if (error) throw new Error(error.message);
    res.json({ volunteer: data?.[0] || null });
  } catch (err) {
    fail(res, err, 'Failed to load your volunteer profile.');
  }
});

router.post('/', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const body = req.body || {};

    const { data: existing } = await sb(`volunteers?select=*&user_id=eq.${userId}`);
    if (existing?.length) {
      return res.status(409).json({ error: 'You are already registered as a volunteer.', volunteer: existing[0] });
    }

    const department = text(body.department, 80);
    const semester = text(body.semester, 40);
    const expertise = text(body.expertise || body.skills, 300);
    const availability = text(body.availability, 160);
    const description = text(body.description, 2000);

    if (!department || !expertise || !availability) {
      return res.status(400).json({ error: 'Department, areas of expertise and availability are required.' });
    }

    const { data: users } = await sb(
      `users?select=id,name,avatar_url,avatar_initials,email&id=eq.${userId}`
    );
    const user = users?.[0];

    const { data, error } = await sb('volunteers', {
      method: 'POST',
      body: {
        user_id: userId,
        name: user?.name || req.user.name,
        role: text(body.role, 80) || 'Student Volunteer',
        area: text(body.area, 80) || 'Campus-wide',
        skills: expertise,
        expertise,
        availability,
        department,
        semester,
        description,
        avatar_url: user?.avatar_url || '',
      },
    });
    if (error) throw new Error(error.message);

    res.status(201).json({ volunteer: { ...data[0], is_mine: true } });
  } catch (err) {
    fail(res, err, 'Failed to register as a volunteer.');
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = int(req.params.id, 0);
    const { data: rows, error } = await sb(`volunteers?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const volunteer = rows?.[0];
    if (!volunteer) return res.status(404).json({ error: 'Volunteer not found.' });
    if (Number(volunteer.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only update your own volunteer profile.' });
    }

    const body = req.body || {};
    const patch = { updated_at: new Date().toISOString() };

    if (body.department !== undefined) patch.department = text(body.department, 80);
    if (body.semester !== undefined) patch.semester = text(body.semester, 40);
    if (body.expertise !== undefined || body.skills !== undefined) {
      patch.expertise = text(body.expertise ?? body.skills, 300);
      patch.skills = patch.expertise;
    }
    if (body.availability !== undefined) patch.availability = text(body.availability, 160);
    if (body.description !== undefined) patch.description = text(body.description, 2000);
    if (body.role !== undefined) patch.role = text(body.role, 80);
    if (body.area !== undefined) patch.area = text(body.area, 80);

    const { data, error: patchError } = await sb(`volunteers?id=eq.${id}`, {
      method: 'PATCH',
      body: patch,
    });
    if (patchError) throw new Error(patchError.message);
    res.json({ volunteer: { ...data[0], is_mine: true } });
  } catch (err) {
    fail(res, err, 'Failed to update your volunteer profile.');
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = int(req.params.id, 0);
    const { data: rows, error } = await sb(`volunteers?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const volunteer = rows?.[0];
    if (!volunteer) return res.status(404).json({ error: 'Volunteer not found.' });
    if (Number(volunteer.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only remove your own volunteer registration.' });
    }

    const { error: deleteError } = await sb(`volunteers?id=eq.${id}`, { method: 'DELETE' });
    if (deleteError) throw new Error(deleteError.message);
    res.json({ deleted: true, id });
  } catch (err) {
    fail(res, err, 'Failed to remove the volunteer registration.');
  }
});

// "Contact volunteer": records a real help request addressed to that volunteer.
router.post('/:id/contact', async (req, res) => {
  try {
    const id = int(req.params.id, 0);
    const body = req.body || {};
    const message = text(body.message, 2000);
    if (!message) return res.status(400).json({ error: 'Write a short message for the volunteer.' });

    const { data: rows, error } = await sb(`volunteers?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const volunteer = rows?.[0];
    if (!volunteer) return res.status(404).json({ error: 'Volunteer not found.' });
    if (Number(volunteer.user_id) === Number(req.user.id)) {
      return res.status(400).json({ error: 'You cannot contact your own volunteer profile.' });
    }

    const { data, error: insertError } = await sb('help_requests', {
      method: 'POST',
      body: {
        user_id: Number(req.user.id),
        author_name: req.user.name,
        title: text(body.title, 140) || `Assistance request for ${volunteer.name}`,
        description: message,
        category: text(body.category, 60) || 'Academic Help',
        urgency: 'Normal',
        location: text(body.location, 160) || volunteer.area || 'Campus-wide',
        status: 'Pending',
        offers_count: 0,
      },
    });
    if (insertError) throw new Error(insertError.message);

    res.status(201).json({ request: data[0], volunteer: { id: volunteer.id, name: volunteer.name } });
  } catch (err) {
    fail(res, err, 'Failed to contact the volunteer.');
  }
});

export default router;
