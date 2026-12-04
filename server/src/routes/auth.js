import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { sb, SUPABASE_URL, SUPABASE_KEY } from '../db.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';

// Brute-force protection for credential endpoints.
const authLimiter = rateLimit({
  windowMs: 10 * 60_000,
  max: 12,
  message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
});

const router = Router();
const enc = encodeURIComponent;

// Ask Supabase who owns the access token (works with the public publishable key).
async function fetchSupabaseUser(accessToken) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) return null;
  return res.json();
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
}

function makeInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

async function findUserByEmail(email) {
  const { data, error } = await sb(`users?select=*&email=eq.${enc(email)}`);
  if (error) throw new Error(error.message);
  return data?.[0] || null;
}

async function createUser({ name, email, passwordHash, campus, major }) {
  const { data, error } = await sb('users', {
    method: 'POST',
    body: {
      name,
      email,
      password_hash: passwordHash,
      campus: campus?.trim() || 'Main University Campus',
      major: major?.trim() || 'Undergraduate Student',
      avatar_initials: makeInitials(name),
    },
  });
  if (error) throw new Error(error.message);
  const user = data[0];

  await sb('user_settings', { method: 'POST', body: { user_id: user.id, theme: 'light' } });
  await sb('chat_messages', {
    method: 'POST',
    body: {
      user_id: user.id,
      role: 'assistant',
      content: `Welcome to **The Helping Hand**, ${user.name}! I'm **Helping Hand AI**. Ask me anything about campus resources, finding a peer mentor, or posting a help request.`,
    },
  });

  return user;
}

async function signupHandler(req, res) {
  try {
    const { name, email, password, campus, major } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (await findUserByEmail(normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = await createUser({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash: bcrypt.hashSync(String(password), 10),
      campus,
      major,
    });

    const token = signToken(user);
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Failed to create account.' });
  }
}

router.post('/signup', authLimiter, signupHandler);
router.post('/register', authLimiter, signupHandler);

// JWTs are stateless; the client drops its token. This endpoint exists so clients
// have an explicit, auditable logout call.
router.post('/logout', requireAuth, (_req, res) => {
  res.json({ ok: true });
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await findUserByEmail(String(email).trim().toLowerCase());
    if (!user || !bcrypt.compareSync(String(password), user.password_hash || '')) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Failed to log in.' });
  }
});

// Exchange a Supabase session (Google sign-in) for an app session.
router.post('/supabase', authLimiter, async (req, res) => {
  try {
    const { accessToken, name, campus } = req.body || {};
    if (!accessToken) {
      return res.status(400).json({ error: 'Missing Supabase access token.' });
    }

    const supaUser = await fetchSupabaseUser(accessToken);
    if (!supaUser?.email) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }

    const email = String(supaUser.email).trim().toLowerCase();
    let user = await findUserByEmail(email);

    if (!user) {
      const metadata = supaUser.user_metadata || {};
      const displayName = String(
        name || metadata.full_name || metadata.name || email.split('@')[0]
      ).trim();

      user = await createUser({
        name: displayName,
        email,
        // Supabase owns the credential, so store an unusable local hash.
        passwordHash: bcrypt.hashSync(crypto.randomUUID(), 10),
        campus: String(campus || metadata.campus || 'Main University Campus').trim(),
        major: 'Undergraduate Student',
      });
    }

    const token = signToken(user);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Supabase auth exchange error:', err);
    res.status(500).json({ error: 'Failed to complete sign in.' });
  }
});

// Change password (also available at PUT /api/settings/password).
router.post('/change-password', requireAuth, authLimiter, async (req, res) => {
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
    if (!user || !user.password_hash || !bcrypt.compareSync(String(currentPassword), user.password_hash)) {
      return res.status(401).json({ error: 'Your current password is incorrect.' });
    }

    const { error: patchError } = await sb(`users?id=eq.${userId}`, {
      method: 'PATCH',
      body: {
        password_hash: bcrypt.hashSync(String(newPassword), 10),
        updated_at: new Date().toISOString(),
      },
    });
    if (patchError) throw new Error(patchError.message);
    res.json({ updated: true });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Failed to change your password.' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const { data: users, error } = await sb(
      `users?select=*&id=eq.${Number(req.user.id)}`
    );
    if (error) throw new Error(error.message);
    const user = users?.[0];
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { data: settings } = await sb(
      `user_settings?select=*&user_id=eq.${Number(req.user.id)}`
    );

    res.json({ user: sanitizeUser(user), settings: settings?.[0] || null });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ error: 'Failed to load your profile.' });
  }
});

export default router;
