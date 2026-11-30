import {
  Bug,
  Play,
  StepForward,
  Square,
  Trash2,
  Layers,
  Variable,
} from 'lucide-react';
import type { DebugPauseState } from '../types/micropython';

interface StepDebuggerPanelProps {
  isRunning: boolean;
  isDebugging: boolean;
  pauseState: DebugPauseState | null;
  breakpoints: Set<number>;
  onStartDebug: () => void;
  onStep: () => void;
  onContinue: () => void;
  onStop: () => void;
  onToggleBreakpoint: (lineNumber: number) => void;
  onClearBreakpoints: () => void;
}

export function StepDebuggerPanel({
  isRunning,
  isDebugging,
  pauseState,
  breakpoints,
  onStartDebug,
  onStep,
  onContinue,
  onStop,
  onToggleBreakpoint,
  onClearBreakpoints,
}: StepDebuggerPanelProps) {
  const sortedBreakpoints = Array.from(breakpoints).sort((a, b) => a - b);
  const isPaused = Boolean(pauseState);

  return (
    <section
      aria-label="Step Debugger and Variable Inspector"
      className="bg-md-card rounded-3xl border border-md-outline-variant/60 p-4 sm:p-5 space-y-4"
    >
      {/* Header & Transport Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-md-outline-variant/40">
        <div className="flex items-center gap-2.5 min-w-0">
          <Bug className="w-4 h-4 text-md-primary shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-semibold text-md-on-surface">
              Step Debugger
            </h3>
            <p className="text-xs text-md-on-surface-variant truncate">
              {isPaused && pauseState
                ? `Paused at Line ${pauseState.lineNumber}`
                : isDebugging
                  ? 'Running in debug mode...'
                  : sortedBreakpoints.length > 0
                    ? `${sortedBreakpoints.length} breakpoint${sortedBreakpoints.length === 1 ? '' : 's'} set · ready`
                    : 'Click line numbers in the editor to set breakpoints'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isRunning ? (
            <button
              type="button"
              onClick={onStartDebug}
              title={sortedBreakpoints.length > 0 ? 'Debug (Breakpoints)' : 'Step from Line 1'}
              aria-label={sortedBreakpoints.length > 0 ? 'Debug with Breakpoints' : 'Step from Line 1'}
              className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-full bg-md-primary text-md-on-primary hover:brightness-110 transition-all shrink-0"
            >
              <StepForward className="w-4 h-4" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onStep}
                disabled={!isPaused}
                title="Step Next Line"
                aria-label="Step Next Line"
                className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-full bg-md-primary text-md-on-primary hover:brightness-110 disabled:opacity-40 transition-all shrink-0"
              >
                <StepForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onContinue}
                disabled={!isPaused}
                title="Continue Execution"
                aria-label="Continue Execution"
                className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-full bg-md-secondary-container text-md-on-secondary-container hover:brightness-95 disabled:opacity-40 transition-all shrink-0"
              >
                <Play className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onStop}
                title="Stop Debugger"
                aria-label="Stop Debugger"
                className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-full bg-md-error text-white hover:brightness-110 transition-all shrink-0"
              >
                <Square className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Paused Statement Readout */}
      {isPaused && pauseState && (
        <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-amber-900 dark:text-amber-200">
            <span>Next Statement to Execute</span>
            <span className="font-mono tabular-nums">Line {pauseState.lineNumber}</span>
          </div>
          <code className="block font-mono text-xs font-semibold text-amber-950 dark:text-amber-100 overflow-x-auto whitespace-nowrap">
            {pauseState.statementText}
          </code>
        </div>
      )}

      {/* Breakpoints Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-md-on-surface-variant mr-1">Breakpoints:</span>
          {sortedBreakpoints.length === 0 ? (
            <span className="text-md-on-surface-variant">None (click editor line numbers)</span>
          ) : (
            sortedBreakpoints.map((ln) => (
              <button
                key={ln}
                type="button"
                onClick={() => onToggleBreakpoint(ln)}
                title={`Remove breakpoint on line ${ln}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-mono text-[11px] font-semibold hover:bg-rose-500/20 transition-colors tabular-nums"
              >
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Line {ln}
              </button>
            ))
          )}
        </div>

        {sortedBreakpoints.length > 0 && (
          <button
            type="button"
            onClick={onClearBreakpoints}
            title="Clear all breakpoints"
            aria-label="Clear all breakpoints"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-md-on-surface-variant hover:text-md-on-surface hover:bg-md-surface-container transition-colors shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Call Stack & Variable Inspector */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* Call Stack */}
        <div className="md:col-span-4 bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-md-on-surface">
            <Layers className="w-3.5 h-3.5 text-md-primary" />
            Call Stack
          </div>
          {!pauseState ? (
            <p className="text-xs text-md-on-surface-variant">
              Pause execution to inspect stack frames.
            </p>
          ) : (
            <ul className="space-y-1 font-mono text-xs">
              {[...pauseState.callStack].reverse().map((frame, idx) => (
                <li
                  key={`${frame}-${idx}`}
                  className={`px-2.5 py-1.5 rounded-lg ${
                    idx === 0
                      ? 'bg-md-secondary-container text-md-on-secondary-container font-semibold'
                      : 'text-md-on-surface-variant'
                  }`}
                >
                  {frame}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Variable Inspector */}
        <div className="md:col-span-8 bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-md-on-surface">
              <Variable className="w-3.5 h-3.5 text-md-primary" />
              Variables in Scope
            </span>
            {pauseState && (
              <span className="font-mono text-md-on-surface-variant tabular-nums">
                {pauseState.variables.length} active
              </span>
            )}
          </div>

          {!pauseState ? (
            <p className="text-xs text-md-on-surface-variant">
              Start Step Debugger or hit a breakpoint to inspect live Python variables and ESP32 hardware objects.
            </p>
          ) : pauseState.variables.length === 0 ? (
            <p className="text-xs text-md-on-surface-variant">
              No user variables assigned yet — click Step to execute this line.
            </p>
          ) : (
            <div className="max-h-48 overflow-y-auto rounded-xl border border-md-outline-variant/40 bg-md-card">
              <table className="w-full text-left text-xs">
                <thead className="bg-md-surface-container text-md-on-surface-variant border-b border-md-outline-variant/40 sticky top-0">
                  <tr>
                    <th className="py-1.5 px-3 font-semibold">Name</th>
                    <th className="py-1.5 px-2 font-semibold">Type</th>
                    <th className="py-1.5 px-3 font-semibold">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-md-outline-variant/30 font-mono">
                  {pauseState.variables.map((v) => (
                    <tr key={`${v.scope}-${v.name}`}>
                      <td className="py-1.5 px-3 font-semibold text-md-on-surface whitespace-nowrap">
                        {v.name}
                        {v.scope === 'local' && (
                          <span className="ml-1.5 font-sans text-[10px] text-md-primary">
                            local
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-md-on-surface-variant whitespace-nowrap">
                        {v.type}
                      </td>
                      <td className="py-1.5 px-3 text-md-primary break-all">{v.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
