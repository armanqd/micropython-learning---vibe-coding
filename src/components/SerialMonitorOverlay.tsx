import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Terminal,
  X,
  Trash2,
  Download,
  Plug,
  Unplug,
  RotateCcw,
  OctagonX,
  Clock,
  ArrowDownToLine,
  Send,
  Usb,
  UploadCloud,
} from 'lucide-react';
import type { Esp32BoardSpec, SerialLine } from '../types/micropython';

type LogFilter = 'all' | 'stdout' | 'repl' | 'stderr' | 'system';

interface SerialMonitorOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  lines: SerialLine[];
  onClear: () => void;
  onEvalRepl: (cmd: string) => void;
  onInterrupt: () => void;
  onSoftReset: () => void;
  isRunning: boolean;
  isConnected: boolean;
  onToggleConnect: () => void;
  baudRate: number;
  onChangeBaudRate: (baud: number) => void;
  boardSpec: Esp32BoardSpec;
  hwSupported?: boolean;
  hwConnected?: boolean;
  hwPortLabel?: string;
  isFlashingHw?: boolean;
  onConnectHardware?: () => void;
  onDisconnectHardware?: () => void;
  onFlashHardware?: () => void;
}

const BAUD_RATES = [9600, 57600, 115200, 230400, 460800, 921600];

const QUICK_COMMANDS = [
  'help()',
  'machine.freq()',
  'gc.mem_free()',
  'sys.implementation',
];

function resolveSerialPortName(board: Esp32BoardSpec): string {
  const usbLower = board.usb.toLowerCase();
  if (usbLower.includes('uart') && !usbLower.includes('native')) {
    return 'CP2102 UART (/dev/ttyUSB0)';
  }
  return 'USB-JTAG/Serial (/dev/ttyACM0)';
}

export function SerialMonitorOverlay({
  isOpen,
  onClose,
  lines,
  onClear,
  onEvalRepl,
  onInterrupt,
  onSoftReset,
  isRunning,
  isConnected,
  onToggleConnect,
  baudRate,
  onChangeBaudRate,
  boardSpec,
  hwSupported = false,
  hwConnected = false,
  hwPortLabel,
  isFlashingHw = false,
  onConnectHardware,
  onDisconnectHardware,
  onFlashHardware,
}: SerialMonitorOverlayProps) {
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [filter, setFilter] = useState<LogFilter>('all');
  const [showTimestamps, setShowTimestamps] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const portLabel = useMemo(() => resolveSerialPortName(boardSpec), [boardSpec]);

  const filteredLines = useMemo(() => {
    if (filter === 'all') return lines;
    if (filter === 'repl') {
      return lines.filter((l) => l.type === 'repl-in' || l.type === 'repl-out');
    }
    return lines.filter((l) => l.type === filter);
  }, [lines, filter]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [filteredLines, isOpen, autoScroll]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = command.trim();
    if (!trimmed || !isConnected || isRunning) return;
    setHistory((prev) => [trimmed, ...prev.slice(0, 39)]);
    setHistIdx(-1);
    onEvalRepl(trimmed);
    setCommand('');
  };

  const handleExportLog = () => {
    const content = filteredLines
      .map((l) => `[${l.timestamp}] [${l.type.toUpperCase()}] ${l.text}`)
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${boardSpec.id}_serial_log.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filterTabs: Array<{ id: LogFilter; label: string }> = [
    { id: 'all', label: `All (${lines.length})` },
    { id: 'stdout', label: 'Output' },
    { id: 'repl', label: 'REPL' },
    { id: 'stderr', label: 'Errors' },
    { id: 'system', label: 'System' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="serial-monitor-title"
    >
      <div className="w-full sm:max-w-5xl h-[90vh] sm:h-[84vh] pb-safe flex flex-col bg-md-card text-md-on-surface rounded-t-3xl sm:rounded-3xl border border-md-outline-variant/70 m3-elev-3 overflow-hidden">
        <div className="w-10 h-1.5 bg-md-outline-variant rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Overlay Header: Port Identity, Connection Action, Close */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-md-outline-variant/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-md-secondary-container text-md-on-secondary-container flex items-center justify-center shrink-0">
              <Terminal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="serial-monitor-title"
                  className="font-display text-base sm:text-lg font-bold text-md-on-surface truncate"
                >
                  Serial Monitor
                </h2>
                <span className="text-xs text-md-on-surface-variant font-mono truncate">
                  {boardSpec.name}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-md-on-surface-variant truncate">
                <span className="font-mono truncate">
                  {hwConnected ? `Hardware: ${hwPortLabel || 'WebSerial USB'}` : portLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-semibold ${
                    hwConnected || isConnected ? 'text-md-primary' : 'text-md-error'
                  }`}
                >
                  {hwConnected ? 'USB Board Live' : isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onConnectHardware && (
              <button
                type="button"
                onClick={hwConnected ? onDisconnectHardware : onConnectHardware}
                title={
                  hwSupported
                    ? hwConnected
                      ? 'Disconnect physical ESP32 WebSerial'
                      : 'Connect physical ESP32 via USB WebSerial'
                    : 'WebSerial requires Chrome/Edge over HTTPS or desktop USB'
                }
                className={`m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  hwConnected
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-md-surface-container text-md-on-surface border-md-outline-variant hover:bg-md-surface-container-high'
                }`}
              >
                <Usb className="w-3.5 h-3.5" />
                <span>{hwConnected ? 'USB Live' : 'Real USB'}</span>
              </button>
            )}

            {hwConnected && onFlashHardware && (
              <button
                type="button"
                onClick={onFlashHardware}
                disabled={isFlashingHw}
                title="Flash current script to physical ESP32 as main.py"
                className="m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#0B4EA2] text-white hover:brightness-110 disabled:opacity-50 transition-all whitespace-nowrap shrink-0"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>{isFlashingHw ? 'Flashing...' : 'Flash main.py'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleConnect}
              className={`m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isConnected
                  ? 'bg-md-secondary-container text-md-on-secondary-container hover:brightness-95'
                  : 'bg-md-primary text-md-on-primary hover:brightness-110'
              }`}
            >
              {isConnected ? (
                <>
                  <Unplug className="w-3.5 h-3.5" />
                  Disconnect
                </>
              ) : (
                <>
                  <Plug className="w-3.5 h-3.5" />
                  Connect Virt
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Serial Monitor"
              className="m3-pressable min-w-[38px] min-h-[38px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Serial Controls & Filter Toolbar */}
        <div className="px-4 sm:px-6 py-2.5 bg-md-surface-container-low border-b border-md-outline-variant/50 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          {/* Stream Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-md-surface-container rounded-xl overflow-x-auto max-w-full">
            {filterTabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-md-card text-md-on-surface m3-elev-1'
                      : 'text-md-on-surface-variant hover:text-md-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Hardware Line & Terminal Utility Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 bg-md-card border border-md-outline-variant/70 rounded-full px-3 min-h-[36px]">
              <label htmlFor="serial-baud-select" className="text-[11px] text-md-on-surface-variant">
                Baud
              </label>
              <select
                id="serial-baud-select"
                value={baudRate}
                onChange={(e) => onChangeBaudRate(Number(e.target.value))}
                className="bg-transparent font-mono text-xs font-semibold text-md-on-surface focus:outline-none cursor-pointer tabular-nums"
              >
                {BAUD_RATES.map((rate) => (
                  <option key={rate} value={rate} className="bg-md-card text-md-on-surface">
                    {rate}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onSoftReset}
              disabled={!isConnected}
              title="Send Ctrl-D Soft Reboot"
              className="m3-pressable inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full border border-md-outline-variant/70 bg-md-card text-xs font-medium text-md-on-surface hover:bg-md-surface-container disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Soft Reset
            </button>

            <button
              type="button"
              onClick={onInterrupt}
              disabled={!isConnected || !isRunning}
              title="Send Ctrl-C KeyboardInterrupt"
              className="m3-pressable inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full border border-md-outline-variant/70 bg-md-card text-xs font-medium text-md-on-surface hover:bg-md-surface-container disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              <OctagonX className="w-3.5 h-3.5 text-md-error" />
              Ctrl-C
            </button>

            <button
              type="button"
              onClick={() => setShowTimestamps((v) => !v)}
              aria-pressed={showTimestamps}
              className={`m3-pressable inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showTimestamps
                  ? 'bg-md-secondary-container text-md-on-secondary-container border-md-secondary-container'
                  : 'bg-md-card text-md-on-surface-variant border-md-outline-variant/70 hover:bg-md-surface-container'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Time
            </button>

            <button
              type="button"
              onClick={() => setAutoScroll((v) => !v)}
              aria-pressed={autoScroll}
              className={`m3-pressable inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                autoScroll
                  ? 'bg-md-secondary-container text-md-on-secondary-container border-md-secondary-container'
                  : 'bg-md-card text-md-on-surface-variant border-md-outline-variant/70 hover:bg-md-surface-container'
              }`}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              Auto-scroll
            </button>

            <button
              type="button"
              onClick={handleExportLog}
              disabled={filteredLines.length === 0}
              className="m3-pressable inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full border border-md-outline-variant/70 bg-md-card text-xs font-medium text-md-on-surface hover:bg-md-surface-container disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export .log
            </button>

            <button
              type="button"
              onClick={onClear}
              disabled={lines.length === 0}
              title="Clear Console"
              aria-label="Clear Console"
              className="m3-pressable inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full border border-md-outline-variant/70 bg-md-card text-xs font-medium text-md-on-surface-variant hover:text-md-on-surface hover:bg-md-surface-container disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Console
            </button>
          </div>
        </div>

        {/* High-Contrast Serial Terminal Output Stream */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto bg-slate-950 text-slate-100 p-4 sm:p-5 font-mono text-xs sm:text-[13px] leading-6 space-y-1"
        >
          {filteredLines.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-slate-400 space-y-1.5">
              <p className="font-sans text-sm font-medium text-slate-300">
                {isConnected
                  ? 'No serial frames captured for this filter.'
                  : 'Serial port disconnected.'}
              </p>
              <p className="font-sans text-xs text-slate-500 max-w-md">
                {isConnected
                  ? 'Run your MicroPython script, press Soft Reset to view the boot sequence, or send a REPL expression below.'
                  : 'Click Connect USB above to open the virtual UART session with your ESP32 board.'}
              </p>
            </div>
          ) : (
            filteredLines.map((line) => {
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
                <div key={line.id} className={`flex items-baseline gap-3 ${colorClass}`}>
                  {showTimestamps && (
                    <span className="text-[11px] text-slate-500 shrink-0 tabular-nums select-none">
                      {line.timestamp}
                    </span>
                  )}
                  <span className="whitespace-pre-wrap break-all">{line.text}</span>
                </div>
              );
            })
          )}
        </div>

        {/* Quick REPL Snippets + Interactive Command Bar */}
        <div className="bg-slate-900 text-slate-100 border-t border-slate-800 px-4 sm:px-5 py-3 space-y-2.5 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] text-slate-400 font-sans shrink-0 mr-1">
              Quick REPL:
            </span>
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                disabled={!isConnected || isRunning}
                onClick={() => {
                  onEvalRepl(cmd);
                  inputRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-[11px] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                {cmd}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-semibold text-emerald-400 select-none shrink-0">
              &gt;&gt;&gt;
            </span>
            <input
              ref={inputRef}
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
              disabled={!isConnected || isRunning}
              placeholder={
                !isConnected
                  ? 'Connect USB serial to send REPL commands...'
                  : isRunning
                    ? 'Script running — press Ctrl-C to interrupt for REPL...'
                    : `Send MicroPython REPL command to ${boardSpec.name}...`
              }
              aria-label="Serial Monitor REPL command input"
              className="flex-1 min-w-0 bg-slate-950/70 border border-slate-700 rounded-xl px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!isConnected || isRunning || !command.trim()}
              className="m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
