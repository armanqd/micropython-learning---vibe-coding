import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Heart,
  Play,
  RotateCcw,
  Search,
  Square,
  X,
} from 'lucide-react';
import { SYNTAX_LIBRARY } from '../data/syntaxLibrary';
import { fuzzySearchSyntaxLibrary, type FuzzyMatchResult } from '../utils/fuzzySearch';
import {
  createInitialEsp32State,
  createInitialHardwareInputs,
  MicroPythonEngine,
} from '../engine/micropythonInterpreter';
import type { SyntaxCategory, SyntaxEntry } from '../types/micropython';

interface SyntaxViewProps {
  onTryInLab: (code: string) => void;
  requestedEntry?: { id: string; key: number } | null;
}

const BOOKMARK_STORAGE_KEY = 'micropy_lab_syntax_bookmarks_v1';

type CategoryTab = 'All' | 'Bookmarked' | SyntaxCategory;

const CATEGORIES: CategoryTab[] = [
  'All',
  'Bookmarked',
  'Keywords & Flow',
  'Data Types & Operators',
  'Built-in Functions',
  'machine Module',
  'Timing & System',
  'Sensors & Displays',
  'Networking',
];

const QUICK_SEARCH_TERMS = [
  'print',
  'if',
  'for',
  'while',
  'def',
  'list',
  'dict',
  'Pin',
  'PWM',
  'ADC',
  'I2C',
  'ticks_ms',
  'waveshare',
];

function getBucketLetter(headword: string): string {
  const first = headword.trim().charAt(0).toUpperCase();
  if (first >= 'A' && first <= 'Z') return first;
  return '#';
}

function loadSavedIds(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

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

function highlightByIndices(text: string, indices: number[]) {
  if (!indices || indices.length === 0) return text;
  const idxSet = new Set(indices);
  const segments: Array<{ text: string; hit: boolean }> = [];
  for (let i = 0; i < text.length; i++) {
    const hit = idxSet.has(i);
    const last = segments[segments.length - 1];
    if (last && last.hit === hit) {
      last.text += text[i];
    } else {
      segments.push({ text: text[i], hit });
    }
  }
  return segments.map((seg, idx) =>
    seg.hit ? (
      <mark
        key={idx}
        className="bg-md-primary-container text-md-on-primary-container rounded px-0.5 font-semibold"
      >
        {seg.text}
      </mark>
    ) : (
      seg.text
    )
  );
}

export function SyntaxView({ onTryInLab, requestedEntry }: SyntaxViewProps) {
  const [category, setCategory] = useState<CategoryTab>('All');
  const [letterFilter, setLetterFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedIds());
  const [selectedId, setSelectedId] = useState<string>(
    requestedEntry?.id ?? SYNTAX_LIBRARY[0]?.id ?? ''
  );
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [isRunningPreview, setIsRunningPreview] = useState(false);
  const [previewOutputs, setPreviewOutputs] = useState<string[]>([]);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [hasRunPreview, setHasRunPreview] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const indexContainerRef = useRef<HTMLDivElement | null>(null);
  const stopFlagRef = useRef(false);

  useEffect(() => {
    if (!requestedEntry) return;
    const exists = SYNTAX_LIBRARY.some((e) => e.id === requestedEntry.id);
    if (!exists) return;
    setCategory('All');
    setLetterFilter('All');
    setQuery('');
    setSelectedId(requestedEntry.id);
    if (window.innerWidth < 1024) {
      setMobileDetailOpen(true);
    }
    requestAnimationFrame(() => {
      const targetRow = indexContainerRef.current?.querySelector(
        `[data-syntax-id="${requestedEntry.id}"]`
      );
      if (targetRow instanceof HTMLElement) {
        targetRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  }, [requestedEntry]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage failures
    }
  }, [savedIds]);

  // Press '/' anywhere outside an input to focus the dictionary search bar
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
      } else if (e.key === 'Escape' && mobileDetailOpen) {
        setMobileDetailOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileDetailOpen]);

  useEffect(() => {
    return () => {
      stopFlagRef.current = true;
    };
  }, []);

  const sortedLibrary = useMemo(() => {
    return [...SYNTAX_LIBRARY].sort((a, b) => {
      const ba = getBucketLetter(a.headword);
      const bb = getBucketLetter(b.headword);
      if (ba === '#' && bb !== '#') return -1;
      if (ba !== '#' && bb === '#') return 1;
      return a.headword.localeCompare(b.headword);
    });
  }, []);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    for (const entry of sortedLibrary) {
      if (category === 'Bookmarked') {
        if (!savedIds.includes(entry.id)) continue;
      } else if (category !== 'All' && entry.category !== category) {
        continue;
      }
      set.add(getBucketLetter(entry.headword));
    }
    const letters = Array.from(set).sort((a, b) => {
      if (a === '#') return -1;
      if (b === '#') return 1;
      return a.localeCompare(b);
    });
    return ['All', ...letters];
  }, [sortedLibrary, category, savedIds]);

  const searchTokens = useMemo(
    () =>
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean),
    [query]
  );

  const preFiltered = useMemo(() => {
    return sortedLibrary.filter((entry) => {
      if (category === 'Bookmarked') {
        if (!savedIds.includes(entry.id)) return false;
      } else if (category !== 'All' && entry.category !== category) {
        return false;
      }
      if (letterFilter !== 'All' && getBucketLetter(entry.headword) !== letterFilter) return false;
      return true;
    });
  }, [sortedLibrary, category, savedIds, letterFilter]);

  const fuzzyResults = useMemo<FuzzyMatchResult[]>(() => {
    return fuzzySearchSyntaxLibrary(preFiltered, query);
  }, [preFiltered, query]);

  const filtered = useMemo(() => fuzzyResults.map((r) => r.entry), [fuzzyResults]);
  const isFuzzySearching = searchTokens.length > 0;

  const matchIndicesMap = useMemo(() => {
    const map = new Map<string, { headword: number[]; title: number[] }>();
    for (const res of fuzzyResults) {
      map.set(res.entry.id, {
        headword: res.headwordMatchIndices,
        title: res.titleMatchIndices,
      });
    }
    return map;
  }, [fuzzyResults]);

  const groupedEntries = useMemo(() => {
    const groups: Array<{ letter: string; items: SyntaxEntry[] }> = [];
    for (const entry of filtered) {
      const letter = getBucketLetter(entry.headword);
      const last = groups[groups.length - 1];
      if (!last || last.letter !== letter) {
        groups.push({ letter, items: [entry] });
      } else {
        last.items.push(entry);
      }
    }
    return groups;
  }, [filtered]);

  // When typing a fuzzy query, automatically preview the highest-ranked match if the current selection fell out
  useEffect(() => {
    if (isFuzzySearching && filtered.length > 0 && !filtered.some((e) => e.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [isFuzzySearching, filtered, selectedId]);

  const activeEntry = useMemo(
    () =>
      filtered.find((e) => e.id === selectedId) ??
      filtered[0] ??
      SYNTAX_LIBRARY.find((e) => e.id === selectedId) ??
      SYNTAX_LIBRARY[0],
    [filtered, selectedId]
  );

  // Reset preview output when changing selected entry
  useEffect(() => {
    stopFlagRef.current = true;
    setIsRunningPreview(false);
    setPreviewOutputs([]);
    setPreviewError(null);
    setHasRunPreview(false);
  }, [activeEntry.id]);

  // Reset letter filter if unavailable after category change
  useEffect(() => {
    if (letterFilter !== 'All' && !availableLetters.includes(letterFilter)) {
      setLetterFilter('All');
    }
  }, [availableLetters, letterFilter]);

  const toggleSaved = (id: string) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSelectEntry = (id: string, openMobileSheet = true) => {
    setSelectedId(id);
    if (openMobileSheet) {
      setMobileDetailOpen(true);
    }
  };

  const handleJumpSeeAlso = (targetId: string) => {
    const target = SYNTAX_LIBRARY.find((e) => e.id === targetId);
    if (!target) return;
    // Ensure target won't be hidden by active filters
    if (category === 'Bookmarked' && !savedIds.includes(target.id)) setCategory('All');
    else if (category !== 'All' && category !== 'Bookmarked' && target.category !== category) setCategory('All');
    if (letterFilter !== 'All' && getBucketLetter(target.headword) !== letterFilter) {
      setLetterFilter('All');
    }
    if (query.trim() !== '') setQuery('');
    setSelectedId(target.id);
  };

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

  const handleRunPreview = async (entry: SyntaxEntry) => {
    if (entry.runnable === false || isRunningPreview) return;
    stopFlagRef.current = false;
    setIsRunningPreview(true);
    setPreviewOutputs([]);
    setPreviewError(null);
    setHasRunPreview(true);

    const freshState = createInitialEsp32State();
    const engine = new MicroPythonEngine({
      initialState: freshState,
      getInputs: () => createInitialHardwareInputs(),
      onStateChange: () => {
        // Preview runs headless inside dictionary
      },
      onPrint: (txt) => {
        setPreviewOutputs((prev) => [...prev, txt]);
      },
      shouldStop: () => stopFlagRef.current,
    });

    try {
      await engine.runScript(entry.code);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsRunningPreview(false);
    }
  };

  const handleResetFilters = () => {
    setQuery('');
    setCategory('All');
    setLetterFilter('All');
  };

  const hasActiveFilters =
    query.trim() !== '' || category !== 'All' || letterFilter !== 'All';

  const renderDefinitionBody = (entry: SyntaxEntry, isMobileSheet = false) => {
    const isSaved = savedIds.includes(entry.id);
    const seeAlsoEntries = (entry.seeAlso ?? [])
      .map((id) => SYNTAX_LIBRARY.find((e) => e.id === id))
      .filter((item): item is SyntaxEntry => Boolean(item));

    return (
      <div className="space-y-5">
        {/* Headword Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-md-on-surface-variant">
              <span>{entry.partOfSpeech}</span>
              <span aria-hidden="true">·</span>
              <span>{entry.category}</span>
            </div>
            <h2 className="font-mono text-xl sm:text-2xl font-bold text-md-on-surface break-words">
              {isFuzzySearching
                ? highlightByIndices(
                    entry.headword,
                    matchIndicesMap.get(entry.id)?.headword ?? []
                  )
                : entry.headword}
            </h2>
            <p className="text-sm font-medium text-md-on-surface-variant">
              {isFuzzySearching
                ? highlightByIndices(
                    entry.title,
                    matchIndicesMap.get(entry.id)?.title ?? []
                  )
                : entry.title}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => toggleSaved(entry.id)}
              aria-pressed={isSaved}
              aria-label={isSaved ? `Remove ${entry.headword} from favorites` : `Favorite ${entry.headword}`}
              title={isSaved ? 'Bookmarked favorite' : 'Add to Bookmarked'}
              className={`m3-pressable inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full transition-colors ${
                isSaved
                  ? 'bg-rose-500/12 text-rose-500'
                  : 'bg-md-surface-container text-md-on-surface-variant hover:text-rose-500 hover:bg-md-surface-container-high'
              }`}
            >
              <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
            </button>

            {!isMobileSheet && (
              <button
                type="button"
                onClick={() => onTryInLab(entry.code)}
                className="m3-pressable inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-semibold text-md-on-primary bg-md-primary hover:brightness-110 rounded-full m3-elev-1 transition-all whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Try in Lab</span>
              </button>
            )}
          </div>
        </div>

        {/* Syntax Pattern Box */}
        <div className="flex items-center justify-between gap-2 font-mono text-xs text-md-on-tertiary-container bg-md-tertiary-container/50 rounded-2xl pl-4 pr-2 py-2.5">
          <pre className="min-w-0 overflow-x-auto whitespace-pre-wrap leading-relaxed">
            {highlightMatch(entry.signature, searchTokens)}
          </pre>
          <button
            type="button"
            onClick={() => void handleCopy(`sig-${entry.id}`, entry.signature)}
            aria-label={`Copy ${entry.headword} syntax pattern`}
            title={copiedId === `sig-${entry.id}` ? 'Copied!' : 'Copy syntax pattern'}
            className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-xl bg-md-card/90 hover:bg-md-card text-md-on-surface transition-colors shrink-0"
          >
            {copiedId === `sig-${entry.id}` ? (
              <Check className="w-3.5 h-3.5 text-md-primary" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Plain-English Definition */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-md-on-surface">Definition</h3>
          <p className="text-sm text-md-on-surface-variant leading-relaxed">
            {highlightMatch(entry.summary, searchTokens)}
          </p>
          {entry.returns && (
            <p className="text-xs text-md-on-surface-variant">
              <strong className="font-semibold text-md-on-surface">Returns: </strong>
              {entry.returns}
            </p>
          )}
        </div>

        {/* Parameters / Syntax Parts */}
        {entry.params && entry.params.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-md-outline-variant/40">
            <h3 className="text-xs font-semibold text-md-on-surface">Syntax Parts</h3>
            <dl className="divide-y divide-md-outline-variant/30 text-xs">
              {entry.params.map((p) => (
                <div key={p.name} className="py-2 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4">
                  <dt className="font-mono font-semibold text-md-primary sm:w-32 shrink-0">
                    {p.name}
                  </dt>
                  <dd className="text-md-on-surface-variant leading-relaxed">{p.meaning}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {/* MicroPython vs CPython Difference */}
        {entry.pythonDiff && (
          <div className="rounded-2xl bg-md-surface-container-low px-4 py-3 text-xs text-md-on-surface-variant leading-relaxed">
            <strong className="font-semibold text-md-on-surface">MicroPython Note: </strong>
            {highlightMatch(entry.pythonDiff, searchTokens)}
          </div>
        )}

        {/* Runnable Example */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-md-on-surface">Example</h3>
            <div className="flex items-center gap-1.5">
              {entry.runnable !== false && (
                isRunningPreview ? (
                  <button
                    type="button"
                    onClick={() => {
                      stopFlagRef.current = true;
                    }}
                    className="m3-pressable inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold bg-md-error text-white whitespace-nowrap"
                  >
                    <Square className="w-3 h-3" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleRunPreview(entry)}
                    className="m3-pressable inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold bg-md-secondary-container text-md-on-secondary-container hover:brightness-95 transition-all whitespace-nowrap"
                  >
                    <Play className="w-3 h-3" />
                    <span>Run Example</span>
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => void handleCopy(entry.id, entry.code)}
                className="m3-pressable inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full text-xs font-medium bg-md-surface-container text-md-on-surface hover:bg-md-surface-container-high transition-colors whitespace-nowrap"
              >
                {copiedId === entry.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-md-primary" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-950 overflow-hidden">
            <pre className="p-4 text-slate-100 font-mono text-xs leading-5 overflow-x-auto">
              <code>{entry.code}</code>
            </pre>
          </div>

          {hasRunPreview && (
            <div className="rounded-2xl bg-slate-900 text-slate-100 px-4 py-3 font-mono text-xs space-y-1">
              <div className="text-[11px] text-slate-400 font-sans font-medium">
                Serial Output
              </div>
              {previewError ? (
                <div className="text-rose-400">{previewError}</div>
              ) : previewOutputs.length === 0 ? (
                <div className="text-slate-400">
                  {isRunningPreview ? 'Running...' : 'Finished with no console output.'}
                </div>
              ) : (
                previewOutputs.map((line, i) => (
                  <div key={i} className="whitespace-pre-wrap break-words text-emerald-300">
                    {line}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Notes */}
        {entry.notes.length > 0 && (
          <div className="pt-3 border-t border-md-outline-variant/40 space-y-1.5">
            <h3 className="text-xs font-semibold text-md-on-surface">Usage Notes</h3>
            <ul className="space-y-1 text-xs text-md-on-surface-variant list-disc list-inside leading-relaxed">
              {entry.notes.map((n, idx) => (
                <li key={idx}>{highlightMatch(n, searchTokens)}</li>
              ))}
            </ul>
          </div>
        )}

        {/* See Also Cross-References */}
        {seeAlsoEntries.length > 0 && (
          <div className="pt-3 border-t border-md-outline-variant/40 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-md-on-surface">See also:</span>
            {seeAlsoEntries.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => handleJumpSeeAlso(rel.id)}
                className="m3-pressable inline-flex items-center min-h-[34px] px-3 py-1 rounded-full bg-md-surface-container text-xs font-mono text-md-primary hover:bg-md-secondary-container hover:text-md-on-secondary-container transition-colors whitespace-nowrap"
              >
                {rel.headword}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Top Header & Prominent Fuzzy-Search Input Bar */}
      <div className="space-y-4 pb-5 border-b border-md-outline-variant/50">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-md-on-surface-variant">
              <span>Syntax Dictionary</span>
              <span aria-hidden="true">·</span>
              <span>MicroPython &amp; ESP32</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {filtered.length} of {SYNTAX_LIBRARY.length} entries
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-md-on-surface text-balance">
              MicroPython Syntax Dictionary
            </h1>
          </div>
        </div>

        {/* Dedicated Top Fuzzy-Search Input Field */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-md-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            inputMode="search"
            role="searchbox"
            value={query}
            onChange={(e) => {
              const nextVal = e.target.value;
              setQuery(nextVal);
              if (nextVal.trim()) {
                const top = fuzzySearchSyntaxLibrary(preFiltered, nextVal)[0];
                if (top) setSelectedId(top.entry.id);
              }
            }}
            onKeyDown={(e) => {
              if (filtered.length === 0) return;
              const curIdx = filtered.findIndex((item) => item.id === activeEntry.id);
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                const next = filtered[(curIdx + 1) % filtered.length];
                if (next) setSelectedId(next.id);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                const prev = filtered[(curIdx - 1 + filtered.length) % filtered.length];
                if (prev) setSelectedId(prev.id);
              } else if (e.key === 'Enter' && filtered[0]) {
                e.preventDefault();
                const target = filtered.find((item) => item.id === activeEntry.id) ?? filtered[0];
                handleSelectEntry(target.id, window.innerWidth < 1024);
              } else if (e.key === 'Escape' && query) {
                setQuery('');
              }
            }}
            placeholder="Fuzzy search MicroPython functions, modules, or keywords (e.g. Pin, tkms, machne, PWM)..."
            aria-label="Fuzzy search MicroPython functions and modules"
            className="w-full min-h-[48px] pl-11 pr-20 py-2.5 text-sm bg-md-surface-container-high rounded-full text-md-on-surface placeholder:text-md-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-md-primary"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                searchInputRef.current?.focus();
              }}
              aria-label="Clear fuzzy search"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container-highest hover:text-md-on-surface transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center justify-center absolute right-4 top-1/2 -translate-y-1/2 px-2 py-0.5 text-[10px] font-mono text-md-on-surface-variant bg-md-card rounded-md pointer-events-none">
              /
            </kbd>
          )}
        </div>

        {/* Quick Lookup Words */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5">
          <span className="text-[11px] font-medium text-md-on-surface-variant mr-1 whitespace-nowrap shrink-0">
            Quick lookup:
          </span>
          {QUICK_SEARCH_TERMS.map((term) => {
            const active = query.trim().toLowerCase() === term.toLowerCase();
            return (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(active ? '' : term)}
                className={`min-h-[34px] px-3 py-1 rounded-full font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-md-primary text-md-on-primary font-semibold'
                    : 'bg-md-surface-container-low text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
                }`}
              >
                {term}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Tabs + Reset */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filter dictionary by category"
          className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-2 -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5 min-w-0"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            const isBookmarkedTab = cat === 'Bookmarked';
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat)}
                className={`m3-pressable inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? isBookmarkedTab
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-md-secondary-container text-md-on-secondary-container'
                    : 'bg-md-surface-container-low text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
                }`}
              >
                {isBookmarkedTab ? (
                  <Heart className={`w-3.5 h-3.5 ${active || savedIds.length > 0 ? 'fill-current text-rose-500' : ''}`} />
                ) : (
                  active && <Check className="w-3.5 h-3.5" />
                )}
                <span>{cat}</span>
                {isBookmarkedTab && (
                  <span className="font-mono text-[11px] opacity-80 tabular-nums">
                    ({savedIds.length})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            title="Reset all filters"
            aria-label="Reset all filters"
            className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full text-md-primary bg-md-primary-container/50 hover:bg-md-primary-container transition-colors shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* A-Z Dictionary Alphabet Bar */}
      <div
        role="navigation"
        aria-label="Alphabetical index"
        className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1 -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5"
      >
        {availableLetters.map((letter) => {
          const active = letterFilter === letter;
          return (
            <button
              key={letter}
              type="button"
              onClick={() => setLetterFilter(letter)}
              aria-pressed={active}
              className={`m3-pressable min-w-[36px] min-h-[36px] px-2.5 rounded-xl font-mono text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-md-primary text-md-on-primary'
                  : 'bg-md-surface-container-low text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
              }`}
            >
              {letter}
            </button>
          );
        })}
      </div>

      {/* Empty State or Dictionary Two-Pane Master-Detail */}
      {filtered.length === 0 ? (
        <div className="bg-md-card rounded-[24px] border border-md-outline-variant/50 p-8 text-center space-y-3">
          <BookOpen className="w-7 h-7 text-md-outline mx-auto" />
          <p className="text-sm text-md-on-surface-variant">
            {category === 'Bookmarked' && savedIds.length === 0
              ? 'No bookmarked syntax yet. Tap the heart icon next to any command to save it here.'
              : `No dictionary entries match "${query || category}".`}
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="m3-pressable inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded-full bg-md-secondary-container text-md-on-secondary-container text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Show all {SYNTAX_LIBRARY.length} entries</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Best Matches (when fuzzy searching) or Alphabetical Dictionary Index */}
          <section
            aria-label="Dictionary index"
            className="lg:col-span-5 bg-md-card rounded-[24px] border border-md-outline-variant/50 overflow-hidden"
          >
            <div
              ref={indexContainerRef}
              className="divide-y divide-md-outline-variant/35 lg:max-h-[74vh] lg:overflow-y-auto"
            >
              {isFuzzySearching ? (
                <div>
                  <div className="sticky top-0 z-10 px-5 py-2 bg-md-surface-container-low/95 backdrop-blur-sm border-b border-md-outline-variant/30 flex items-center justify-between text-xs font-medium text-md-primary">
                    <span>Best Matches</span>
                    <span className="text-[11px] font-mono font-normal text-md-on-surface-variant tabular-nums">
                      {filtered.length}
                    </span>
                  </div>
                  <div className="divide-y divide-md-outline-variant/25">
                    {filtered.map((entry) => {
                      const isSelected = activeEntry.id === entry.id;
                      const isSaved = savedIds.includes(entry.id);
                      const indices = matchIndicesMap.get(entry.id);
                      return (
                        <div
                          key={entry.id}
                          className={`flex items-center gap-2 pr-2 transition-colors ${
                            isSelected
                              ? 'bg-md-secondary-container/70 text-md-on-secondary-container'
                              : 'hover:bg-md-surface-container-low text-md-on-surface'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectEntry(entry.id, true)}
                            aria-current={isSelected ? 'true' : undefined}
                            className="flex-1 min-w-0 text-left px-5 py-3.5 min-h-[64px] space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-sm font-semibold truncate">
                                {highlightByIndices(entry.headword, indices?.headword ?? [])}
                              </span>
                              <span className="text-[11px] text-md-on-surface-variant shrink-0">
                                {entry.partOfSpeech}
                              </span>
                            </div>
                            <p className="text-xs text-md-on-surface-variant line-clamp-1">
                              {highlightByIndices(entry.title, indices?.title ?? [])}
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleSaved(entry.id)}
                            aria-pressed={isSaved}
                            aria-label={isSaved ? `Remove ${entry.headword} from favorites` : `Favorite ${entry.headword}`}
                            title={isSaved ? 'Bookmarked favorite' : 'Add to Bookmarked'}
                            className="m3-pressable inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-md-on-surface-variant hover:text-rose-500 hover:bg-md-surface-container transition-colors shrink-0"
                          >
                            <Heart className={`w-4 h-4 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSelectEntry(entry.id, true)}
                            aria-label={`Open ${entry.headword}`}
                            className="lg:hidden m3-pressable inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-full text-md-on-surface-variant shrink-0"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                groupedEntries.map((group) => (
                  <div key={group.letter}>
                    <div className="sticky top-0 z-10 px-5 py-2 bg-md-surface-container-low/95 backdrop-blur-sm border-b border-md-outline-variant/30 flex items-center justify-between text-xs font-mono font-bold text-md-primary">
                      <span>{group.letter === '#' ? '# Symbols' : group.letter}</span>
                      <span className="text-[11px] font-normal text-md-on-surface-variant tabular-nums">
                        {group.items.length}
                      </span>
                    </div>

                    <div className="divide-y divide-md-outline-variant/25">
                      {group.items.map((entry) => {
                        const isSelected = activeEntry.id === entry.id;
                        const isSaved = savedIds.includes(entry.id);
                        return (
                          <div
                            key={entry.id}
                            data-syntax-id={entry.id}
                            className={`flex items-center gap-2 pr-2 transition-colors ${
                              isSelected
                                ? 'bg-md-secondary-container/70 text-md-on-secondary-container'
                                : 'hover:bg-md-surface-container-low text-md-on-surface'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectEntry(entry.id, true)}
                              aria-current={isSelected ? 'true' : undefined}
                              className="flex-1 min-w-0 text-left px-5 py-3.5 min-h-[64px] space-y-0.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-sm font-semibold truncate">
                                  {entry.headword}
                                </span>
                                <span className="text-[11px] text-md-on-surface-variant shrink-0">
                                  {entry.partOfSpeech}
                                </span>
                              </div>
                              <p className="text-xs text-md-on-surface-variant line-clamp-1">
                                {entry.summary}
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleSaved(entry.id)}
                              aria-pressed={isSaved}
                              aria-label={isSaved ? `Remove ${entry.headword} from favorites` : `Favorite ${entry.headword}`}
                              title={isSaved ? 'Bookmarked favorite' : 'Add to Bookmarked'}
                              className="m3-pressable inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-md-on-surface-variant hover:text-rose-500 hover:bg-md-surface-container transition-colors shrink-0"
                            >
                              <Heart className={`w-4 h-4 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSelectEntry(entry.id, true)}
                              aria-label={`Open ${entry.headword}`}
                              className="lg:hidden m3-pressable inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-full text-md-on-surface-variant shrink-0"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Right Column (Desktop): Sticky Full Dictionary Definition */}
          <section
            aria-label="Dictionary entry definition"
            className="hidden lg:block lg:col-span-7 lg:sticky lg:top-20 bg-md-card rounded-[24px] border border-md-outline-variant/50 p-6"
          >
            {renderDefinitionBody(activeEntry, false)}
          </section>
        </div>
      )}

      {/* Mobile Material 3 Bottom Sheet Definition Drawer */}
      {mobileDetailOpen && activeEntry && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
          onClick={() => setMobileDetailOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Dictionary entry for ${activeEntry.headword}`}
        >
          <div
            className="w-full max-h-[88vh] bg-md-card rounded-t-[28px] flex flex-col overflow-hidden m3-elev-2"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle + Sheet Close Bar */}
            <div className="pt-3 pb-2 px-5 border-b border-md-outline-variant/40 flex flex-col items-center gap-2 shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-md-outline-variant" aria-hidden="true" />
              <div className="w-full flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-md-on-surface-variant">
                  Dictionary Entry
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDetailOpen(false)}
                  aria-label="Close dictionary entry"
                  className="m3-pressable inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-md-surface-container text-md-on-surface hover:bg-md-surface-container-high transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {renderDefinitionBody(activeEntry, true)}
            </div>

            {/* Thumb-Zone Bottom CTA Bar */}
            <div className="p-4 border-t border-md-outline-variant/40 bg-md-card flex items-center gap-2.5 shrink-0">
              {activeEntry.runnable !== false && (
                <button
                  type="button"
                  onClick={() => void handleRunPreview(activeEntry)}
                  disabled={isRunningPreview}
                  className="m3-pressable flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-full bg-md-secondary-container text-md-on-secondary-container text-xs font-semibold whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  <span>{isRunningPreview ? 'Running...' : 'Run Example'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileDetailOpen(false);
                  onTryInLab(activeEntry.code);
                }}
                className="m3-pressable flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-full bg-md-primary text-md-on-primary text-xs font-semibold m3-elev-1 whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                <span>Try in Lab</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
