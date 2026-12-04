import { Router } from 'express';
import { sb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { fail, text } from '../lib/http.js';
import {
  runChat,
  latestConversation,
  createConversation,
} from './ai.js';

const router = Router();

router.use(requireAuth);

async function countRows(path) {
  const { error, count } = await sb(path, { count: true });
  if (error) throw new Error(error.message);
  return count || 0;
}

// 1. Dashboard overview
router.get('/dashboard', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const [openRequestsCount, volunteersCount, resourcesCount, communityCount] = await Promise.all([
      countRows('help_requests?select=id&status=in.(Pending,Accepted)'),
      countRows('volunteers?select=id'),
      countRows('resources?select=id'),
      countRows('community_posts?select=id'),
    ]);

    const [requestsRes, resourcesRes, userRes] = await Promise.all([
      sb(
        'help_requests?select=id,author_name,title,category,urgency,location,status,offers_count,created_at&order=created_at.desc&limit=4'
      ),
      sb('resources?select=id,title,type,subject,format,author_name,downloads&order=created_at.desc&limit=3'),
      sb(`users?select=id,name,campus,major,avatar_url,avatar_initials,volunteer_hours&id=eq.${userId}`),
    ]);
    if (requestsRes.error) throw new Error(requestsRes.error.message);
    if (resourcesRes.error) throw new Error(resourcesRes.error.message);
    if (userRes.error) throw new Error(userRes.error.message);

    res.json({
      user: userRes.data?.[0] || null,
      stats: { openRequestsCount, volunteersCount, resourcesCount, communityCount },
      recentRequests: requestsRes.data || [],
      recentResources: resourcesRes.data || [],
    });
  } catch (err) {
    fail(res, err, 'Failed to load the dashboard.');
  }
});

// 2. Legacy chatbot endpoints — now backed by the real AI conversation store.
async function historyFor(userId) {
  let conversation = await latestConversation(userId);
  if (!conversation) conversation = await createConversation(userId, 'New conversation');

  const { data, error } = await sb(
    `ai_messages?select=id,role,content,created_at&conversation_id=eq.${conversation.id}&order=created_at.asc`
  );
  if (error) throw new Error(error.message);
  return { conversation, messages: data || [] };
}

router.get('/chatbot/history', async (req, res) => {
  try {
    const { conversation, messages } = await historyFor(Number(req.user.id));
    res.json({ conversationId: conversation.id, messages });
  } catch (err) {
    fail(res, err, 'Failed to load chat history.');
  }
});

router.delete('/chatbot/history', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const { error } = await sb(`ai_conversations?user_id=eq.${userId}`, { method: 'DELETE' });
    if (error) throw new Error(error.message);
    const conversation = await createConversation(userId, 'New conversation');
    res.json({ conversationId: conversation.id, messages: [] });
  } catch (err) {
    fail(res, err, 'Failed to clear chat history.');
  }
});

router.post('/chatbot/message', async (req, res) => {
  try {
    const message = text(req.body?.message, 8000);
    if (!message) return res.status(400).json({ error: 'Message cannot be empty.' });

    const userId = Number(req.user.id);
    let conversation = await latestConversation(userId);
    const result = await runChat({
      userId,
      message,
      conversationId: conversation?.id,
    });
    res.json(result);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message, code: 'ai_error' });
    fail(res, err, 'Failed to send the message.');
  }
});

export default router;
