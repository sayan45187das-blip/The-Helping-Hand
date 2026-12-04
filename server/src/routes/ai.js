import { Router } from 'express';
import { sb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { chatCompletion, isAiConfigured, AI_SYSTEM_PROMPT, AiError } from '../lib/ai.js';
import { fail, text, int } from '../lib/http.js';

const router = Router();
const enc = encodeURIComponent;

router.use(requireAuth);

const MAX_PROMPT_CHARS = 8000;
const HISTORY_LIMIT = 20;

async function getConversation(userId, conversationId) {
  const { data, error } = await sb(
    `ai_conversations?select=*&id=eq.${conversationId}&user_id=eq.${userId}`
  );
  if (error) throw new Error(error.message);
  return data?.[0] || null;
}

export async function createConversation(userId, title = 'New conversation') {
  const { data, error } = await sb('ai_conversations', {
    method: 'POST',
    body: { user_id: userId, title: text(title, 120) || 'New conversation' },
  });
  if (error) throw new Error(error.message);
  return data[0];
}

async function latestConversation(userId) {
  const { data } = await sb(
    `ai_conversations?select=*&user_id=eq.${userId}&order=updated_at.desc&limit=1`
  );
  return data?.[0] || null;
}

async function saveMessage({ conversationId, userId, role, content }) {
  const { data, error } = await sb('ai_messages', {
    method: 'POST',
    body: { conversation_id: conversationId, user_id: userId, role, content },
  });
  if (error) throw new Error(error.message);
  return data[0];
}

async function touchConversation(conversationId, patch = {}) {
  await sb(`ai_conversations?id=eq.${conversationId}`, {
    method: 'PATCH',
    body: { updated_at: new Date().toISOString(), ...patch },
  });
}

async function runChat({ userId, message, conversationId }) {
  let conversation = conversationId ? await getConversation(userId, conversationId) : null;
  if (conversationId && !conversation) {
    const err = new Error('Conversation not found.');
    err.status = 404;
    throw err;
  }
  if (!conversation) conversation = await latestConversation(userId);
  if (!conversation) conversation = await createConversation(userId, message.slice(0, 60));

  const userMessage = await saveMessage({
    conversationId: conversation.id,
    userId,
    role: 'user',
    content: message,
  });

  const { data: history } = await sb(
    `ai_messages?select=role,content&conversation_id=eq.${conversation.id}&order=created_at.desc&limit=${HISTORY_LIMIT}`
  );

  const messages = [
    { role: 'system', content: AI_SYSTEM_PROMPT },
    ...(history || [])
      .slice()
      .reverse()
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, content: m.content })),
  ];

  const answer = await chatCompletion(messages);
  const assistantMessage = await saveMessage({
    conversationId: conversation.id,
    userId,
    role: 'assistant',
    content: answer,
  });

  const patch = {};
  if (!conversation.title || conversation.title === 'New conversation') {
    patch.title = message.slice(0, 60);
  }
  await touchConversation(conversation.id, patch);

  return {
    conversation: { ...conversation, ...patch },
    userMessage,
    assistantMessage,
  };
}

router.get('/status', (_req, res) => {
  res.json({ configured: isAiConfigured() });
});

router.post(
  '/chat',
  rateLimit({ windowMs: 5 * 60_000, max: 20, message: 'Too many AI requests. Please wait a few minutes.' }),
  async (req, res) => {
    try {
      const message = text(req.body?.message, MAX_PROMPT_CHARS);
      if (!message) return res.status(400).json({ error: 'Write a question for Helping Hand AI.' });
      if (String(req.body?.message || '').length > MAX_PROMPT_CHARS) {
        return res.status(413).json({ error: `Questions must be under ${MAX_PROMPT_CHARS} characters.` });
      }

      const conversationId = req.body?.conversationId ? int(req.body.conversationId, 0) : null;
      const result = await runChat({ userId: Number(req.user.id), message, conversationId });
      res.json(result);
    } catch (err) {
      if (err instanceof AiError) {
        if (err.retryAfter) res.set('Retry-After', String(err.retryAfter));
        return res.status(err.status).json({ error: err.message, code: 'ai_error' });
      }
      if (err.status) return res.status(err.status).json({ error: err.message });
      fail(res, err, 'Failed to reach Helping Hand AI.');
    }
  }
);

router.get('/conversations', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const { data, error } = await sb(
      `ai_conversations?select=*&user_id=eq.${userId}&order=updated_at.desc`
    );
    if (error) throw new Error(error.message);

    const ids = (data || []).map((c) => c.id);
    let messages = [];
    if (ids.length) {
      const { data: rows } = await sb(
        `ai_messages?select=conversation_id,content,role,created_at&conversation_id=in.(${ids.join(',')})&order=created_at.desc`
      );
      messages = rows || [];
    }

    const conversations = (data || []).map((c) => {
      const own = messages.filter((m) => m.conversation_id === c.id);
      return {
        ...c,
        message_count: own.length,
        last_message: own[0]?.content?.slice(0, 120) || '',
      };
    });

    res.json({ conversations });
  } catch (err) {
    fail(res, err, 'Failed to load your conversations.');
  }
});

router.post('/conversations', async (req, res) => {
  try {
    const conversation = await createConversation(
      Number(req.user.id),
      req.body?.title || 'New conversation'
    );
    res.status(201).json({ conversation: { ...conversation, message_count: 0, last_message: '' } });
  } catch (err) {
    fail(res, err, 'Failed to start a conversation.');
  }
});

router.get('/conversations/:id', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const conversation = await getConversation(userId, int(req.params.id, 0));
    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

    const { data, error } = await sb(
      `ai_messages?select=*&conversation_id=eq.${conversation.id}&order=created_at.asc`
    );
    if (error) throw new Error(error.message);

    res.json({ conversation, messages: data || [] });
  } catch (err) {
    fail(res, err, 'Failed to load the conversation.');
  }
});

router.delete('/conversations/:id', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const conversation = await getConversation(userId, int(req.params.id, 0));
    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

    const { error } = await sb(`ai_conversations?id=eq.${enc(conversation.id)}`, { method: 'DELETE' });
    if (error) throw new Error(error.message);
    res.json({ deleted: true, id: conversation.id });
  } catch (err) {
    fail(res, err, 'Failed to delete the conversation.');
  }
});

export { runChat, latestConversation, saveMessage, touchConversation, getConversation };
export default router;
