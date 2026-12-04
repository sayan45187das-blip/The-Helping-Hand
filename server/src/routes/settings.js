import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { sb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { fail, text, isEmail } from '../lib/http.js';

const router = Router();
router.use(requireAuth);

const ACCOUNT_FIELDS = [
  'id', 'name', 'email', 'phone', 'department', 'course', 'semester', 'college',
  'avatar_url', 'avatar_initials', 'campus', 'major', 'year', 'bio',
].join(',');

async function getAccount(userId) {
  const [{ data: users }, { data: settings }] = await Promise.all([
    sb(`users?select=${ACCOUNT_FIELDS}&id=eq.${userId}`),
    sb(`user_settings?select=theme&user_id=eq.${userId}`),
  ]);
  return {
    user: users?.[0] || null,
    theme: settings?.[0]?.theme || 'light',
    has_password: Boolean(users?.[0]),
  };
}

router.get('/', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const account = await getAccount(userId);

    let settings = { user_id: userId, theme: account.theme };
    if (!(await sb(`user_settings?select=user_id&user_id=eq.${userId}`)).data?.length) {
      const created = await sb('user_settings', { method: 'POST', body: { user_id: userId, theme: 'light' } });
      if (created.data?.[0]) settings = created.data[0];
    } else {
      const { data } = await sb(`user_settings?select=*&user_id=eq.${userId}`);
      if (data?.[0]) settings = data[0];
    }

    res.json({
      settings: { theme: settings.theme === 'dark' ? 'dark' : 'light' },
      account: account.user,
    });
  } catch (err) {
    fail(res, err, 'Failed to load your settings.');
  }
});

// Appearance only — notification and privacy preferences are intentionally not implemented.
router.put('/', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const theme = req.body?.theme === 'dark' ? 'dark' : 'light';

    const { data, error } = await sb('user_settings?on_conflict=user_id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates',
      body: { user_id: userId, theme },
    });
    if (error) throw new Error(error.message);
    res.json({ settings: { theme: data[0].theme } });
  } catch (err) {
    fail(res, err, 'Failed to save your preferences.');
  }
});

router.put('/account', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const body = req.body || {};
    const patch = { updated_at: new Date().toISOString() };

    if (body.name !== undefined) {
      const name = text(body.name, 120);
      if (!name) return res.status(400).json({ error: 'Name cannot be empty.' });
      patch.name = name;
    }

    if (body.email !== undefined) {
      const email = text(body.email, 160).toLowerCase();
      if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });

      const { data: current } = await sb(`users?select=email&id=eq.${userId}`);
      if (current?.[0]?.email !== email) {
        const { data: taken } = await sb(`users?select=id&email=eq.${encodeURIComponent(email)}`);
        if (taken?.length) return res.status(409).json({ error: 'That email is already registered.' });
        patch.email = email;
      }
    }

    for (const [field, max] of [
      ['phone', 40], ['department', 120], ['course', 120], ['semester', 40],
      ['college', 160], ['campus', 160], ['major', 120], ['year', 40], ['bio', 2000],
    ]) {
      if (body[field] !== undefined) patch[field] = text(body[field], max);
    }

    const { data, error } = await sb(`users?id=eq.${userId}`, { method: 'PATCH', body: patch });
    if (error) throw new Error(error.message);

    const safe = { ...data[0] };
    delete safe.password_hash;
    res.json({ account: safe });
  } catch (err) {
    fail(res, err, 'Failed to update your account.');
  }
});

router.post('/password', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required.' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }

    const { data: users, error } = await sb(`users?select=id,password_hash&id=eq.${userId}`);
    if (error) throw new Error(error.message);
    const user = users?.[0];
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (!user.password_hash || !bcrypt.compareSync(String(currentPassword), user.password_hash)) {
      return res.status(401).json({ error: 'Your current password is incorrect.' });
    }

    const hash = bcrypt.hashSync(String(newPassword), 10);
    const { error: patchError } = await sb(`users?id=eq.${userId}`, {
      method: 'PATCH',
      body: { password_hash: hash, updated_at: new Date().toISOString() },
    });
    if (patchError) throw new Error(patchError.message);

    res.json({ updated: true });
  } catch (err) {
    fail(res, err, 'Failed to change your password.');
  }
});

router.delete('/account', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const password = String(req.body?.password || '');
    if (!password) return res.status(400).json({ error: 'Enter your password to delete the account.' });

    const { data: users } = await sb(`users?select=id,password_hash&id=eq.${userId}`);
    const user = users?.[0];
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (!user.password_hash || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Password is incorrect.' });
    }

    const { error } = await sb(`users?id=eq.${userId}`, { method: 'DELETE' });
    if (error) throw new Error(error.message);
    res.json({ deleted: true });
  } catch (err) {
    fail(res, err, 'Failed to delete the account.');
  }
});

export default router;
