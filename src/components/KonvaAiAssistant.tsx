import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ExternalLink,
  Globe2,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  appendConversationMessage,
  auth,
  createConversationRecord,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeToConversationMessages,
  subscribeToUserConversations,
  type FirestoreConversationSummary,
} from '../lib/firebase.ts';

type RoleKey = 'SEARCH_GUIDE' | 'QUICK_HELPER' | 'SAFETY_ANALYST' | 'SUPPORT_COPILOT';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  sources?: Array<{ title: string; uri: string }>;
}

const ROLE_OPTIONS: Array<{
  key: RoleKey;
  label: string;
  modelLabel: string;
  modelId: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  supportsSearch: boolean;
  description: string;
}> = [
  {
    key: 'SEARCH_GUIDE',
    label: 'Live Search Guide',
    modelLabel: 'Gemini 4 Hydrogen · Web Search',
    modelId: 'gemini-4-hydrogen',
    supportsSearch: true,
    description: 'Answers KONVA & live web questions using Google Search grounding.',
  },
  {
    key: 'QUICK_HELPER',
    label: 'Quick Helper',
    modelLabel: 'Gemini 3.1 Flash Lite',
    modelId: 'gemini-3.1-flash-lite',
    supportsSearch: false,
    description: 'Fast answers on KONVA Feed, HIDIE, K10 chats, and Plug.',
  },
  {
    key: 'SUPPORT_COPILOT',
    label: 'Android Install Copilot',
    modelLabel: 'Gemini 4 Hydrogen',
    modelId: 'gemini-4-hydrogen',
    supportsSearch: false,
    description: 'Step-by-step APK download, checksum, and Android install help.',
  },
  {
    key: 'SAFETY_ANALYST',
    label: 'Safety & Policy Guide',
    modelLabel: 'Gemini 4 Hydrogen · Web Search',
    modelId: 'gemini-4-hydrogen',
    supportsSearch: true,
    description: 'Explains K10 6-hour expiry, 18+ Plug gating, and privacy policies.',
  },
];

export function KonvaAiAssistant() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [roleKey, setRoleKey] = useState<RoleKey>('SEARCH_GUIDE');
  const [useGoogleSearch, setUseGoogleSearch] = useState(true);
  const [conversations, setConversations] = useState<FirestoreConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Welcome to the KONVA Assistant. Ask about installing the Android APK, HIDIE anonymous messaging, K10 6-hour disappearing chats, or enable Google Search grounding for live web answers.',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setConversations([]);
      return;
    }
    const unsub = subscribeToUserConversations(
      firebaseUser.uid,
      (list) => {
        setConversations(list);
      },
      () => {
        // Handled cleanly via Firestore error wrapper if triggered
      }
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !activeConvId) return;
    const unsub = subscribeToConversationMessages(
      activeConvId,
      firebaseUser.uid,
      (docs) => {
        if (docs.length > 0) {
          setMessages(
            docs.map((d) => ({
              id: d.id,
              role: d.role,
              text: d.text,
            }))
          );
        }
      },
      () => {
        // Ignore transient unmounts
      }
    );
    return () => unsub();
  }, [authReady, firebaseUser, activeConvId]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const activeRole = ROLE_OPTIONS.find((r) => r.key === roleKey) || ROLE_OPTIONS[0];

  const handleGoogleSignIn = async () => {
    setError(null);
    setAuthBusy(true);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setError(null);
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: 'model',
        text: `Started a fresh ${activeRole.label} conversation. How can I help you today?`,
      },
    ]);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = inputText.trim();
    if (!prompt || sending) return;

    setError(null);
    setSending(true);
    setInputText('');

    const optimisticUserMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      text: prompt,
    };
    const nextHistory = [...messages.filter((m) => !m.id.startsWith('welcome')), optimisticUserMsg];
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      let convId = activeConvId;
      if (firebaseUser) {
        if (!convId) {
          convId = await createConversationRecord({
            uid: firebaseUser.uid,
            title: prompt.slice(0, 60),
            assistantRole: activeRole.key,
            model: activeRole.modelId,
          });
          setActiveConvId(convId);
        }
        await appendConversationMessage({
          conversationId: convId,
          uid: firebaseUser.uid,
          role: 'user',
          text: prompt,
        });
      }

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assistantRole: activeRole.key,
          useGoogleSearch: activeRole.supportsSearch && useGoogleSearch,
          message: prompt,
          history: nextHistory.slice(0, -1).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await res.json()) as {
        text?: string;
        sources?: Array<{ title: string; uri: string }>;
        error?: string;
      };

      if (!res.ok || !data.text) {
        throw new Error(data.error || `Assistant request failed (${res.status}).`);
      }

      const replyMsg: ChatMessage = {
        id: `model_${Date.now()}`,
        role: 'model',
        text: data.text,
        sources: data.sources || [],
      };
      setMessages((prev) => [...prev, replyMsg]);

      if (firebaseUser && convId) {
        await appendConversationMessage({
          conversationId: convId,
          uid: firebaseUser.uid,
          role: 'model',
          text: data.text,
          groundedSourcesCount: data.sources?.length || 0,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to get assistant response.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="konva-panel rounded-2xl border border-white/10 overflow-hidden flex flex-col">
      {/* Top Header + Firebase Google Sign-In */}
      <div className="p-4 sm:p-5 border-b border-white/10 bg-[#13142C]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#762EFF]/30 to-[#E52DEB]/25 text-[#20DDFB] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="font-display text-base sm:text-lg font-semibold text-white">
              KONVA Assistant & Live Search
            </div>
            <div className="text-[11px] text-slate-400">
              {activeRole.modelLabel}
              {firebaseUser ? ` · Synced as ${firebaseUser.displayName || firebaseUser.email}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleNewChat}
            className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium bg-[#0D0D20] text-slate-200 hover:text-white border border-white/10 inline-flex items-center gap-1.5"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-[#20DDFB]" />
            <span>New Thread</span>
          </button>

          {firebaseUser ? (
            <button
              type="button"
              onClick={() => void signOutFirebase()}
              className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium bg-[#0D0D20] text-slate-300 hover:text-white border border-white/10 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleGoogleSignIn()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white konva-primary-btn inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{authBusy ? 'Signing In...' : 'Sign in with Google'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Role Selector + Google Search Grounding Toggle */}
      <div className="p-3.5 sm:p-4 border-b border-white/10 bg-[#0D0D20]/60 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {ROLE_OPTIONS.map((opt) => {
            const active = opt.key === roleKey;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRoleKey(opt.key)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  active
                    ? 'bg-[#17172C] border-[#20DDFB]/60 text-white'
                    : 'bg-[#13142C]/50 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-semibold truncate">{opt.label}</div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">{opt.modelLabel}</div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-400">{activeRole.description}</span>
          {activeRole.supportsSearch && (
            <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useGoogleSearch}
                onChange={(e) => setUseGoogleSearch(e.target.checked)}
                className="accent-[#20DDFB]"
              />
              <Globe2 className="w-3.5 h-3.5 text-[#20DDFB]" />
              <span>Google Search Grounding</span>
            </label>
          )}
        </div>

        {firebaseUser && conversations.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-[11px] text-slate-400 shrink-0">Saved Chats:</span>
            {conversations.slice(0, 6).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveConvId(c.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap border transition-colors ${
                  activeConvId === c.id
                    ? 'bg-[#762EFF]/25 border-[#E52DEB]/50 text-white'
                    : 'bg-[#13142C] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Message Thread */}
      <div className="h-[340px] sm:h-[400px] overflow-y-auto p-4 sm:p-5 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-gradient-to-r from-[#762EFF] to-[#E52DEB] text-white rounded-br-sm'
                  : 'bg-[#17172C] border border-white/10 text-slate-100 rounded-bl-sm'
              }`}
            >
              {msg.text}
            </div>

            {msg.sources && msg.sources.length > 0 && (
              <div className="mt-2 max-w-[88%] sm:max-w-[78%] flex flex-wrap gap-1.5">
                {msg.sources.slice(0, 4).map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D0D20] border border-[#20DDFB]/30 text-[11px] text-[#20DDFB] hover:text-white"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="max-w-[180px] truncate">{src.title}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Zap className="w-3.5 h-3.5 text-[#20DDFB] animate-pulse" />
            <span>Thinking...</span>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      {error && (
        <div className="mx-4 mb-3 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Input Bar (16px font on phones prevents Safari focus zoom) */}
      <form
        onSubmit={handleSend}
        className="p-3.5 sm:p-4 border-t border-white/10 bg-[#13142C]/80 flex items-center gap-2.5"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Ask KONVA Assistant or search the web..."
          className="flex-1 min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#0D0D20] border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#20DDFB]"
        />
        <button
          type="submit"
          disabled={sending || !inputText.trim()}
          className="min-h-[46px] px-4 sm:px-5 rounded-xl text-xs font-semibold text-white konva-primary-btn inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>

      <div className="px-4 py-2.5 bg-[#0A0A1A] border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#20DDFB]" />
          <span>Sign in with Google to save thread history</span>
        </span>
        <span>Server-side Gemini API</span>
      </div>
    </div>
  );
}
