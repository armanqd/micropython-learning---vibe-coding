import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Play,
  Send,
  Sparkles,
  Trash2,
  X,
  Cpu,
  Code2,
} from 'lucide-react';
import { showSnackbar } from '../utils/snackbar';
import type {
  ChatMessage,
  ChatTaskProfile,
  ChatTutorRole,
  Esp32BoardSpec,
} from '../types/micropython';

interface GeminiChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  boardSpec: Esp32BoardSpec;
  currentLabCode: string;
  onLoadCodeInLab: (code: string) => void;
}

const CHAT_STORAGE_KEY = 'micropy_lab_gemini_chat_v1';

const ROLE_OPTIONS: Array<{ id: ChatTutorRole; label: string; desc: string }> = [
  { id: 'tutor', label: 'Hardware Tutor', desc: 'Step-by-step ESP32 & MicroPython lessons' },
  { id: 'debugger', label: 'Code Debugger', desc: 'Pin conflicts, syntax & runtime diagnostics' },
  { id: 'architect', label: 'Circuit Architect', desc: 'Pinouts, resistors, buses & architecture' },
];

const PROFILE_OPTIONS: Array<{ id: ChatTaskProfile; label: string; hint: string }> = [
  { id: 'fast', label: 'Fast · Flash-Lite', hint: 'Instant syntax & pin lookups' },
  { id: 'general', label: 'Balanced · H2', hint: 'General tutoring & explanations' },
  { id: 'interactive', label: 'Complex · H2 High', hint: 'Multi-peripheral wiring & debugging' },
  { id: 'deep', label: 'Deep · H2 XHigh', hint: 'Deep architecture & timing analysis' },
];

function loadSavedMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (m): m is ChatMessage =>
          typeof m === 'object' &&
          m !== null &&
          (m.role === 'user' || m.role === 'model') &&
          typeof m.text === 'string' &&
          typeof m.id === 'string'
      );
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

interface ParsedSegment {
  type: 'text' | 'code';
  lang?: string;
  content: string;
}

function parseMessageSegments(text: string): ParsedSegment[] {
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  const segments: ParsedSegment[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', content: text.slice(lastIdx, match.index) });
    }
    segments.push({
      type: 'code',
      lang: match[1] || 'python',
      content: match[2].replace(/\n$/, ''),
    });
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < text.length) {
    segments.push({ type: 'text', content: text.slice(lastIdx) });
  }
  return segments.length > 0 ? segments : [{ type: 'text', content: text }];
}

export function GeminiChatDrawer({
  isOpen,
  onClose,
  boardSpec,
  currentLabCode,
  onLoadCodeInLab,
}: GeminiChatDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(loadSavedMessages);
  const [input, setInput] = useState('');
  const [tutorRole, setTutorRole] = useState<ChatTutorRole>('tutor');
  const [profile, setProfile] = useState<ChatTaskProfile>('general');
  const [includeLabContext, setIncludeLabContext] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage write errors
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const sendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const validHistory = messages
      .filter((m) => !m.error)
      .slice(-20)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setIsLoading(true);

    const boardContext = [
      `Board: ${boardSpec.name} (${boardSpec.architecture}, ${boardSpec.cores}, ${boardSpec.maxFreqMhz}MHz, ${boardSpec.sramKb}KB SRAM)`,
      `Built-in LED: GPIO${boardSpec.ledPin}, I2C SCL: GPIO${boardSpec.i2cScl}, I2C SDA: GPIO${boardSpec.i2cSda}`,
      `ADC: GPIO${boardSpec.adcPin}, PWM: GPIO${boardSpec.pwmPin}, Button: GPIO${boardSpec.buttonPin}, DHT22: GPIO${boardSpec.dhtPin}, NeoPixel: GPIO${boardSpec.neoPixelPin}`,
      `Wireless: ${boardSpec.wifi ?? 'No Wi-Fi'} / ${boardSpec.bluetooth ?? 'No BLE'}${boardSpec.ieee802154 ? ' / 802.15.4' : ''}`,
    ].join('\n');

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: validHistory,
          profile,
          tutorRole,
          boardContext,
          codeContext: includeLabContext ? currentLabCode : '',
        }),
      });

      const data = (await resp.json()) as {
        reply?: string;
        profileLabel?: string;
        error?: string;
      };

      if (!resp.ok || !data.reply) {
        throw new Error(data.error || `Server error (${resp.status})`);
      }

      const botMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: data.reply,
        modelLabel: data.profileLabel,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `e-${Date.now()}`,
        role: 'model',
        text: err instanceof Error ? err.message : 'Unable to reach AI assistant.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        error: true,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyCode = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      showSnackbar({ message: 'Copied MicroPython snippet', tone: 'success' });
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (!isOpen) return null;

  const starterPrompts = [
    `Write a MicroPython script for ${boardSpec.name} to blink GPIO ${boardSpec.ledPin} and read ADC GPIO ${boardSpec.adcPin}.`,
    `Review my current Lab script for pin conflicts on ${boardSpec.name}.`,
    `Explain how to wire an SSD1306 OLED (SCL=${boardSpec.i2cScl}, SDA=${boardSpec.i2cSda}) and DHT22 safely.`,
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemini-tutor-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="m3-sheet-enter w-full sm:max-w-lg h-[90dvh] sm:h-full sm:pt-safe pb-safe bg-md-surface-container-low rounded-t-[28px] sm:rounded-l-[28px] sm:rounded-tr-none flex flex-col m3-elev-3 overflow-hidden">
        <div className="w-8 h-1 bg-md-outline/40 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-md-outline-variant/40 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-md-primary-container text-md-on-primary-container flex items-center justify-center shrink-0">
              <Sparkles className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <h2
                id="gemini-tutor-title"
                className="font-display text-base font-bold text-md-on-surface truncate"
              >
                ESP32 AI Tutor &amp; Debugger
              </h2>
              <p className="text-[11px] text-md-on-surface-variant truncate flex items-center gap-1">
                <Cpu className="w-3 h-3 text-md-primary shrink-0" />
                Target: {boardSpec.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  showSnackbar({ message: 'Cleared tutor history', tone: 'default' });
                }}
                title="Clear conversation history"
                aria-label="Clear conversation history"
                className="m3-pressable min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container-high transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Tutor"
              className="m3-pressable min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container-high transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Role + Model Routing Controls */}
        <div className="px-4 sm:px-5 py-2.5 bg-md-surface-container/60 border-b border-md-outline-variant/30 space-y-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {ROLE_OPTIONS.map((r) => (
              <button
                key={r.id}
                type="button"
                title={r.desc}
                onClick={() => setTutorRole(r.id)}
                className={`m3-pressable min-h-[36px] px-3.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  tutorRole === r.id
                    ? 'bg-md-secondary-container text-md-on-secondary-container'
                    : 'bg-md-surface-container-high/70 text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              aria-label="Select reasoning depth"
              value={profile}
              onChange={(e) => setProfile(e.target.value as ChatTaskProfile)}
              className="text-[11px] font-medium bg-md-surface-container-high text-md-on-surface rounded-full px-3 min-h-[34px] focus:outline-none focus:ring-2 focus:ring-md-primary"
            >
              {PROFILE_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} — {p.hint}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setIncludeLabContext((v) => !v)}
              aria-pressed={includeLabContext}
              className={`m3-pressable inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full text-[11px] font-semibold transition-colors ${
                includeLabContext
                  ? 'bg-md-primary-container text-md-on-primary-container'
                  : 'bg-md-surface-container-high text-md-on-surface-variant'
              }`}
            >
              <Code2 className="w-3 h-3" />
              {includeLabContext ? 'Lab Code Linked' : 'No Code Context'}
            </button>
          </div>
        </div>

        {/* Scrollable Multi-Turn Thread */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-md-surface/40">
          {messages.length === 0 ? (
            <div className="space-y-4 py-2">
              <div className="bg-md-card rounded-[24px] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-md-on-surface">
                  <Bot className="w-4 h-4 text-md-primary" />
                  Ready to help with {boardSpec.name}
                </div>
                <p className="text-xs text-md-on-surface-variant leading-relaxed">
                  Ask about MicroPython syntax, debug errors in your Lab editor, or check wiring and voltage rules across all 14 ESP32 variants. Conversation history persists across turns.
                </p>
              </div>

              <div className="space-y-2">
                <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-md-on-surface-variant">
                  Quick Prompts
                </p>
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="m3-pressable w-full text-left p-3.5 rounded-2xl bg-md-card hover:bg-md-surface-container text-xs text-md-on-surface transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const segments = isUser ? [{ type: 'text' as const, content: msg.text }] : parseMessageSegments(msg.text);
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-[20px] px-4 py-3 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-md-primary text-md-on-primary rounded-br-md'
                        : msg.error
                          ? 'bg-md-error-container text-md-on-error-container rounded-bl-md'
                          : 'bg-md-card text-md-on-surface rounded-bl-md'
                    }`}
                  >
                    <div className="space-y-2.5">
                      {segments.map((seg, i) =>
                        seg.type === 'code' ? (
                          <div
                            key={`${msg.id}-c-${i}`}
                            className="rounded-xl overflow-hidden border border-md-outline-variant/70 bg-[#121619] text-[#E6ECE8]"
                          >
                            <div className="px-3 py-1.5 bg-[#1B2126] flex items-center justify-between gap-2 text-[10px] font-mono text-[#9CB3AA]">
                              <span>{seg.lang || 'python'}</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleCopyCode(seg.content, `${msg.id}-${i}`)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white transition-colors"
                                >
                                  {copiedId === `${msg.id}-${i}` ? (
                                    <>
                                      <Check className="w-3 h-3" /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" /> Copy
                                    </>
                                  )}
                                </button>
                                {(seg.lang === 'python' || seg.lang === 'py' || !seg.lang) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onLoadCodeInLab(seg.content);
                                      onClose();
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-colors"
                                  >
                                    <Play className="w-3 h-3" /> Load in Lab
                                  </button>
                                )}
                              </div>
                            </div>
                            <pre className="p-3 overflow-x-auto text-[11px] font-mono leading-relaxed">
                              <code>{seg.content}</code>
                            </pre>
                          </div>
                        ) : (
                          <p key={`${msg.id}-t-${i}`} className="whitespace-pre-wrap break-words">
                            {seg.content}
                          </p>
                        )
                      )}
                    </div>
                  </div>
                  <span className="mt-1 px-1 text-[10px] text-md-on-surface-variant">
                    {msg.timestamp}
                    {msg.modelLabel ? ` · ${msg.modelLabel}` : ''}
                  </span>
                </div>
              );
            })
          )}

          {isLoading && (
            <div className="flex items-start">
              <div className="rounded-[20px] rounded-bl-md bg-md-card px-4 py-2.5 text-xs text-md-on-surface-variant">
                Thinking with {PROFILE_OPTIONS.find((p) => p.id === profile)?.label}...
              </div>
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 sm:p-4 bg-md-surface-container border-t border-md-outline-variant/30 flex items-end gap-2 shrink-0"
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder={`Ask about ${boardSpec.name} pins, syntax, or debug code...`}
            className="flex-1 resize-none rounded-2xl bg-md-card px-3.5 py-2.5 text-xs text-md-on-surface placeholder:text-md-on-surface-variant focus:outline-none focus:ring-2 focus:ring-md-primary"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            aria-label="Send message"
            className="m3-pressable min-w-[44px] min-h-[44px] rounded-2xl bg-md-primary text-md-on-primary flex items-center justify-center disabled:opacity-45 hover:brightness-110 transition-all shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
