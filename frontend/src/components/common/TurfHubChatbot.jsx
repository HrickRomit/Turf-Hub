import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Bot,
  X,
  Send,
  ShieldCheck,
  Sparkles,
  RotateCcw,
  Lock,
  User,
  Building2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import chatbotApi from '../../api/chatbotApi';

const HIDDEN_PATHS = ['/login', '/signup', '/register', '/admin/login'];

const ROLE_CONFIG = {
  CUSTOMER: {
    badge: 'Player Assistant',
    scopeNote: 'Player scope — Dhaka turf discovery, 1.5-hr slots & your bookings only.',
    greeting:
      'Hi! I am TurfHub AI for Players. Ask me about Dhaka turfs, GPS discovery, 10-minute slot holds, or your booking QR passes.',
    placeholder: 'Ask about turfs, slots, or bookings...',
    prompts: [
      'Find 7-a-side turfs near Uttara',
      'How does the 10-min slot hold work?',
      'Where do I find my booking QR pass?',
    ],
  },
  TURF_OWNER: {
    badge: 'Owner Assistant',
    scopeNote: 'Owner scope — your turfs, slot schedules, walk-ins, revenue & reviews.',
    greeting:
      'Hello Turf Owner! I am TurfHub AI (Owner Mode). Ask me about your registered turfs, today\'s revenue, slot blocking, walk-in bookings, or customer reviews.',
    placeholder: 'Ask about your turfs, slots, revenue, or bookings...',
    prompts: [
      'Summarize my turfs and revenue',
      'How do I block a slot or add a walk-in?',
      'Show my recent bookings and reviews',
    ],
  },
  ADMIN: {
    badge: 'Admin Assistant',
    scopeNote: 'Admin scope — venue moderation queue, user/venue controls & platform audit logs.',
    greeting:
      'Hello Admin. I am TurfHub AI (Admin Mode). Ask about pending venue approvals, user/venue moderation, or live audit logs.',
    placeholder: 'Ask about moderation, users, or logs...',
    prompts: [
      'Summarize pending turf approvals',
      'How do I suspend a reported venue?',
      'Check recent platform audit logs',
    ],
  },
};

export default function TurfHubChatbot() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState([]);
  const endRef = useRef(null);

  const role = user?.role;
  const isAllowedRole = Boolean(role && ROLE_CONFIG[role]);
  const isHiddenRoute = HIDDEN_PATHS.includes(pathname);
  const shouldRender = Boolean(user && isAllowedRole && !isHiddenRoute);

  // Reset conversation whenever logged-in user or role changes (prevents cross-role leakage)
  useEffect(() => {
    if (!isAllowedRole || !user) {
      setMessages([]);
      setOpen(false);
      return;
    }
    const cfg = ROLE_CONFIG[role];
    setMessages([
      {
        id: `welcome-${user._id}-${role}`,
        sender: 'bot',
        text: cfg.greeting,
        restricted: false,
      },
    ]);
    setInput('');
    setTyping(false);
  }, [user?._id, role, isAllowedRole]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, typing, open]);

  if (!shouldRender) return null;

  const cfg = ROLE_CONFIG[role];
  const isAdmin = role === 'ADMIN';
  const isOwner = role === 'TURF_OWNER';

  const sendMessage = async (rawText) => {
    const text = rawText.trim();
    if (!text || typing) return;

    const history = messages.slice(-6).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));

    const userMsg = { id: `u-${Date.now()}`, sender: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setTyping(true);

    try {
      const res = await chatbotApi.sendMessage({ message: text, history });
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: res.data?.reply || 'No response received.',
          restricted: Boolean(res.data?.restricted),
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: err.message || 'Could not reach TurfHub AI.',
          restricted: true,
        },
      ]);
    } finally {
      setTyping(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleReset = () => {
    setMessages([
      {
        id: `reset-${Date.now()}`,
        sender: 'bot',
        text: cfg.greeting,
        restricted: false,
      },
    ]);
  };

  return (
    <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-50 flex flex-col items-end">
      {/* Chat Drawer */}
      {open && (
        <section
          aria-label="TurfHub AI Assistant"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[370px] h-[500px] max-h-[75vh] rounded-3xl bg-[#07130E]/95 border border-emerald-500/35 shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="px-4 py-3.5 bg-gradient-to-r from-emerald-950/90 via-[#091b14] to-[#07130E] border-b border-emerald-500/20 flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-400/15 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
                {isAdmin ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : isOwner ? (
                  <Building2 className="w-5 h-5" />
                ) : (
                  <Bot className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display font-black text-sm text-white">
                    TurfHub <span className="text-emerald-400">AI</span>
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      isAdmin
                        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                        : isOwner
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    }`}
                  >
                    {cfg.badge}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 truncate">
                  Signed in as {user.fullName || user.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Clear chat"
                className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-white/5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close TurfHub AI"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Role Isolation Notice */}
          <div className="px-3.5 py-2 bg-[#050C09] border-b border-white/5 flex items-center gap-1.5 text-[11px] text-slate-400">
            <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="truncate">{cfg.scopeNote}</span>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      isUser
                        ? 'bg-emerald-400 text-slate-950 font-semibold rounded-br-md'
                        : msg.restricted
                          ? 'bg-amber-500/10 border border-amber-500/35 text-amber-200 rounded-bl-md'
                          : 'bg-[#0C1D16] border border-white/10 text-slate-200 rounded-bl-md'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {isUser && (
                    <div className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center text-slate-300 shrink-0">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              );
            })}

            {typing && (
              <div className="flex items-center gap-2 text-xs text-emerald-400 pl-8">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:120ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:240ms]" />
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Quick Prompts */}
          <div className="px-3.5 pb-2 flex gap-1.5 overflow-x-auto scrollbar-none">
            {cfg.prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                disabled={typing}
                className="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-500/40 text-slate-300 hover:text-emerald-300 transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-[#050C09] border-t border-white/10 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={cfg.placeholder}
              className="flex-1 rounded-xl bg-[#0A1812] border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              disabled={!input.trim() || typing}
              aria-label="Send message"
              className="p-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher Pill */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close TurfHub AI' : 'Open TurfHub AI'}
        className="group flex items-center gap-2.5 px-4 py-3 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs shadow-[0_0_25px_rgba(16,185,129,0.45)] transition-all cursor-pointer"
      >
        {open ? (
          <X className="w-4 h-4" />
        ) : isAdmin ? (
          <ShieldCheck className="w-4 h-4" />
        ) : isOwner ? (
          <Building2 className="w-4 h-4" />
        ) : (
          <Bot className="w-4 h-4" />
        )}
        <span>{open ? 'Close AI' : 'TurfHub AI'}</span>
      </button>
    </div>
  );
}
