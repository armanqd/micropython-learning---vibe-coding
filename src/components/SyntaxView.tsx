import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Play, Copy, Check, X, RotateCcw } from 'lucide-react';
import { SYNTAX_LIBRARY } from '../data/syntaxLibrary';
import type { SyntaxEntry } from '../types/micropython';

interface SyntaxViewProps {
  onTryInLab: (code: string) => void;
}

const CATEGORIES: Array<'All' | SyntaxEntry['category']> = [
  'All',
  'Core Syntax',
  'machine Module',
  'Timing & System',
  'Sensors & Displays',
  'Networking',
];

const QUICK_SEARCH_TERMS = [
  'Pin',
  'PWM',
  'ADC',
  'I2C',
  'SPI',
  'UART',
  'Timer',
  'ticks_ms',
  'OLED',
  'NeoPixel',
  'WLAN',
];

function highlightMatch(text: string, tokens: string[]) {
  if (tokens.length === 0) return text;
  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  if (!escaped) return text;
  const regex = new RegExp(`(${escaped})`, 'ig');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        className="bg-md-primary-container text-md-on-primary-container rounded px-0.5 font-semibold"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function SyntaxView({ onTryInLab }: SyntaxViewProps) {
  const [category, setCategory] = useState<'All' | SyntaxEntry['category']>('All');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Press '/' anywhere outside an input to focus the Syntax search bar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const searchTokens = useMemo(
    () =>
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean),
    [query]
  );

  const filtered = useMemo(() => {
    return SYNTAX_LIBRARY.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (searchTokens.length === 0) return true;
      const haystack = [
        entry.title,
        entry.category,
        entry.signature,
        entry.summary,
        entry.pythonDiff ?? '',
        entry.code,
        ...entry.notes,
      ]
        .join('\n')
        .toLowerCase();
      return searchTokens.every((token) => haystack.includes(token));
    });
  }, [category, searchTokens]);

  const handleCopy = async (id: string, text: string) => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      // Fallback below
    }

    if (!copied) {
      try {
        const el = document.createElement('textarea');
        el.value = text;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        copied = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Header & Material 3 Search Bar */}
      <div className="space-y-4 pb-5 border-b border-md-outline-variant/50">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-md-on-surface-variant">
              <span>Reference Guide</span>
              <span aria-hidden="true">·</span>
              <span>MicroPython v1.24 on ESP32</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {filtered.length} of {SYNTAX_LIBRARY.length} APIs
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-md-on-surface text-balance">
              MicroPython Syntax &amp; ESP32 Standard Library
            </h1>
          </div>

          {/* Dedicated Search Bar for machine libraries & API docs */}
          <div className="relative w-full lg:w-[26rem]">
            <Search className="w-4 h-4 text-md-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter machine.Pin, PWM, SPI, UART, ticks_ms..."
              aria-label="Search MicroPython machine libraries and API documentation"
              className="w-full min-h-[44px] pl-10 pr-20 py-2 text-sm bg-md-surface-container rounded-full border border-md-outline-variant/60 text-md-on-surface placeholder:text-md-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-md-primary"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[30px] min-h-[30px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container-high hover:text-md-on-surface transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex items-center justify-center absolute right-3.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-md-on-surface-variant bg-md-card border border-md-outline-variant rounded-md pointer-events-none">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Quick API Keyword Suggestions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-md-on-surface-variant mr-1">
            Quick filter:
          </span>
          {QUICK_SEARCH_TERMS.map((term) => {
            const active = query.trim().toLowerCase() === term.toLowerCase();
            return (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(active ? '' : term)}
                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border transition-colors ${
                  active
                    ? 'bg-md-primary text-md-on-primary border-md-primary font-semibold'
                    : 'bg-md-surface-container-low text-md-on-surface-variant border-md-outline-variant/60 hover:bg-md-surface-container hover:text-md-on-surface'
                }`}
              >
                {term}
              </button>
            );
          })}
        </div>
      </div>

      {/* Material 3 Category Filter Chip Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`m3-pressable inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-md-secondary-container text-md-on-secondary-container border-md-secondary-container'
                    : 'bg-md-surface text-md-on-surface-variant border-md-outline-variant hover:bg-md-surface-container'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5" />}
                {cat}
              </button>
            );
          })}
        </div>

        {(query.trim() !== '' || category !== 'All') && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
            }}
            title={`Reset filters (${filtered.length} shown)`}
            aria-label="Reset filters"
            className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-full text-md-primary bg-md-primary-container/40 hover:bg-md-primary-container/70 transition-colors shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Python vs MicroPython Quick Comparison Card (hidden while actively filtering) */}
      {searchTokens.length === 0 && category === 'All' && (
        <section className="bg-md-card rounded-3xl border border-md-outline-variant/60 overflow-hidden">
          <div className="px-6 py-4 border-b border-md-outline-variant/40 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-md-on-surface">
              Standard Python vs. MicroPython on ESP32
            </h2>
            <span className="text-xs text-md-on-surface-variant">Key embedded runtime differences</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-md-surface-container-low text-md-on-surface-variant border-b border-md-outline-variant/40">
                <tr>
                  <th className="py-3 px-6 font-semibold">Feature</th>
                  <th className="py-3 px-5 font-semibold">Desktop CPython</th>
                  <th className="py-3 px-5 font-semibold">MicroPython (ESP32)</th>
                  <th className="py-3 px-6 font-semibold">Why It Matters</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-md-outline-variant/30 text-md-on-surface-variant">
                <tr>
                  <td className="py-3 px-6 font-medium text-md-on-surface">Non-blocking Timing</td>
                  <td className="py-3 px-5 font-mono">time.monotonic()</td>
                  <td className="py-3 px-5 font-mono text-md-primary font-medium">utime.ticks_ms() / ticks_diff()</td>
                  <td className="py-3 px-6">Avoids floating-point allocation and 30-bit timer wrap bugs.</td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-medium text-md-on-surface">Hardware I/O</td>
                  <td className="py-3 px-5 font-mono">OS drivers / files</td>
                  <td className="py-3 px-5 font-mono text-md-primary font-medium">machine.Pin, PWM, ADC, I2C, SPI</td>
                  <td className="py-3 px-6">Direct register-level control of 3.3V GPIO pins and buses.</td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-medium text-md-on-surface">Memory Budget</td>
                  <td className="py-3 px-5">Gigabytes of RAM</td>
                  <td className="py-3 px-5 font-mono tabular-nums">~110 KB free SRAM</td>
                  <td className="py-3 px-6">Use tuples for constants and gc.collect() in long loops.</td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-medium text-md-on-surface">Networking</td>
                  <td className="py-3 px-5 font-mono">requests / OS Wi-Fi</td>
                  <td className="py-3 px-5 font-mono text-md-primary font-medium">network.WLAN / urequests</td>
                  <td className="py-3 px-6">2.4 GHz radio managed explicitly via STA_IF or AP_IF.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Reference Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-md-card rounded-3xl border border-md-outline-variant/60 p-8 text-center space-y-3">
          <p className="text-sm text-md-on-surface-variant">
            No matching syntax or <code className="font-mono text-md-on-surface">machine</code> library docs found for &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
            }}
            className="m3-pressable inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full bg-md-secondary-container text-md-on-secondary-container text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Show all {SYNTAX_LIBRARY.length} API entries
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((entry) => (
            <article
              key={entry.id}
              className="bg-md-card min-w-0 rounded-3xl border border-md-outline-variant/60 p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs text-md-on-surface-variant">{entry.category}</div>
                    <h3 className="font-display text-lg font-semibold text-md-on-surface">
                      {highlightMatch(entry.title, searchTokens)}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => onTryInLab(entry.code)}
                    title="Try in Lab"
                    aria-label={`Try ${entry.title} in ESP32 Lab`}
                    className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] text-md-on-primary bg-md-primary hover:brightness-110 rounded-full m3-elev-1 transition-all shrink-0"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                </div>

                {/* API Signature Code Block with Copy to Clipboard */}
                <div className="flex items-center justify-between gap-2 font-mono text-xs text-md-on-tertiary-container bg-md-tertiary-container/50 border border-md-tertiary/20 rounded-2xl pl-3.5 pr-2 py-2">
                  <div className="min-w-0 overflow-x-auto whitespace-nowrap">
                    {highlightMatch(entry.signature, searchTokens)}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(`sig-${entry.id}`, entry.signature)}
                    aria-label={`Copy ${entry.title} signature to clipboard`}
                    title={copiedId === `sig-${entry.id}` ? 'Copied!' : 'Copy to Clipboard'}
                    className="m3-pressable inline-flex items-center justify-center w-8 h-8 rounded-xl bg-md-card/85 hover:bg-md-card text-md-on-surface border border-md-outline-variant/50 transition-colors shrink-0"
                  >
                    {copiedId === `sig-${entry.id}` ? (
                      <Check className="w-3.5 h-3.5 text-md-primary" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <p className="text-sm text-md-on-surface-variant leading-relaxed">
                  {highlightMatch(entry.summary, searchTokens)}
                </p>

                {entry.pythonDiff && (
                  <p className="text-xs text-md-on-surface-variant bg-md-surface-container-low border border-md-outline-variant/40 rounded-2xl px-3.5 py-2.5">
                    <strong className="font-semibold text-md-on-surface">MicroPython Note: </strong>
                    {highlightMatch(entry.pythonDiff, searchTokens)}
                  </p>
                )}

                {/* MicroPython Code Block with Copy to Clipboard Header */}
                <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 bg-slate-900/90 border-b border-slate-800">
                    <span className="font-mono text-[11px] font-medium text-slate-400">
                      MicroPython · main.py
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy(entry.id, entry.code)}
                      title={copiedId === entry.id ? 'Copied to Clipboard!' : 'Copy to Clipboard'}
                      aria-label={`Copy ${entry.title} code to clipboard`}
                      className="m3-pressable inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors shrink-0"
                    >
                      {copiedId === entry.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </button>
                  </div>
                  <pre className="p-4 text-slate-100 font-mono text-xs leading-5 overflow-x-auto">
                    <code>{entry.code}</code>
                  </pre>
                </div>
              </div>

              <ul className="pt-2 border-t border-md-outline-variant/40 space-y-1 text-xs text-md-on-surface-variant list-disc list-inside">
                {entry.notes.map((n, idx) => (
                  <li key={idx}>{highlightMatch(n, searchTokens)}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
