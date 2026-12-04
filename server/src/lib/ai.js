// Helping Hand AI — server-side AI client.
// Supports Google Gemini (default) and any OpenAI-compatible chat completions API.
// The key is read from the environment and never leaves the server.

const AI_API_KEY = () => process.env.AI_API_KEY || '';
const AI_MODEL = () => process.env.AI_MODEL || 'gemini-3.1-flash-lite';
const AI_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 60000);

function provider() {
  const configured = (process.env.AI_PROVIDER || '').toLowerCase();
  if (configured) return configured;
  const url = process.env.AI_API_URL || '';
  return url.includes('generativelanguage') ? 'gemini' : 'openai';
}

const GEMINI_BASE = () =>
  process.env.AI_API_URL || 'https://generativelanguage.googleapis.com/v1beta/models';

function geminiModels() {
  const list = [AI_MODEL()];
  if (provider() === 'gemini') {
    for (const fallback of (process.env.AI_FALLBACK_MODELS || '').split(',')) {
      const model = fallback.trim();
      if (model) list.push(model);
    }
  }
  return list.filter((model, index) => list.indexOf(model) === index);
}

function geminiUrl(model) {
  const base = GEMINI_BASE().replace(/\/$/, '');
  if (base.includes(':generateContent')) return base;
  return `${base}/${model}:generateContent`;
}

function openAiUrl() {
  return process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions';
}

export const AI_SYSTEM_PROMPT = [
  'You are Helping Hand AI, a patient academic tutor for university students.',
  'You help with programming, mathematics, databases and SQL, computer science,',
  'and general academic subjects. Give clear, accurate, well-structured answers.',
  'Use Markdown: headings, bullet lists, and fenced code blocks with a language tag',
  'for code. Explain step by step when the question is complex, and keep short',
  'questions short. If you are unsure, say so. Do not invent campus facts that',
  'were not provided.',
].join(' ');

export class AiError extends Error {
  constructor(message, status = 502, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export function isAiConfigured() {
  return Boolean(AI_API_KEY());
}

function toGeminiBody(messages) {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  return {
    ...(system ? { system_instruction: { parts: [{ text: system }] } } : {}),
    contents,
    generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
  };
}

function toOpenAiBody(messages) {
  return {
    model: AI_MODEL(),
    messages,
    temperature: 0.4,
    max_tokens: 2000,
  };
}

function extractGeminiText(parsed) {
  const parts = parsed?.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((part) => part && !part.thought && typeof part.text === 'string')
    .map((part) => part.text)
    .join('')
    .trim();
}

async function requestGemini(model, messages) {
  let res;
  try {
    res = await fetch(geminiUrl(model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': AI_API_KEY() },
      body: JSON.stringify(toGeminiBody(messages)),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new AiError('The AI provider took too long to respond. Please try again.', 504);
    }
    throw new AiError('Could not reach the AI provider. Check the server network connection.', 502);
  }

  const raw = await res.text();
  let parsed = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }

  return { status: res.status, parsed, retryAfter: res.headers.get('retry-after') };
}

async function requestOpenAi(messages) {
  let res;
  try {
    res = await fetch(openAiUrl(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AI_API_KEY()}`,
      },
      body: JSON.stringify(toOpenAiBody(messages)),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new AiError('The AI provider took too long to respond. Please try again.', 504);
    }
    throw new AiError('Could not reach the AI provider. Check the server network connection.', 502);
  }

  const raw = await res.text();
  let parsed = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }

  return { status: res.status, parsed, retryAfter: res.headers.get('retry-after') };
}

function handleFailure(status, parsed, retryAfter) {
  const message = parsed?.error?.message || parsed?.message || `AI provider returned HTTP ${status}`;

  if (status === 429) {
    return new AiError('The AI service is rate limited right now. Please retry in a moment.', 429, retryAfter);
  }
  if (status === 401 || status === 403) {
    return new AiError('The AI API key was rejected. Check AI_API_KEY on the server.', 502);
  }
  if (status === 400) {
    // Never reflect the provider's raw payload (it can echo request metadata).
    return new AiError('The AI provider rejected the request. Please rephrase and try again.', 400);
  }
  if (status === 404) {
    return new AiError('The configured AI model is not available for this key.', 502);
  }
  return new AiError(message, 502);
}

/**
 * Sends a conversation to the provider and returns the assistant text.
 * Gemini models are tried in order (primary then AI_FALLBACK_MODELS) so a busy
 * model does not take the chatbot down.
 */
export async function chatCompletion(messages) {
  if (!isAiConfigured()) {
    throw new AiError(
      'Helping Hand AI is not configured yet. Add AI_API_KEY to server/.env and restart the server.',
      503
    );
  }

  if (provider() !== 'gemini') {
    const { status, parsed, retryAfter } = await requestOpenAi(messages);
    if (status < 200 || status >= 300) throw handleFailure(status, parsed, retryAfter);

    const text = String(parsed?.choices?.[0]?.message?.content ?? parsed?.choices?.[0]?.text ?? '').trim();
    if (!text) throw new AiError('The AI provider returned an empty response. Please try again.', 502);
    return text;
  }

  let lastError = null;

  for (const model of geminiModels()) {
    const { status, parsed, retryAfter } = await requestGemini(model, messages);

    if (status >= 200 && status < 300) {
      const text = extractGeminiText(parsed);
      if (text) return text;
      lastError = new AiError('The AI provider returned an empty response. Please try again.', 502);
      continue;
    }

    lastError = handleFailure(status, parsed, retryAfter);
    // Only overload/unavailable/not-found are worth retrying on another model.
    if (![404, 429, 500, 503].includes(status)) throw lastError;
  }

  throw lastError || new AiError('The AI service is unavailable right now. Please try again later.', 502);
}
