import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type SyntheticEvent,
} from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import {
  getMicroPythonCompletions,
  lintMicroPythonCode,
  type AutocompleteItem,
  type SyntaxDiagnostic,
} from '../engine/micropythonLinter';
import type { Esp32BoardSpec } from '../types/micropython';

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
  externalCaret?: { pos: number; key: number } | null;
  filenameLabel?: string;
  extraModules?: string[];
}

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
  externalCaret = null,
  filenameLabel = 'main.py',
  extraModules,
}: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const lines = value.split('\n');

  const [completions, setCompletions] = useState<AutocompleteItem[]>([]);
  const [replaceStart, setReplaceStart] = useState(0);
  const [cursorPos, setCursorPos] = useState(0);
  const [selectedCompletionIdx, setSelectedCompletionIdx] = useState(0);
  const [popupCoords, setPopupCoords] = useState<{ top: number; left: number }>({
    top: 40,
    left: 64,
  });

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

  const activeLineDiagnostic = diagnosticByLine.get(cursorLine);

  const syncScroll = () => {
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
    const rawTop = 14 + (rowIdx + 1) * 24 - scrollTop;
    const top = Math.max(32, Math.min(rawTop, 210));
    const left = Math.max(56, Math.min(64 + colIdx * 7.8, 240));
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
      computePopupPosition(nextValue, pos);
    }
  };

  const applyCompletion = (item: AutocompleteItem) => {
    const el = textareaRef.current;
    const endPos = el ? el.selectionEnd : cursorPos;
    const next = value.slice(0, replaceStart) + item.insertText + value.slice(endPos);
    const nextCaret = replaceStart + item.insertText.length;
    onChange(next);
    setCompletions([]);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.selectionStart = textareaRef.current.selectionEnd = nextCaret;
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
    el.scrollTop = Math.max(0, (lineNumber - 4) * 24);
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
      el.scrollTop = Math.max(0, (lineIdx - 6) * 24);
      syncScroll();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCaret?.key]);

  const handleChange = (nextValue: string, pos: number) => {
    onChange(nextValue);
    setCursorPos(pos);
    onCursorChange?.(pos);
    refreshAutocomplete(nextValue, pos, false);
  };

  const handleSelectionSync = (e: SyntheticEvent<HTMLTextAreaElement>) => {
    const pos = e.currentTarget.selectionStart;
    setCursorPos(pos);
    onCursorChange?.(pos);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly) return;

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
      onChange(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 4;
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
      onChange(next);
      setCompletions([]);
      requestAnimationFrame(() => {
        const pos = start + 1 + indent.length;
        el.selectionStart = el.selectionEnd = pos;
      });
    }
  };

  const canToggleBp = Boolean(onToggleBreakpoint);
  const gutterWidthClass = lines.length >= 100 ? 'w-16' : 'w-14';

  return (
    <div className="space-y-2">
      <div className="bg-slate-950 text-slate-100 rounded-xl border border-slate-800 overflow-hidden">
        {/* Editor Line & Cursor Reference Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 bg-slate-900/95 border-b border-slate-800 text-[11px] font-mono text-slate-400">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-slate-300 font-semibold truncate">{filenameLabel}</span>
            {canToggleBp && (
              <span className="hidden sm:inline text-slate-500 truncate">
                · Click gutter to toggle breakpoint
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
            <span className="text-slate-300">
              Ln {cursorLine}, Col {cursorCol}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>{lines.length}L</span>
          </div>
        </div>

        <div className={`relative flex overflow-hidden ${minHeightClass}`}>
          {/* Line Number + Breakpoint + Diagnostic Gutter */}
          <div
            ref={gutterRef}
            aria-label="Line numbers"
            className={`${gutterWidthClass} shrink-0 pt-3.5 pb-7 text-right text-xs leading-6 font-mono text-slate-500 bg-slate-900/90 border-r border-slate-800 select-none overflow-hidden tabular-nums`}
          >
            {lines.map((_, idx) => {
              const lineNum = idx + 1;
              const hasBp = breakpoints?.has(lineNum) ?? false;
              const isCurrent = activeDebugLine === lineNum;
              const isCursorLine = cursorLine === lineNum && !isCurrent;
              const diag = diagnosticByLine.get(lineNum);
              const diagTitle = diag ? `${diag.message}` : undefined;

              if (!canToggleBp) {
                return (
                  <div
                    key={idx}
                    title={diagTitle}
                    className={`px-2.5 h-6 flex items-center justify-end gap-1 ${
                      isCurrent
                        ? 'bg-amber-500/25 text-amber-300 font-bold'
                        : diag?.severity === 'error'
                          ? 'bg-rose-500/15 text-rose-300 font-semibold'
                          : diag?.severity === 'warning'
                            ? 'text-amber-300'
                            : isCursorLine
                              ? 'bg-slate-800/70 text-slate-200 font-semibold'
                              : ''
                    }`}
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
                  className={`w-full px-2 h-6 flex items-center justify-between gap-1 text-right hover:bg-slate-800/80 transition-colors ${
                    isCurrent
                      ? 'bg-amber-500/25 text-amber-300 font-bold'
                      : diag?.severity === 'error'
                        ? 'bg-rose-500/15 text-rose-300 font-semibold'
                        : diag?.severity === 'warning'
                          ? 'text-amber-300'
                          : isCursorLine
                            ? 'bg-slate-800/70 text-slate-200 font-semibold'
                            : ''
                  }`}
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
                const diag = diagnosticByLine.get(lineNum);
                return (
                  <div
                    key={idx}
                    className={`h-6 w-full ${
                      isCurrent
                        ? 'bg-amber-400/20 border-y border-amber-400/40'
                        : diag?.severity === 'error'
                          ? 'bg-rose-500/20 border-l-2 border-rose-500 border-b border-rose-500/45'
                          : diag?.severity === 'warning'
                            ? 'bg-amber-500/12 border-l-2 border-amber-400'
                            : hasBp
                              ? 'bg-rose-500/10'
                              : isCursorLine
                                ? 'bg-slate-800/35'
                                : ''
                    }`}
                  />
                );
              })}
            </div>

            <textarea
              ref={textareaRef}
              aria-label={ariaLabel}
              value={value}
              onChange={(e) => handleChange(e.target.value, e.currentTarget.selectionStart)}
              onSelect={handleSelectionSync}
              onBlur={() => {
                setTimeout(() => setCompletions([]), 160);
              }}
              onScroll={syncScroll}
              onKeyDown={handleKeyDown}
              readOnly={readOnly}
              wrap="off"
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              className="code-input relative z-10 w-full h-full resize-none bg-transparent pt-3.5 pb-7 px-4 text-[13px] leading-6 font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none overflow-auto whitespace-pre"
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
                          active ? 'bg-emerald-950/90 text-white' : 'hover:bg-slate-800/70 text-slate-200'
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
      </div>

      {/* Real-time Syntax & Board Diagnostics Bar */}
      {enableSyntaxAssist && (
        <div className="bg-md-surface-container-low rounded-2xl border border-md-outline-variant/50 px-3.5 py-2.5 space-y-2">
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
              className={`px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-2 border ${
                activeLineDiagnostic.severity === 'error'
                  ? 'bg-md-error-container/50 border-md-error/30 text-md-on-error-container'
                  : 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-400/30 text-amber-950 dark:text-amber-200'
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
