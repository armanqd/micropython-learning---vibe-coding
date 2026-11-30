import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Trash2, Terminal, Maximize2, CornerDownLeft } from 'lucide-react';
import type { SerialLine } from '../types/micropython';

interface SerialReplProps {
  lines: SerialLine[];
  onClear: () => void;
  onEvalRepl: (cmd: string) => void;
  isRunning: boolean;
  onOpenMonitor?: () => void;
  baudRate?: number;
}

export function SerialRepl({
  lines,
  onClear,
  onEvalRepl,
  isRunning,
  onOpenMonitor,
  baudRate = 115200,
}: SerialReplProps) {
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = command.trim();
    if (!trimmed) return;
    setHistory((prev) => [trimmed, ...prev.slice(0, 29)]);
    setHistIdx(-1);
    onEvalRepl(trimmed);
    setCommand('');
  };

  return (
    <div className="flex flex-col bg-slate-950 text-slate-100 rounded-lg border border-slate-800 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">Serial Monitor &amp; REPL</span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-slate-400 font-mono tabular-nums shrink-0">{baudRate} baud</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenMonitor && (
            <button
              type="button"
              onClick={onOpenMonitor}
              title="Open Serial Monitor"
              aria-label="Open Serial Monitor"
              className="inline-flex items-center justify-center w-8 h-8 text-emerald-300 hover:text-emerald-200 rounded-lg hover:bg-slate-800 transition-colors shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClear}
            disabled={lines.length === 0}
            title="Clear Console"
            aria-label="Clear Console"
            className="inline-flex items-center gap-1.5 h-8 px-2.5 text-[11px] font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/70 rounded-lg disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5 text-slate-300" />
            <span>Clear Console</span>
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="h-44 overflow-y-auto p-3.5 font-mono text-xs leading-5 space-y-1"
      >
        {lines.length === 0 ? (
          <p className="text-slate-500">
            MicroPython REPL ready. Press Run to execute the script or type an expression below.
          </p>
        ) : (
          lines.map((line) => {
            const colorClass =
              line.type === 'stderr'
                ? 'text-rose-400'
                : line.type === 'repl-in'
                  ? 'text-sky-300'
                  : line.type === 'repl-out'
                    ? 'text-emerald-300'
                    : line.type === 'system'
                      ? 'text-slate-400'
                      : 'text-slate-100';
            return (
              <div key={line.id} className={`flex items-baseline gap-2.5 ${colorClass}`}>
                <span className="text-[10px] text-slate-600 shrink-0 tabular-nums select-none">
                  {line.timestamp}
                </span>
                <span className="whitespace-pre-wrap break-all">{line.text}</span>
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 px-3.5 py-2 bg-slate-900/70 border-t border-slate-800"
      >
        <span className="font-mono text-xs font-semibold text-emerald-400 select-none">&gt;&gt;&gt;</span>
        <input
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && history.length > 0) {
              e.preventDefault();
              const nextIdx = Math.min(histIdx + 1, history.length - 1);
              setHistIdx(nextIdx);
              setCommand(history[nextIdx]);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (histIdx <= 0) {
                setHistIdx(-1);
                setCommand('');
              } else {
                const nextIdx = histIdx - 1;
                setHistIdx(nextIdx);
                setCommand(history[nextIdx]);
              }
            }
          }}
          disabled={isRunning}
          placeholder={isRunning ? 'Stop script to use REPL...' : 'Type MicroPython expression (e.g. Pin(2).value(), 2**10)'}
          aria-label="Interactive REPL input"
          className="flex-1 bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isRunning || !command.trim()}
          title="Run REPL command"
          aria-label="Evaluate REPL command"
          className="inline-flex items-center justify-center w-8 h-8 text-slate-200 bg-slate-800 rounded-lg hover:bg-slate-700 disabled:opacity-40 transition-colors shrink-0"
        >
          <CornerDownLeft className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
