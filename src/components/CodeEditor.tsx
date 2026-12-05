import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type SyntheticEvent,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Redo2,
  Sparkles,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getMicroPythonCompletions,
  lintMicroPythonCode,
  type AutocompleteItem,
  type SyntaxDiagnostic,
} from '../engine/micropythonLinter';
import { findHoveredSyntaxEntry } from '../utils/syntaxLookup';
import type { Esp32BoardSpec, SyntaxEntry } from '../types/micropython';

const EDITOR_FONT_STORAGE_KEY = 'micropy_lab_editor_font_v1';

function loadEditorFontSize(): number {
  try {
    const raw = Number(localStorage.getItem(EDITOR_FONT_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 11 && raw <= 18) return Math.round(raw);
  } catch {
    // Ignore storage failures
  }
  return 13;
}

export function extractPinsFromCodeLine(lineText: string): number[] {
  const pins = new Set<number>();
  const pattern =
    /\b(?:Pin|GPIO|IO)\s*\(?\s*(\d{1,2})\b|\b(?:scl|sda|sck|mosi|miso|cs|dc|rst|bl|trig|echo|tx|rx|clk|dt|sw)\s*=\s*(?:Pin\s*\()?\s*(\d{1,2})\b/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(lineText)) !== null) {
    const num = Number(match[1] ?? match[2]);
    if (Number.isInteger(num) && num >= 0 && num <= 48) {
      pins.add(num);
    }
  }
  return Array.from(pins);
}

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  minHeightClass?: string;
  ariaLabel?: string;
  breakpoints?: Set<number>;
  onToggleBreakpoint?: (lineNumber: number) => void;
  activeDebugLine?: number | null;
  enableSyntaxAssist?: boolean;
  boardSpec?: Esp32BoardSpec;
  onCursorChange?: (pos: number) => void;
  onCursorPinsChange?: (pins: number[]) => void;
  highlightedPin?: number | null;
  externalJumpPin?: { pin: number; key: number } | null;
  externalCaret?: { pos: number; key: number } | null;
  filenameLabel?: string;
  extraModules?: string[];
  showAccessoryBar?: boolean;
  onOpenSyntaxEntry?: (entryId: string) => void;
}

interface HoverTooltipState {
  entry: SyntaxEntry;
  qualifiedName: string;
  line: number;
  startCol: number;
  endCol: number;
  top: number;
  left: number;
  placeBelow: boolean;
  highlightLeftPx: number;
  highlightWidthPx: number;
}

interface AccessoryToken {
  label: string;
  insert: string;
  pairClose?: string;
  caretOffset?: number;
  title: string;
}

const ACCESSORY_TOKENS: AccessoryToken[] = [
  { label: 'Tab', insert: '    ', title: 'Insert 4 spaces indent' },
  { label: '()', insert: '(', pairClose: ')', title: 'Insert parentheses' },
  { label: ':', insert: ':', title: 'Insert colon' },
  { label: '=', insert: ' = ', title: 'Insert assignment' },
  { label: '_', insert: '_', title: 'Insert underscore' },
  { label: '[]', insert: '[', pairClose: ']', title: 'Insert brackets' },
  { label: "''", insert: "'", pairClose: "'", title: 'Insert string quotes' },
  { label: '#', insert: '# ', title: 'Insert comment' },
  { label: 'Pin()', insert: 'Pin(', pairClose: ')', title: 'Insert machine Pin call' },
  { label: 'sleep()', insert: 'sleep(', pairClose: ')', title: 'Insert sleep call' },
];

export function CodeEditor({
  value,
  onChange,
  readOnly = false,
  minHeightClass = 'min-h-[300px]',
  ariaLabel = 'MicroPython code editor',
  breakpoints,
  onToggleBreakpoint,
  activeDebugLine = null,
  enableSyntaxAssist = false,
  boardSpec,
  onCursorChange,
  onCursorPinsChange,
  highlightedPin = null,
  externalJumpPin = null,
  externalCaret = null,
  filenameLabel = 'main.py',
  extraModules,
  showAccessoryBar = true,
  onOpenSyntaxEntry,
}: CodeEditorProps) {
  const editorRootRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const lines = value.split('\n');

  const [fontSize, setFontSize] = useState<number>(loadEditorFontSize);
  const lineHeightPx = Math.round(fontSize * 1.75);

  const [completions, setCompletions] = useState<AutocompleteItem[]>([]);
  const [replaceStart, setReplaceStart] = useState(0);
  const [cursorPos, setCursorPos] = useState(0);
  const [selectedCompletionIdx, setSelectedCompletionIdx] = useState(0);
  const [popupCoords, setPopupCoords] = useState<{ top: number; left: number }>({
    top: 40,
    left: 64,
  });

  // Hover documentation tooltip state & timers
  const [hoverMatch, setHoverMatch] = useState<HoverTooltipState | null>(null);
  const hoverOpenTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const isPointerOverTooltipRef = useRef(false);
  const charWidthCacheRef = useRef<{ font: string; width: number } | null>(null);

  // Clean edit history for touch Undo/Redo bar
  const undoStackRef = useRef<string[]>([]);
  const redoStackRef = useRef<string[]>([]);
  const lastCommittedValueRef = useRef<string>(value);
  const [, setHistoryTick] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(EDITOR_FONT_STORAGE_KEY, String(fontSize));
    } catch {
      // Ignore storage errors
    }
  }, [fontSize]);

  useEffect(() => {
    if (value !== lastCommittedValueRef.current) {
      undoStackRef.current = [];
      redoStackRef.current = [];
      lastCommittedValueRef.current = value;
      setHistoryTick((t) => t + 1);
    }
  }, [value]);

  const commitInternalChange = (nextValue: string) => {
    if (nextValue === value) return;
    undoStackRef.current = [...undoStackRef.current.slice(-59), value];
    redoStackRef.current = [];
    lastCommittedValueRef.current = nextValue;
    setHistoryTick((t) => t + 1);
    onChange(nextValue);
  };

  const handleUndo = () => {
    if (readOnly || undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current.slice(-59), value];
    lastCommittedValueRef.current = prev;
    setHistoryTick((t) => t + 1);
    onChange(prev);
  };

  const handleRedo = () => {
    if (readOnly || redoStackRef.current.length === 0) return;
    const next = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current.slice(-59), value];
    lastCommittedValueRef.current = next;
    setHistoryTick((t) => t + 1);
    onChange(next);
  };

  const extraModulesSet = useMemo(
    () => (extraModules && extraModules.length > 0 ? new Set(extraModules) : undefined),
    [extraModules]
  );

  const diagnostics = useMemo(
    () => (enableSyntaxAssist ? lintMicroPythonCode(value, boardSpec, extraModulesSet) : []),
    [enableSyntaxAssist, value, boardSpec, extraModulesSet]
  );

  const diagnosticByLine = useMemo(() => {
    const map = new Map<number, SyntaxDiagnostic>();
    for (const d of diagnostics) {
      const existing = map.get(d.line);
      if (!existing || (existing.severity === 'warning' && d.severity === 'error')) {
        map.set(d.line, d);
      }
    }
    return map;
  }, [diagnostics]);

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  const { cursorLine, cursorCol } = useMemo(() => {
    if (cursorPos <= 0) return { cursorLine: 1, cursorCol: 1 };
    const slice = value.slice(0, cursorPos).split('\n');
    return {
      cursorLine: slice.length,
      cursorCol: (slice[slice.length - 1]?.length ?? 0) + 1,
    };
  }, [value, cursorPos]);

  const cursorLineText = lines[cursorLine - 1] ?? '';
  const cursorLinePins = useMemo(
    () => extractPinsFromCodeLine(cursorLineText),
    [cursorLineText]
  );

  const lastEmittedPinsKeyRef = useRef('');
  useEffect(() => {
    const key = cursorLinePins.join(',');
    if (key !== lastEmittedPinsKeyRef.current) {
      lastEmittedPinsKeyRef.current = key;
      onCursorPinsChange?.(cursorLinePins);
    }
  }, [cursorLinePins, onCursorPinsChange]);

  const highlightedPinLines = useMemo(() => {
    const set = new Set<number>();
    if (highlightedPin === null || highlightedPin === undefined) return set;
    lines.forEach((lineText, idx) => {
      if (extractPinsFromCodeLine(lineText).includes(highlightedPin)) {
        set.add(idx + 1);
      }
    });
    return set;
  }, [lines, highlightedPin]);

  const activeLineDiagnostic = diagnosticByLine.get(cursorLine);

  const clearHoverTimers = () => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const dismissHoverTooltip = () => {
    clearHoverTimers();
    isPointerOverTooltipRef.current = false;
    setHoverMatch(null);
  };

  useEffect(() => {
    return () => {
      clearHoverTimers();
    };
  }, []);

  const measureMonoCharWidth = (el: HTMLTextAreaElement): number => {
    const computed = getComputedStyle(el);
    const fontKey = computed.font || `${fontSize}px monospace`;
    if (charWidthCacheRef.current && charWidthCacheRef.current.font === fontKey) {
      return charWidthCacheRef.current.width;
    }
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = fontKey;
        const measured = ctx.measureText('MMMMMMMMMM').width / 10;
        if (measured > 0) {
          charWidthCacheRef.current = { font: fontKey, width: measured };
          return measured;
        }
      }
    } catch {
      // Fallback below
    }
    return fontSize * 0.602;
  };

  const scheduleHoverClose = (delayMs = 220) => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
    }
    hoverCloseTimerRef.current = window.setTimeout(() => {
      hoverCloseTimerRef.current = null;
      if (!isPointerOverTooltipRef.current) {
        setHoverMatch(null);
      }
    }, delayMs);
  };

  const handleTextareaMouseMove = (e: MouseEvent<HTMLTextAreaElement>) => {
    // Ignore touch-synthesized mousemove or active autocomplete popup
    const nativeEvt = e.nativeEvent as globalThis.MouseEvent & { pointerType?: string };
    if (nativeEvt.pointerType === 'touch' || completions.length > 0) {
      if (hoverMatch) dismissHoverTooltip();
      return;
    }

    const textarea = textareaRef.current;
    const root = editorRootRef.current;
    if (!textarea || !root) return;

    const rect = textarea.getBoundingClientRect();
    const rootRect = root.getBoundingClientRect();
    const computed = getComputedStyle(textarea);
    const padTop = parseFloat(computed.paddingTop) || 14;
    const padLeft = parseFloat(computed.paddingLeft) || 16;

    const yInContent = e.clientY - rect.top - padTop + textarea.scrollTop;
    const xInContent = e.clientX - rect.left - padLeft + textarea.scrollLeft;

    if (yInContent < 0 || xInContent < 0) {
      if (hoverOpenTimerRef.current !== null) {
        window.clearTimeout(hoverOpenTimerRef.current);
        hoverOpenTimerRef.current = null;
      }
      if (hoverMatch) scheduleHoverClose(220);
      return;
    }

    const rowIdx = Math.floor(yInContent / lineHeightPx);
    const lineText = lines[rowIdx];
    if (rowIdx < 0 || rowIdx >= lines.length || !lineText) {
      if (hoverOpenTimerRef.current !== null) {
        window.clearTimeout(hoverOpenTimerRef.current);
        hoverOpenTimerRef.current = null;
      }
      if (hoverMatch) scheduleHoverClose(220);
      return;
    }

    const charWidth = measureMonoCharWidth(textarea);
    const colIdx = Math.floor(xInContent / charWidth);
    const match = findHoveredSyntaxEntry(lineText, colIdx);

    if (!match) {
      if (hoverOpenTimerRef.current !== null) {
        window.clearTimeout(hoverOpenTimerRef.current);
        hoverOpenTimerRef.current = null;
      }
      if (hoverMatch) scheduleHoverClose(220);
      return;
    }

    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }

    const lineNum = rowIdx + 1;
    if (
      hoverMatch &&
      hoverMatch.line === lineNum &&
      hoverMatch.startCol === match.startCol &&
      hoverMatch.endCol === match.endCol &&
      hoverMatch.entry.id === match.entry.id
    ) {
      return;
    }

    const tokenLeftInTextarea = padLeft + match.startCol * charWidth - textarea.scrollLeft;
    const tokenTopInTextarea = padTop + rowIdx * lineHeightPx - textarea.scrollTop;
    const tokenLeftInRoot = rect.left - rootRect.left + tokenLeftInTextarea;
    const tokenTopInRoot = rect.top - rootRect.top + tokenTopInTextarea;

    const tooltipWidth = Math.min(320, Math.max(240, rootRect.width - 16));
    const left = Math.max(8, Math.min(tokenLeftInRoot, rootRect.width - tooltipWidth - 8));
    const placeBelow = tokenTopInRoot < 156;
    const top = placeBelow ? tokenTopInRoot + lineHeightPx + 6 : tokenTopInRoot - 6;

    const nextHover: HoverTooltipState = {
      entry: match.entry,
      qualifiedName: match.qualifiedName,
      line: lineNum,
      startCol: match.startCol,
      endCol: match.endCol,
      top,
      left,
      placeBelow,
      highlightLeftPx: tokenLeftInTextarea,
      highlightWidthPx: (match.endCol - match.startCol) * charWidth,
    };

    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
    }
    const openDelay = hoverMatch ? 75 : 160;
    hoverOpenTimerRef.current = window.setTimeout(() => {
      hoverOpenTimerRef.current = null;
      setHoverMatch(nextHover);
    }, openDelay);
  };

  const handleTextareaMouseLeave = () => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    if (hoverMatch) {
      scheduleHoverClose(220);
    }
  };

  const syncScroll = () => {
    if (hoverMatch) {
      dismissHoverTooltip();
    }
    if (textareaRef.current) {
      if (gutterRef.current) {
        gutterRef.current.scrollTop = textareaRef.current.scrollTop;
      }
      if (highlightRef.current) {
        highlightRef.current.scrollTop = textareaRef.current.scrollTop;
      }
    }
  };

  const computePopupPosition = (text: string, pos: number) => {
    const el = textareaRef.current;
    const before = text.slice(0, pos);
    const linesBefore = before.split('\n');
    const rowIdx = linesBefore.length - 1;
    const colIdx = linesBefore[linesBefore.length - 1].length;
    const scrollTop = el ? el.scrollTop : 0;
    const rawTop = 14 + (rowIdx + 1) * lineHeightPx - scrollTop;
    const top = Math.max(32, Math.min(rawTop, 210));
    const left = Math.max(56, Math.min(64 + colIdx * (fontSize * 0.6), 240));
    setPopupCoords({ top, left });
  };

  const refreshAutocomplete = (nextValue: string, pos: number, forceOpen = false) => {
    if (!enableSyntaxAssist || readOnly) {
      setCompletions([]);
      return;
    }
    const res = getMicroPythonCompletions(nextValue, pos, boardSpec, forceOpen);
    setCompletions(res.items);
    setReplaceStart(res.replaceStart);
    setCursorPos(pos);
    setSelectedCompletionIdx(0);
    if (res.items.length > 0) {
      dismissHoverTooltip();
      computePopupPosition(nextValue, pos);
    }
  };

  const applyCompletion = (item: AutocompleteItem) => {
    const el = textareaRef.current;
    const endPos = el ? el.selectionEnd : cursorPos;
    const next = value.slice(0, replaceStart) + item.insertText + value.slice(endPos);
    const nextCaret = replaceStart + item.insertText.length;
    commitInternalChange(next);
    setCompletions([]);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.selectionStart = textareaRef.current.selectionEnd = nextCaret;
        setCursorPos(nextCaret);
      }
    });
  };

  const jumpToLine = (lineNumber: number) => {
    const el = textareaRef.current;
    if (!el) return;
    const targetLines = value.split('\n').slice(0, lineNumber - 1);
    const charOffset = targetLines.reduce((sum, l) => sum + l.length + 1, 0);
    el.focus();
    el.selectionStart = el.selectionEnd = charOffset;
    setCursorPos(charOffset);
    onCursorChange?.(charOffset);
    el.scrollTop = Math.max(0, (lineNumber - 4) * lineHeightPx);
    syncScroll();
  };

  useEffect(() => {
    if (!externalCaret || externalCaret.key <= 0) return;
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(externalCaret.pos, el.value.length));
      el.focus();
      el.selectionStart = el.selectionEnd = clamped;
      setCursorPos(clamped);
      onCursorChange?.(clamped);
      const lineIdx = el.value.slice(0, clamped).split('\n').length;
      el.scrollTop = Math.max(0, (lineIdx - 6) * lineHeightPx);
      syncScroll();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCaret?.key]);

  useEffect(() => {
    if (!externalJumpPin || externalJumpPin.key <= 0) return;
    const firstMatchIdx = lines.findIndex((lineText) =>
      extractPinsFromCodeLine(lineText).includes(externalJumpPin.pin)
    );
    if (firstMatchIdx >= 0) {
      jumpToLine(firstMatchIdx + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalJumpPin?.key]);

  const handleChange = (nextValue: string, pos: number) => {
    if (hoverMatch) dismissHoverTooltip();
    commitInternalChange(nextValue);
    setCursorPos(pos);
    onCursorChange?.(pos);
    refreshAutocomplete(nextValue, pos, false);
  };

  const handleSelectionSync = (e: SyntheticEvent<HTMLTextAreaElement>) => {
    const pos = e.currentTarget.selectionStart;
    setCursorPos(pos);
    onCursorChange?.(pos);
  };

  const handleAccessoryInsert = (token: AccessoryToken) => {
    if (readOnly) return;
    const el = textareaRef.current;
    const start = el ? el.selectionStart : cursorPos;
    const end = el ? el.selectionEnd : cursorPos;
    const selected = value.slice(start, end);

    let next: string;
    let nextCaret: number;

    if (token.pairClose) {
      if (selected.length > 0) {
        next = value.slice(0, start) + token.insert + selected + token.pairClose + value.slice(end);
        nextCaret = start + token.insert.length + selected.length + token.pairClose.length;
      } else {
        next = value.slice(0, start) + token.insert + token.pairClose + value.slice(end);
        nextCaret = start + token.insert.length;
      }
    } else {
      next = value.slice(0, start) + token.insert + value.slice(end);
      nextCaret = start + token.insert.length;
    }

    commitInternalChange(next);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.selectionStart = textareaRef.current.selectionEnd = nextCaret;
        setCursorPos(nextCaret);
        onCursorChange?.(nextCaret);
      }
    });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' && hoverMatch) {
      dismissHoverTooltip();
    }
    if (readOnly) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      handleUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
      e.preventDefault();
      handleRedo();
      return;
    }

    if (enableSyntaxAssist && e.ctrlKey && e.code === 'Space') {
      e.preventDefault();
      refreshAutocomplete(value, e.currentTarget.selectionStart, true);
      return;
    }

    if (completions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedCompletionIdx((i) => (i + 1) % completions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedCompletionIdx((i) => (i - 1 + completions.length) % completions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen = completions[selectedCompletionIdx] ?? completions[0];
        if (chosen) applyCompletion(chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setCompletions([]);
        return;
      }
    }

    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (e.key === 'Tab') {
      e.preventDefault();
      const next = value.slice(0, start) + '    ' + value.slice(end);
      commitInternalChange(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 4;
        setCursorPos(start + 4);
      });
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const before = value.slice(0, start);
      const currentLine = before.split('\n').pop() ?? '';
      const indentMatch = currentLine.match(/^(\s*)/);
      let indent = indentMatch ? indentMatch[1] : '';
      if (currentLine.trimEnd().endsWith(':')) {
        indent += '    ';
      }
      const next = before + '\n' + indent + value.slice(end);
      commitInternalChange(next);
      setCompletions([]);
      requestAnimationFrame(() => {
        const pos = start + 1 + indent.length;
        el.selectionStart = el.selectionEnd = pos;
        setCursorPos(pos);
      });
    }
  };

  const canToggleBp = Boolean(onToggleBreakpoint);
  const gutterWidthClass = lines.length >= 100 ? 'w-16' : 'w-14';
  const canUndo = undoStackRef.current.length > 0;
  const canRedo = redoStackRef.current.length > 0;

  return (
    <div ref={editorRootRef} className="relative space-y-2">
      <div className="bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 overflow-hidden">
        {/* Editor Line, GPIO Link & Font Zoom Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-900/95 border-b border-slate-800 text-[11px] font-mono text-slate-400">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-slate-200 font-semibold truncate">{filenameLabel}</span>
            {cursorLinePins.length > 0 && (
              <span className="hidden xs:inline-flex items-center gap-1 text-[10px] text-emerald-300 font-semibold truncate">
                · {cursorLinePins.map((p) => `IO${p}`).join(', ')}
              </span>
            )}
            {canToggleBp && (
              <span className="hidden md:inline text-slate-500 truncate">
                · Tap line # for breakpoint
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
            <span className="text-slate-300 hidden sm:inline">
              Ln {cursorLine}, Col {cursorCol}
            </span>
            <span className="text-slate-300 sm:hidden">
              L{cursorLine}:{cursorCol}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <div className="inline-flex items-center gap-0.5 bg-slate-800/80 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(11, s - 1))}
                disabled={fontSize <= 11}
                title="Decrease editor font size"
                aria-label="Decrease editor font size"
                className="w-7 h-6 rounded-md inline-flex items-center justify-center text-slate-300 hover:bg-slate-700 disabled:opacity-35 transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-1 text-[10px] text-slate-300 min-w-[26px] text-center">
                {fontSize}
              </span>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(18, s + 1))}
                disabled={fontSize >= 18}
                title="Increase editor font size"
                aria-label="Increase editor font size"
                className="w-7 h-6 rounded-md inline-flex items-center justify-center text-slate-300 hover:bg-slate-700 disabled:opacity-35 transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className={`relative flex overflow-hidden ${minHeightClass}`}>
          {/* Line Number + Breakpoint + Diagnostic Gutter */}
          <div
            ref={gutterRef}
            aria-label="Line numbers"
            style={{ fontSize: `${Math.max(11, fontSize - 1)}px`, lineHeight: `${lineHeightPx}px` }}
            className={`${gutterWidthClass} shrink-0 pt-3.5 pb-7 text-right font-mono text-slate-500 bg-slate-900/90 border-r border-slate-800 select-none overflow-hidden tabular-nums`}
          >
            {lines.map((_, idx) => {
              const lineNum = idx + 1;
              const hasBp = breakpoints?.has(lineNum) ?? false;
              const isCurrent = activeDebugLine === lineNum;
              const isCursorLine = cursorLine === lineNum && !isCurrent;
              const isPinLinked = highlightedPinLines.has(lineNum);
              const diag = diagnosticByLine.get(lineNum);
              const diagTitle = diag ? `${diag.message}` : undefined;

              const rowTone = isCurrent
                ? 'bg-amber-500/25 text-amber-300 font-bold'
                : diag?.severity === 'error'
                  ? 'bg-rose-500/15 text-rose-300 font-semibold'
                  : diag?.severity === 'warning'
                    ? 'text-amber-300'
                    : isPinLinked
                      ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                      : isCursorLine
                        ? 'bg-slate-800/70 text-slate-200 font-semibold'
                        : '';

              if (!canToggleBp) {
                return (
                  <div
                    key={idx}
                    title={diagTitle}
                    style={{ height: `${lineHeightPx}px`, lineHeight: `${lineHeightPx}px` }}
                    className={`px-2.5 flex items-center justify-end gap-1 ${rowTone}`}
                  >
                    {diag && (
                      <span className="text-[10px]">
                        {diag.severity === 'error' ? '!' : '▲'}
                      </span>
                    )}
                    <span>{lineNum}</span>
                  </div>
                );
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onToggleBreakpoint?.(lineNum)}
                  title={
                    diagTitle
                      ? `${diagTitle} (click to toggle breakpoint)`
                      : hasBp
                        ? `Remove breakpoint on line ${lineNum}`
                        : `Set breakpoint on line ${lineNum}`
                  }
                  aria-label={
                    hasBp
                      ? `Remove breakpoint on line ${lineNum}`
                      : `Set breakpoint on line ${lineNum}`
                  }
                  aria-pressed={hasBp}
                  style={{ height: `${lineHeightPx}px`, lineHeight: `${lineHeightPx}px` }}
                  className={`w-full px-2 flex items-center justify-between gap-1 text-right hover:bg-slate-800/80 transition-colors ${rowTone}`}
                >
                  <span className="w-3.5 flex items-center justify-center shrink-0">
                    {hasBp ? (
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          isCurrent ? 'bg-rose-400 ring-2 ring-amber-300' : 'bg-rose-500'
                        }`}
                      />
                    ) : isCurrent ? (
                      <span className="text-[10px] leading-none text-amber-300">▶</span>
                    ) : diag ? (
                      <span
                        className={`text-[10px] font-bold leading-none ${
                          diag.severity === 'error' ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      >
                        {diag.severity === 'error' ? '!' : '▲'}
                      </span>
                    ) : null}
                  </span>
                  <span>{lineNum}</span>
                </button>
              );
            })}
          </div>

          {/* Synchronized Highlight Backdrop + Transparent Textarea + Auto-complete */}
          <div className="relative flex-1 min-w-0">
            <div
              ref={highlightRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 pt-3.5 pb-7 overflow-hidden"
            >
              {lines.map((_, idx) => {
                const lineNum = idx + 1;
                const hasBp = breakpoints?.has(lineNum) ?? false;
                const isCurrent = activeDebugLine === lineNum;
                const isCursorLine = cursorLine === lineNum && !isCurrent;
                const isPinLinked = highlightedPinLines.has(lineNum);
                const diag = diagnosticByLine.get(lineNum);
                const isHoveredLine = hoverMatch?.line === lineNum;
                return (
                  <div
                    key={idx}
                    style={{ height: `${lineHeightPx}px` }}
                    className={`relative w-full ${
                      isCurrent
                        ? 'bg-amber-400/20 border-y border-amber-400/40'
                        : diag?.severity === 'error'
                          ? 'bg-rose-500/20 border-l-2 border-rose-500 border-b border-rose-500/45'
                          : diag?.severity === 'warning'
                            ? 'bg-amber-500/12 border-l-2 border-amber-400'
                            : isPinLinked
                              ? 'bg-emerald-500/16 border-y border-emerald-400/35'
                              : hasBp
                                ? 'bg-rose-500/10'
                                : isCursorLine
                                  ? 'bg-slate-800/35'
                                  : ''
                    }`}
                  >
                    {isHoveredLine && hoverMatch && (
                      <span
                        style={{
                          left: `${hoverMatch.highlightLeftPx}px`,
                          width: `${hoverMatch.highlightWidthPx}px`,
                        }}
                        className="absolute inset-y-0 bg-emerald-400/20 border-b-2 border-emerald-400/80 rounded-xs"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <textarea
              ref={textareaRef}
              aria-label={ariaLabel}
              value={value}
              onChange={(e) => handleChange(e.target.value, e.currentTarget.selectionStart)}
              onSelect={handleSelectionSync}
              onMouseMove={handleTextareaMouseMove}
              onMouseLeave={handleTextareaMouseLeave}
              onBlur={() => {
                setTimeout(() => setCompletions([]), 160);
                scheduleHoverClose(180);
              }}
              onScroll={syncScroll}
              onKeyDown={handleKeyDown}
              readOnly={readOnly}
              wrap="off"
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              style={{ fontSize: `${fontSize}px`, lineHeight: `${lineHeightPx}px` }}
              className="code-input relative z-10 w-full h-full resize-none bg-transparent pt-3.5 pb-7 px-4 font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none overflow-auto whitespace-pre"
            />

            {/* Auto-complete Suggestion Popup */}
            {enableSyntaxAssist && completions.length > 0 && (
              <div
                role="listbox"
                aria-label="MicroPython auto-complete suggestions"
                style={{ top: `${popupCoords.top}px`, left: `${popupCoords.left}px` }}
                className="absolute z-30 w-72 max-w-[calc(100%-16px)] bg-slate-900 border border-slate-700 rounded-xl m3-elev-3 overflow-hidden"
              >
                <div className="px-2.5 py-1 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between text-[10px] text-slate-400">
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
                    <Sparkles className="w-3 h-3" />
                    ESP32 Suggestions
                  </span>
                  <span>Tab / Enter</span>
                </div>
                <ul className="max-h-52 overflow-y-auto divide-y divide-slate-800/70">
                  {completions.map((item, idx) => {
                    const active = idx === selectedCompletionIdx;
                    return (
                      <li key={`${item.label}-${idx}`}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applyCompletion(item);
                          }}
                          className={`w-full text-left px-3 py-2 flex flex-col gap-0.5 transition-colors ${
                            active
                              ? 'bg-emerald-950/90 text-white'
                              : 'hover:bg-slate-800/70 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-semibold text-emerald-300 truncate">
                              {item.label}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400 shrink-0">
                              {item.kind}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 truncate">
                            {item.detail}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Touch MicroPython Accessory Keyboard Bar (Tab, Symbols, Undo/Redo) */}
        {showAccessoryBar && !readOnly && (
          <div
            aria-label="Touch MicroPython coding accessory bar"
            className="flex items-center gap-1 px-2 py-1.5 bg-slate-900 border-t border-slate-800 overflow-x-auto no-scrollbar"
          >
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo edit"
              aria-label="Undo edit"
              className="m3-pressable min-w-[34px] min-h-[34px] rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-30 inline-flex items-center justify-center shrink-0"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo edit"
              aria-label="Redo edit"
              className="m3-pressable min-w-[34px] min-h-[34px] rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-30 inline-flex items-center justify-center shrink-0 mr-1"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <span className="w-px h-5 bg-slate-700 shrink-0 mr-1" aria-hidden="true" />

            {ACCESSORY_TOKENS.map((tok) => (
              <button
                key={tok.label}
                type="button"
                title={tok.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleAccessoryInsert(tok)}
                className="m3-pressable min-h-[34px] px-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-100 font-mono text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {tok.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Hover MicroPython Syntax Tooltip (outside overflow-hidden so edges never clip) */}
      {hoverMatch && completions.length === 0 && (
        <div
          role="region"
          aria-label={`Quick documentation for ${hoverMatch.qualifiedName}`}
          onMouseEnter={() => {
            isPointerOverTooltipRef.current = true;
            if (hoverCloseTimerRef.current !== null) {
              window.clearTimeout(hoverCloseTimerRef.current);
              hoverCloseTimerRef.current = null;
            }
          }}
          onMouseLeave={() => {
            isPointerOverTooltipRef.current = false;
            scheduleHoverClose(160);
          }}
          style={{
            top: `${hoverMatch.top}px`,
            left: `${hoverMatch.left}px`,
            transform: hoverMatch.placeBelow ? 'none' : 'translateY(-100%)',
          }}
          className="absolute z-40 w-[300px] sm:w-[320px] max-w-[calc(100%-16px)] bg-md-card text-md-on-surface border border-md-outline-variant/70 rounded-2xl p-3.5 m3-elev-3 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-md-on-surface-variant">
                <span>{hoverMatch.entry.partOfSpeech}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{hoverMatch.entry.category}</span>
              </div>
              <div className="font-mono text-xs font-bold text-md-primary truncate">
                {hoverMatch.qualifiedName}
              </div>
            </div>
            <span className="font-mono text-[10px] text-md-on-surface-variant shrink-0">
              {hoverMatch.entry.headword}
            </span>
          </div>

          <div className="font-mono text-[11px] text-md-on-tertiary-container bg-md-tertiary-container/45 rounded-lg px-2.5 py-1.5 truncate">
            {hoverMatch.entry.signature}
          </div>

          <p className="text-xs text-md-on-surface-variant leading-relaxed line-clamp-3">
            {hoverMatch.entry.summary}
          </p>

          {onOpenSyntaxEntry && (
            <div className="pt-0.5 flex items-center justify-end">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  const targetId = hoverMatch.entry.id;
                  dismissHoverTooltip();
                  onOpenSyntaxEntry(targetId);
                }}
                className="m3-pressable inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-full bg-md-secondary-container text-md-on-secondary-container hover:brightness-95 text-xs font-semibold transition-all whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Open in Syntax Reference</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Real-time Syntax & Board Diagnostics Bar */}
      {enableSyntaxAssist && (
        <div className="bg-md-surface-container-low rounded-2xl px-3.5 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {errorCount === 0 && warningCount === 0 ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-md-primary">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Syntax check clean · Ready to run</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (diagnostics[0]) jumpToLine(diagnostics[0].line);
                  }}
                  className="inline-flex items-center gap-2 font-semibold hover:underline focus:outline-none"
                  title="Jump to first issue"
                >
                  {errorCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-md-error">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {errorCount} {errorCount === 1 ? 'error' : 'errors'}
                    </span>
                  )}
                  {warningCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {warningCount} {warningCount === 1 ? 'warning' : 'warnings'}
                    </span>
                  )}
                </button>
              )}
            </div>
            <span className="font-mono text-[11px] text-md-on-surface-variant shrink-0">
              {boardSpec ? `${boardSpec.name} lint` : 'MicroPython lint'}
            </span>
          </div>

          {activeLineDiagnostic && (
            <div
              className={`px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-2 ${
                activeLineDiagnostic.severity === 'error'
                  ? 'bg-md-error-container/60 text-md-on-error-container'
                  : 'bg-amber-50/90 dark:bg-amber-950/50 text-amber-950 dark:text-amber-200'
              }`}
            >
              {activeLineDiagnostic.severity === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-md-error" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              )}
              <span className="font-mono font-semibold shrink-0">L{cursorLine}:</span>
              <span className="truncate">
                {activeLineDiagnostic.suggestion ?? activeLineDiagnostic.message}
              </span>
            </div>
          )}

          {diagnostics.length > 0 && (
            <ul className="space-y-1 max-h-32 overflow-y-auto">
              {diagnostics.map((d, idx) => (
                <li key={`${d.line}-${d.code}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => jumpToLine(d.line)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-start gap-2 transition-colors ${
                      d.severity === 'error'
                        ? 'bg-md-error-container/70 text-md-on-error-container hover:bg-md-error-container'
                        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950'
                    }`}
                  >
                    {d.severity === 'error' ? (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-md-error" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
                    )}
                    <span className="font-mono font-semibold shrink-0 tabular-nums">
                      L{d.line}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="leading-snug">{d.message}</div>
                      {d.suggestion && (
                        <div className="text-[11px] opacity-80 leading-snug">
                          Tip: {d.suggestion}
                        </div>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
