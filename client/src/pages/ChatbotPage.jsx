import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api';
import Markdown from '../components/Markdown';

const SUGGESTIONS = [
  'Explain database normalization with an example',
  'Write a Python function to reverse a linked list',
  'How do I solve integration by parts?',
  'What is the difference between TCP and UDP?',
];

export default function ChatbotPage() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [configured, setConfigured] = useState(true);
  const [showList, setShowList] = useState(false);
  const bottomRef = useRef(null);

  const loadConversations = async () => {
    const data = await apiFetch('/api/ai/conversations');
    setConversations(data.conversations || []);
    return data.conversations || [];
  };

  const openConversation = async (id) => {
    setActiveId(id);
    setError('');
    setShowList(false);
    try {
      const data = await apiFetch(`/api/ai/conversations/${id}`);
      setMessages(data.messages || []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const status = await apiFetch('/api/ai/status');
        setConfigured(Boolean(status.configured));
        const list = await loadConversations();
        if (list.length) await openConversation(list[0].id);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const startNewConversation = async () => {
    try {
      const data = await apiFetch('/api/ai/conversations', {
        method: 'POST',
        body: JSON.stringify({ title: 'New conversation' }),
      });
      setConversations((prev) => [data.conversation, ...prev]);
      setActiveId(data.conversation.id);
      setMessages([]);
      setError('');
      setShowList(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteConversation = async (id) => {
    if (!window.confirm('Delete this conversation?')) return;
    try {
      await apiFetch(`/api/ai/conversations/${id}`, { method: 'DELETE' });
      const remaining = conversations.filter((c) => c.id !== id);
      setConversations(remaining);
      if (activeId === id) {
        if (remaining.length) await openConversation(remaining[0].id);
        else {
          setActiveId(null);
          setMessages([]);
        }
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const sendMessage = async (textToSend) => {
    const text = (textToSend ?? input).trim();
    if (!text || sending) return;
    if (!textToSend) setInput('');
    setSending(true);
    setError('');

    const optimistic = { id: `temp-${Date.now()}`, role: 'user', content: text };
    setMessages((prev) => [...prev, optimistic]);

    try {
      let conversationId = activeId;
      if (!conversationId) {
        const created = await apiFetch('/api/ai/conversations', {
          method: 'POST',
          body: JSON.stringify({ title: text.slice(0, 60) }),
        });
        conversationId = created.conversation.id;
        setActiveId(conversationId);
        setConversations((prev) => [created.conversation, ...prev]);
      }

      const data = await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: text, conversationId }),
      });

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimistic.id),
        data.userMessage,
        data.assistantMessage,
      ]);

      const list = await loadConversations();
      setConversations(list);
    } catch (err) {
      setError(err.message);
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
    } finally {
      setSending(false);
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeId);

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-[calc(100dvh-10rem)] lg:h-[calc(100vh-8.5rem)]">
      {/* Conversation list */}
      <aside
        className={`${
          showList ? 'flex' : 'hidden'
        } lg:flex flex-col w-full lg:w-64 shrink-0 bg-white dark:bg-slate-900 rounded-3xl border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm overflow-hidden`}
      >
        <div className="p-3 border-b border-[#e2d6c6]/60 dark:border-slate-800">
          <button
            type="button"
            onClick={startNewConversation}
            className="w-full py-2.5 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            New conversation
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 && (
            <p className="text-[11px] text-[#3e4947] dark:text-slate-400 p-3">No conversations yet.</p>
          )}
          {conversations.map((c) => (
            <div
              key={c.id}
              className={`group flex items-center gap-2 rounded-xl px-3 py-2 cursor-pointer ${
                c.id === activeId
                  ? 'bg-[#0F766E]/10 text-[#0F766E] dark:text-[#7ed4d8]'
                  : 'hover:bg-[#FFF9F2] dark:hover:bg-slate-800'
              }`}
              onClick={() => openConversation(c.id)}
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate">{c.title || 'New conversation'}</p>
                <p className="text-[10px] text-[#3e4947] dark:text-slate-400 truncate">
                  {c.message_count} message{c.message_count === 1 ? '' : 's'}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConversation(c.id);
                }}
                className="shrink-0 opacity-100 text-[#a7391e] dark:text-rose-300 sm:opacity-0 sm:group-hover:opacity-100"
                aria-label="Delete conversation"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
              </button>
            </div>
          ))}
        </div>
      </aside>

      {/* Chat panel */}
      <div
        className={`${
          showList ? 'hidden lg:flex' : 'flex'
        } flex-col flex-1 min-w-0 bg-white dark:bg-slate-900 rounded-3xl border border-[#e2d6c6]/70 dark:border-slate-800 shadow-warm overflow-hidden`}
      >
        <div className="px-5 py-4 border-b border-[#e2d6c6]/60 dark:border-slate-800 flex items-center justify-between gap-3 bg-[#FFF9F2]/60 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#0F766E] text-white flex items-center justify-center shadow-sm shrink-0">
              <span className="material-symbols-outlined text-[22px]">smart_toy</span>
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-[#121c2a] dark:text-white truncate">
                Helping Hand AI
              </h2>
              <p className="text-xs font-medium flex items-center gap-1 truncate text-[#0F766E] dark:text-[#7ed4d8]">
                <span className={`w-2 h-2 rounded-full inline-block ${configured ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {configured ? 'Academic tutor ready' : 'AI key not configured on the server'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowList((v) => !v)}
              className="lg:hidden px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-800 border border-[#e2d6c6]/70 dark:border-slate-700"
            >
              Chats
            </button>
          </div>
        </div>

        {!configured && (
          <div className="px-5 py-3 bg-[#ffdea4]/40 dark:bg-amber-950/40 text-[11px] font-semibold text-[#6a4c00] dark:text-amber-200">
            The server has no AI_API_KEY yet. Add it to server/.env and restart the API to enable answers.
          </div>
        )}

        {error && (
          <div className="mx-4 mt-3 px-4 py-3 rounded-2xl bg-[#ffdad2] text-[#a7391e] dark:bg-rose-950 dark:text-rose-200 text-xs font-semibold flex items-start gap-2">
            <span className="material-symbols-outlined text-[16px]">error</span>
            <span>{error}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {loading ? (
            <p className="text-sm text-[#3e4947] dark:text-slate-400">Loading conversation...</p>
          ) : messages.length === 0 ? (
            <div className="text-center py-10">
              <p className="font-display font-bold text-lg text-[#121c2a] dark:text-white">
                {activeConversation ? activeConversation.title : 'Ask Helping Hand AI anything academic'}
              </p>
              <p className="text-xs text-[#3e4947] dark:text-slate-400 mt-1">
                Programming, maths, databases, computer science — short or long questions welcome.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[88%] sm:max-w-[80%] rounded-3xl px-5 py-3.5 shadow-xs ${
                      isUser
                        ? 'bg-[#0F766E] text-white rounded-br-md'
                        : 'bg-[#FFF9F2] dark:bg-slate-800 text-[#121c2a] dark:text-slate-100 border border-[#e2d6c6]/70 dark:border-slate-700 rounded-bl-md'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <Markdown content={msg.content} />
                    )}
                  </div>
                </div>
              );
            })
          )}
          {sending && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-3xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/70 dark:border-slate-700 text-xs text-[#3e4947] dark:text-slate-400">
                Helping Hand AI is thinking...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="px-4 sm:px-6 py-2.5 border-t border-[#e2d6c6]/40 dark:border-slate-800 flex gap-2 overflow-x-auto">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => sendMessage(s)}
              className="px-3.5 py-1.5 rounded-full bg-[#eff4ff] dark:bg-slate-800 text-[#0F766E] dark:text-[#7ed4d8] text-xs font-semibold whitespace-nowrap hover:bg-[#0F766E] hover:text-white transition-colors"
            >
              {s}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-[#e2d6c6]/60 dark:border-slate-800 flex items-end gap-3 bg-white dark:bg-slate-900"
        >
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            maxLength={8000}
            placeholder="Ask a study question... (Shift+Enter for a new line)"
            className="flex-1 px-5 py-3 rounded-3xl bg-[#FFF9F2] dark:bg-slate-800 border border-[#e2d6c6]/80 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E] resize-none max-h-40"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="px-5 py-3 rounded-full bg-[#FF7A59] hover:bg-[#e86644] disabled:opacity-50 text-white font-bold text-sm shadow-coral flex items-center gap-1.5 transition-all"
          >
            <span className="hidden sm:inline">Send</span>
            <span className="material-symbols-outlined text-[18px]">send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
