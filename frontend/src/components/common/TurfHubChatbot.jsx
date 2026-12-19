import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import chatbotApi from '../../api/chatbotApi';

const HIDDEN_PATHS = ['/login', '/signup', '/register', '/admin/login'];

const ROLE_CONFIG = {
  CUSTOMER: {
    badge: 'Player Assistant',
    scopeNote: 'Player scope — Dhaka turf discovery, guided booking & your QR passes.',
    greeting:
      'Hi! I am TurfHub AI for Players. Tap "Book a Slot" below for step-by-step booking, or type something like "Book Turf 54 tomorrow at 6 PM".',
    placeholder: 'Ask about turfs or type "Book Turf 54 tomorrow at 6 PM"...',
    initialButtons: [
      { label: 'Book a Slot', action: 'CUSTOMER_START_BOOKING', payload: {}, variant: 'primary' },
    ],
    prompts: [
      'Book a slot',
      'Find 7-a-side turfs near Uttara',
      'How does the 10-min slot hold work?',
      'Where do I find my booking QR pass?',
    ],
  },
  TURF_OWNER: {
    badge: 'Owner Assistant',
    scopeNote: 'Owner scope — live revenue insights, slot blocking, walk-ins & cancellations.',
    greeting:
      "Hello Turf Owner! Ask about your business revenue & occupancy, or tap an action below to manage your field's schedule, walk-ins, cancellations, or rates.",
    placeholder: 'Ask about revenue or type "Block tomorrow 6 PM"...',
    initialButtons: [
      { label: 'Block / Unblock Slot', action: 'OWNER_START_SCHEDULE', payload: {}, variant: 'primary' },
      { label: 'Block Full Day', action: 'OWNER_START_BLOCK_DAY', payload: {} },
      { label: "Cancel Day's Bookings", action: 'OWNER_START_CANCEL_DAY', payload: {}, variant: 'danger' },
      { label: 'Add Walk-In', action: 'OWNER_START_WALKIN', payload: {} },
    ],
    prompts: [
      'How is my business running today?',
      'Manage my field slots',
      "Cancel tomorrow's bookings",
      'Update pitch rates',
    ],
  },
  ADMIN: {
    badge: 'Admin Assistant',
    scopeNote: 'Admin scope — venue moderation queue, user/venue controls & platform audit logs.',
    greeting:
      'Hello Admin. I am TurfHub AI (Admin Mode). Ask about pending venue approvals, user/venue moderation, or live audit logs.',
    placeholder: 'Ask about moderation, users, or logs...',
    initialButtons: [],
    prompts: [
      'Summarize pending turf approvals',
      'How do I suspend a reported venue?',
      'Check recent platform audit logs',
    ],
  },
};

const getButtonClasses = (variant) => {
  if (variant === 'primary') {
    return 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold border-emerald-300';
  }
  if (variant === 'danger') {
    return 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border-rose-500/40 font-semibold';
  }
  if (variant === 'secondary') {
    return 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/15 font-medium';
  }
  return 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 border-emerald-500/35 font-semibold';
};

export default function TurfHubChatbot() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState([]);
  const endRef = useRef(null);

  const role = user?.role;
  const isAllowedRole = Boolean(role && ROLE_CONFIG[role]);
  const isHiddenRoute = HIDDEN_PATHS.includes(pathname);
  const shouldRender = Boolean(user && isAllowedRole && !isHiddenRoute);

  const buildWelcomeMessage = (userId, activeRole) => {
    const cfg = ROLE_CONFIG[activeRole];
    return {
      id: `welcome-${userId}-${activeRole}-${Date.now()}`,
      sender: 'bot',
      text: cfg.greeting,
      restricted: false,
      buttons: cfg.initialButtons || [],
      columns: activeRole === 'TURF_OWNER' ? 2 : 1,
      checkout: null,
    };
  };

  // Reset conversation whenever logged-in user or role changes (prevents cross-role leakage)
  useEffect(() => {
    if (!isAllowedRole || !user) {
      setMessages([]);
      setOpen(false);
      return;
    }
    setMessages([buildWelcomeMessage(user._id, role)]);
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

  const appendBotData = (data) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `b-${Date.now()}`,
        sender: 'bot',
        text: data?.reply || 'No response received.',
        restricted: Boolean(data?.restricted),
        buttons: Array.isArray(data?.buttons) ? data.buttons : [],
        columns: data?.columns || 2,
        checkout: data?.checkout || null,
      },
    ]);
    if (data?.mutated) {
      window.dispatchEvent(new CustomEvent('turfhub:owner-data-updated'));
    }
  };

  const sendMessage = async (rawText) => {
    const text = rawText.trim();
    if (!text || typing) return;

    const history = messages.slice(-6).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text }]);
    setInput('');
    setTyping(true);

    try {
      const res = await chatbotApi.sendMessage({ message: text, history });
      appendBotData(res.data);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: err.message || 'Could not reach TurfHub AI.',
          restricted: true,
          buttons: [],
          checkout: null,
        },
      ]);
    } finally {
      setTyping(false);
    }
  };

  const handleInlineAction = async (btn) => {
    if (typing) return;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: btn.label },
    ]);
    setTyping(true);

    try {
      const res = await chatbotApi.runAction({
        action: btn.action,
        payload: btn.payload || {},
      });
      appendBotData(res.data);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: err.message || 'Could not execute action.',
          restricted: true,
          buttons: [],
          checkout: null,
        },
      ]);
    } finally {
      setTyping(false);
    }
  };

  const handleGoToPayment = (checkoutState) => {
    setOpen(false);
    navigate('/checkout', { state: checkoutState });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleReset = () => {
    setMessages([buildWelcomeMessage(user._id, role)]);
  };

  const lastBotIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].sender === 'bot') return i;
    }
    return -1;
  })();

  return (
    <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-50 flex flex-col items-end">
      {/* Chat Drawer */}
      {open && (
        <section
          aria-label="TurfHub AI Assistant"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[390px] h-[540px] max-h-[78vh] rounded-3xl bg-[#07130E]/95 border border-emerald-500/35 shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-2xl flex flex-col overflow-hidden"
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
                title="Reset chat"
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

          {/* Messages + Telegram-style Inline Keyboards */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3">
            {messages.map((msg, idx) => {
              const isUser = msg.sender === 'user';
              const isLatestBot = idx === lastBotIdx;

              return (
                <div key={msg.id} className="space-y-2">
                  <div
                    className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                        <Sparkles className="w-3.5 h-3.5" />
                      </div>
                    )}

                    <div
                      className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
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

                  {/* Proceed to Payment CTA Button (Customer Slot Hold -> /checkout) */}
                  {!isUser && msg.checkout && (
                    <div className="pl-8 max-w-[92%]">
                      <button
                        type="button"
                        onClick={() => handleGoToPayment(msg.checkout)}
                        className="w-full py-2.5 px-3.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(16,185,129,0.35)] transition-all cursor-pointer"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>
                          Proceed to Payment (BDT {msg.checkout.selectedSlot?.advanceAmount})
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Telegram-style Inline Action Buttons (only interactive on latest bot reply) */}
                  {!isUser && !isAdmin && msg.buttons?.length > 0 && isLatestBot && (
                    <div
                      className={`pl-8 max-w-[94%] grid gap-1.5 ${
                        msg.columns === 1 ? 'grid-cols-1' : 'grid-cols-2'
                      }`}
                    >
                      {msg.buttons.map((btn, bIdx) => (
                        <button
                          key={`${btn.action}-${bIdx}`}
                          type="button"
                          disabled={typing}
                          onClick={() => handleInlineAction(btn)}
                          className={`px-2.5 py-2 rounded-xl border text-[11px] leading-snug text-center transition-all cursor-pointer disabled:opacity-50 ${getButtonClasses(
                            btn.variant
                          )}`}
                        >
                          {btn.label}
                        </button>
                      ))}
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
