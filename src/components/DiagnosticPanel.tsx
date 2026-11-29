import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Cpu, HardDrive, Zap, Pause, Play, Trash2 } from 'lucide-react';
import type { Esp32BoardSpec, Esp32State, SerialLine } from '../types/micropython';

interface DiagnosticPanelProps {
  boardSpec: Esp32BoardSpec;
  espState: Esp32State;
  code: string;
  serialLines: SerialLine[];
  isRunning: boolean;
  isPaused: boolean;
}

interface TelemetrySample {
  id: number;
  timeLabel: string;
  cpuPct: number;
  ramKb: number;
  ramPct: number;
  powerMw: number;
}

const MAX_SAMPLES = 36;
const CHART_W = 560;
const CHART_H = 164;
const PAD_L = 34;
const PAD_R = 12;
const PAD_T = 12;
const PAD_B = 22;

function getBasePowerMw(board: Esp32BoardSpec, isRunning: boolean): number {
  const arch = board.architecture.toLowerCase();
  const isRiscVLowPower =
    board.id === 'esp32-c2' ||
    board.id === 'esp32-c3' ||
    board.id === 'esp32-c6' ||
    board.id === 'esp32-h2' ||
    board.id === 'esp32-h21' ||
    board.id === 'esp32-h4';
  const isHighPerf = board.id === 'esp32-p4' || board.id === 'esp32-s31';

  const idleMw = isRiscVLowPower ? 24 : isHighPerf ? 54 : 36;
  const activeCpuMw = isRiscVLowPower
    ? 44
    : isHighPerf
      ? 145
      : arch.includes('lx7')
        ? 105
        : 92;

  return isRunning ? activeCpuMw : idleMw;
}

function estimateScriptMemoryKb(code: string, board: Esp32BoardSpec, espState: Esp32State): number {
  // Firmware + MicroPython VM baseline scaled conservatively within board SRAM
  const maxKb = Math.max(board.sramKb, 256);
  const vmBaseKb = Math.min(maxKb * 0.24, 96);

  let moduleKb = 0;
  if (/\bnetwork\b|\burequests\b|\bsocket\b/.test(code)) moduleKb += 34;
  if (/\bssd1306\b/.test(code) || espState.oledActive) moduleKb += 14;
  if (/\bneopixel\b/.test(code)) moduleKb += 5;
  if (/\bdht\b/.test(code)) moduleKb += 3.5;
  if (/\bmachine\b/.test(code)) moduleKb += 6;

  // Dynamic heap allocations from interpreter memFree delta + active lines
  const heapDeltaKb = Math.max(0, (111168 - espState.memFree) / 1024);
  const lineCountKb = Math.min(18, code.split('\n').length * 0.22);

  return Math.min(maxKb * 0.94, Math.round((vmBaseKb + moduleKb + heapDeltaKb + lineCountKb) * 10) / 10);
}

function computeLiveMetrics(
  board: Esp32BoardSpec,
  espState: Esp32State,
  code: string,
  recentLinesDelta: number,
  isRunning: boolean,
  isPaused: boolean,
  tickPhase: number
): { cpuPct: number; ramKb: number; ramPct: number; powerMw: number } {
  const activePins = Object.values(espState.pins);
  const pwmCount = activePins.filter((p) => p.mode === 'PWM').length;
  const outCount = activePins.filter((p) => p.mode === 'OUT' && p.value > 0).length;
  const adcCount = activePins.filter((p) => p.mode === 'ADC').length;

  const litNeoPower = espState.neopixels.reduce((sum, [r, g, b]) => {
    return sum + ((r + g + b) / 765) * 52;
  }, 0);

  let oledLitPixels = 0;
  if (espState.oledActive) {
    for (let i = 0; i < espState.oledBuffer.length; i += 4) {
      if (espState.oledBuffer[i]) oledLitPixels += 4;
    }
  }
  const oledPowerMw = espState.oledActive ? 14 + oledLitPixels * 0.0025 : 0;
  const wifiPowerMw = espState.wifi.connected ? 215 : espState.wifi.active ? 160 : 0;
  const pinPowerMw = outCount * 7.5 + pwmCount * 9.5 + adcCount * 3.5;

  // CPU load estimate
  let cpuPct = 2.4;
  if (isPaused) {
    cpuPct = 1.8;
  } else if (isRunning) {
    const coreFactor = board.cores.toLowerCase().includes('dual') ? 0.68 : 1.0;
    const freqFactor = Math.min(1.35, Math.max(0.65, 240 / Math.max(board.maxFreqMhz, 96)));
    const hasTightLoop = /\bwhile\s+True\b|\bfor\s+\w+\s+in\s+range\b/.test(code);
    const hasSleep = /\bsleep(?:_ms|_us)?\s*\(/.test(code);
    const rawWork =
      (hasTightLoop ? (hasSleep ? 28 : 68) : 22) +
      pwmCount * 7 +
      (espState.oledActive ? 11 : 0) +
      (litNeoPower > 0 ? 9 : 0) +
      (espState.wifi.active ? 14 : 0) +
      Math.min(16, recentLinesDelta * 4);

    const wave = Math.sin(tickPhase * 0.9) * 3.2 + Math.cos(tickPhase * 0.45) * 1.8;
    cpuPct = Math.min(98, Math.max(6, rawWork * coreFactor * freqFactor + wave));
  } else {
    cpuPct = 2.2 + Math.abs(Math.sin(tickPhase * 0.4)) * 1.4;
  }

  const ramKb = estimateScriptMemoryKb(code, board, espState);
  const ramPct = Math.min(100, (ramKb / Math.max(board.sramKb, 1)) * 100);

  const baseMw = getBasePowerMw(board, isRunning && !isPaused);
  const cpuDynamicMw = (cpuPct / 100) * (isRunning && !isPaused ? 48 : 8);
  const powerJitter = isRunning && !isPaused ? Math.sin(tickPhase * 1.2) * 3.5 : Math.sin(tickPhase * 0.3) * 0.8;
  const powerMw = Math.max(12, Math.round(baseMw + cpuDynamicMw + wifiPowerMw + oledPowerMw + litNeoPower + pinPowerMw + powerJitter));

  return {
    cpuPct: Math.round(cpuPct * 10) / 10,
    ramKb,
    ramPct: Math.round(ramPct * 10) / 10,
    powerMw,
  };
}

function buildPolylinePath(
  samples: TelemetrySample[],
  getNormalizedY: (s: TelemetrySample) => number
): { linePath: string; areaPath: string } {
  if (samples.length === 0) return { linePath: '', areaPath: '' };
  const plotW = CHART_W - PAD_L - PAD_R;
  const plotH = CHART_H - PAD_T - PAD_B;

  const coords = samples.map((s, idx) => {
    const x =
      samples.length === 1
        ? PAD_L + plotW
        : PAD_L + (idx / Math.max(MAX_SAMPLES - 1, samples.length - 1)) * plotW;
    const clampedY = Math.max(0, Math.min(1, getNormalizedY(s)));
    const y = PAD_T + (1 - clampedY) * plotH;
    return { x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');
  const first = coords[0];
  const last = coords[coords.length - 1];
  const bottomY = (PAD_T + plotH).toFixed(1);
  const areaPath = `${linePath} L${last.x.toFixed(1)},${bottomY} L${first.x.toFixed(1)},${bottomY} Z`;

  return { linePath, areaPath };
}

export function DiagnosticPanel({
  boardSpec,
  espState,
  code,
  serialLines,
  isRunning,
  isPaused,
}: DiagnosticPanelProps) {
  const [samples, setSamples] = useState<TelemetrySample[]>(() => {
    const initial = computeLiveMetrics(boardSpec, espState, code, 0, isRunning, isPaused, 0);
    return [
      {
        id: 1,
        timeLabel: new Date().toTimeString().slice(0, 8),
        ...initial,
      },
    ];
  });
  const [isRecordingPaused, setIsRecordingPaused] = useState(false);
  const [showCpu, setShowCpu] = useState(true);
  const [showRam, setShowRam] = useState(true);
  const [showPower, setShowPower] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const tickCountRef = useRef(1);
  const prevSerialLenRef = useRef(serialLines.length);

  const latestPropsRef = useRef({
    boardSpec,
    espState,
    code,
    serialLen: serialLines.length,
    isRunning,
    isPaused,
    isRecordingPaused,
  });
  latestPropsRef.current = {
    boardSpec,
    espState,
    code,
    serialLen: serialLines.length,
    isRunning,
    isPaused,
    isRecordingPaused,
  };

  // Sample continuously every 400ms while active, or every 900ms when idle
  useEffect(() => {
    const intervalMs = isRunning && !isPaused ? 380 : 900;
    const timer = window.setInterval(() => {
      const cur = latestPropsRef.current;
      if (cur.isRecordingPaused) return;

      const delta = Math.max(0, cur.serialLen - prevSerialLenRef.current);
      prevSerialLenRef.current = cur.serialLen;
      tickCountRef.current += 1;

      const metrics = computeLiveMetrics(
        cur.boardSpec,
        cur.espState,
        cur.code,
        delta,
        cur.isRunning,
        cur.isPaused,
        tickCountRef.current
      );

      const sample: TelemetrySample = {
        id: tickCountRef.current,
        timeLabel: new Date().toTimeString().slice(0, 8),
        ...metrics,
      };

      setSamples((prev) => [...prev.slice(-(MAX_SAMPLES - 1)), sample]);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isRunning, isPaused]);

  // Immediate sample whenever board target or running state changes
  useEffect(() => {
    if (isRecordingPaused) return;
    tickCountRef.current += 1;
    const metrics = computeLiveMetrics(
      boardSpec,
      espState,
      code,
      0,
      isRunning,
      isPaused,
      tickCountRef.current
    );
    setSamples((prev) => [
      ...prev.slice(-(MAX_SAMPLES - 1)),
      {
        id: tickCountRef.current,
        timeLabel: new Date().toTimeString().slice(0, 8),
        ...metrics,
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardSpec.id, isRunning, isPaused]);

  const maxPowerScale = useMemo(() => {
    const peak = Math.max(320, ...samples.map((s) => s.powerMw * 1.15));
    return Math.ceil(peak / 50) * 50;
  }, [samples]);

  const cpuPaths = useMemo(
    () => buildPolylinePath(samples, (s) => s.cpuPct / 100),
    [samples]
  );
  const ramPaths = useMemo(
    () => buildPolylinePath(samples, (s) => s.ramPct / 100),
    [samples]
  );
  const powerPaths = useMemo(
    () => buildPolylinePath(samples, (s) => s.powerMw / maxPowerScale),
    [samples, maxPowerScale]
  );

  const activeSample =
    hoverIdx !== null && samples[hoverIdx]
      ? samples[hoverIdx]
      : samples[samples.length - 1];

  const peakPower = Math.max(...samples.map((s) => s.powerMw));
  const peakCpu = Math.max(...samples.map((s) => s.cpuPct));

  const plotW = CHART_W - PAD_L - PAD_R;
  const plotH = CHART_H - PAD_T - PAD_B;

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (samples.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CHART_W;
    const normX = Math.max(0, Math.min(1, (relX - PAD_L) / plotW));
    const denom = Math.max(MAX_SAMPLES - 1, samples.length - 1);
    const approxIdx = Math.round(normX * denom);
    if (approxIdx >= 0 && approxIdx < samples.length) {
      setHoverIdx(approxIdx);
    } else {
      setHoverIdx(null);
    }
  };

  return (
    <section
      aria-label="System Diagnostics"
      className="bg-md-surface-container-low rounded-3xl border border-md-outline-variant/60 p-4 sm:p-5 space-y-4"
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-md-outline-variant/40">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-md-primary" />
          <div>
            <h2 className="font-display text-base font-semibold text-md-on-surface leading-tight">
              Runtime &amp; Power Diagnostics
            </h2>
            <p className="text-[11px] text-md-on-surface-variant">
              {boardSpec.name} · {boardSpec.maxFreqMhz} MHz · {boardSpec.sramKb} KB SRAM
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsRecordingPaused((v) => !v)}
            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-xl bg-md-card border border-md-outline-variant text-[11px] font-semibold text-md-on-surface hover:bg-md-surface-container transition-colors"
          >
            {isRecordingPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            {isRecordingPaused ? 'Resume' : 'Hold'}
          </button>
          <button
            type="button"
            onClick={() => {
              const baseline = computeLiveMetrics(boardSpec, espState, code, 0, isRunning, isPaused, tickCountRef.current);
              setSamples([{ id: ++tickCountRef.current, timeLabel: new Date().toTimeString().slice(0, 8), ...baseline }]);
              setHoverIdx(null);
            }}
            title="Clear telemetry history"
            aria-label="Clear telemetry history"
            className="min-w-[32px] min-h-[32px] rounded-xl bg-md-card border border-md-outline-variant flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Numeric Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setShowCpu((v) => !v)}
          aria-pressed={showCpu}
          className={`text-left rounded-2xl p-3 border transition-colors ${
            showCpu
              ? 'bg-md-card border-emerald-500/50'
              : 'bg-md-surface-container/50 border-md-outline-variant/40 opacity-60'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] text-md-on-surface-variant">
            <span className="inline-flex items-center gap-1 font-medium">
              <Cpu className="w-3.5 h-3.5 text-emerald-500" />
              CPU
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-md-on-surface tabular-nums">
            {activeSample.cpuPct.toFixed(1)}%
          </div>
          <div className="text-[10px] text-md-on-surface-variant font-mono tabular-nums">
            Peak {peakCpu.toFixed(0)}%
          </div>
        </button>

        <button
          type="button"
          onClick={() => setShowRam((v) => !v)}
          aria-pressed={showRam}
          className={`text-left rounded-2xl p-3 border transition-colors ${
            showRam
              ? 'bg-md-card border-sky-500/50'
              : 'bg-md-surface-container/50 border-md-outline-variant/40 opacity-60'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] text-md-on-surface-variant">
            <span className="inline-flex items-center gap-1 font-medium">
              <HardDrive className="w-3.5 h-3.5 text-sky-500" />
              RAM
            </span>
            <span className="w-2 h-2 rounded-full bg-sky-500" aria-hidden="true" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-md-on-surface tabular-nums">
            {activeSample.ramKb.toFixed(0)} KB
          </div>
          <div className="text-[10px] text-md-on-surface-variant font-mono tabular-nums">
            {activeSample.ramPct.toFixed(0)}% of {boardSpec.sramKb}K
          </div>
        </button>

        <button
          type="button"
          onClick={() => setShowPower((v) => !v)}
          aria-pressed={showPower}
          className={`text-left rounded-2xl p-3 border transition-colors ${
            showPower
              ? 'bg-md-card border-amber-500/50'
              : 'bg-md-surface-container/50 border-md-outline-variant/40 opacity-60'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] text-md-on-surface-variant">
            <span className="inline-flex items-center gap-1 font-medium">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              Power
            </span>
            <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-md-on-surface tabular-nums">
            {activeSample.powerMw} mW
          </div>
          <div className="text-[10px] text-md-on-surface-variant font-mono tabular-nums">
            Peak {peakPower} mW ({(activeSample.powerMw / 3.3).toFixed(0)} mA)
          </div>
        </button>
      </div>

      {/* Real-Time Multi-Line SVG Graph */}
      <div className="bg-md-card rounded-2xl border border-md-outline-variant/50 p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-md-on-surface-variant">
          <span className="font-mono">
            {hoverIdx !== null ? `Sample @ ${activeSample.timeLabel}` : 'Live Telemetry Timeline'}
          </span>
          <span className="font-mono">
            Scale: 0–100% CPU/RAM · 0–{maxPowerScale} mW
          </span>
        </div>

        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="w-full h-40 select-none overflow-visible"
          role="img"
          aria-label="Real-time graph of simulated CPU usage, RAM consumption, and power draw"
          onPointerMove={handleSvgPointerMove}
          onPointerLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = PAD_T + (1 - t) * plotH;
            const pctLabel = Math.round(t * 100);
            return (
              <g key={t}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={CHART_W - PAD_R}
                  y2={y}
                  stroke="currentColor"
                  className="text-md-outline-variant/40"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={PAD_L - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  className="fill-md-on-surface-variant font-mono"
                >
                  {pctLabel}%
                </text>
              </g>
            );
          })}

          {/* Area fills + Curves */}
          {showPower && powerPaths.areaPath && (
            <>
              <path d={powerPaths.areaPath} fill="#f59e0b" fillOpacity={0.1} />
              <path
                d={powerPaths.linePath}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}

          {showRam && ramPaths.areaPath && (
            <>
              <path d={ramPaths.areaPath} fill="#0ea5e9" fillOpacity={0.09} />
              <path
                d={ramPaths.linePath}
                fill="none"
                stroke="#0ea5e9"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}

          {showCpu && cpuPaths.areaPath && (
            <>
              <path d={cpuPaths.areaPath} fill="#10b981" fillOpacity={0.12} />
              <path
                d={cpuPaths.linePath}
                fill="none"
                stroke="#10b981"
                strokeWidth={2.25}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}

          {/* Hover cursor & active sample dots */}
          {hoverIdx !== null && samples[hoverIdx] && (() => {
            const denom = Math.max(MAX_SAMPLES - 1, samples.length - 1);
            const cx =
              samples.length === 1
                ? PAD_L + plotW
                : PAD_L + (hoverIdx / denom) * plotW;
            const s = samples[hoverIdx];
            const cpuY = PAD_T + (1 - Math.min(1, s.cpuPct / 100)) * plotH;
            const ramY = PAD_T + (1 - Math.min(1, s.ramPct / 100)) * plotH;
            const powY = PAD_T + (1 - Math.min(1, s.powerMw / maxPowerScale)) * plotH;
            return (
              <g>
                <line
                  x1={cx}
                  y1={PAD_T}
                  x2={cx}
                  y2={PAD_T + plotH}
                  stroke="currentColor"
                  className="text-md-primary/60"
                  strokeWidth={1}
                />
                {showPower && <circle cx={cx} cy={powY} r={3.5} fill="#f59e0b" />}
                {showRam && <circle cx={cx} cy={ramY} r={3.5} fill="#0ea5e9" />}
                {showCpu && <circle cx={cx} cy={cpuY} r={4} fill="#10b981" />}
              </g>
            );
          })()}
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-md-on-surface-variant pt-1 border-t border-md-outline-variant/30">
          <span>
            Click CPU / RAM / Power cards above to toggle traces · Hover graph to inspect
          </span>
          <span className="font-mono">
            Wi-Fi: {espState.wifi.connected ? 'TX/RX' : espState.wifi.active ? 'ON' : 'OFF'} · NeoPixels:{' '}
            {espState.neopixels.filter(([r, g, b]) => r + g + b > 0).length}/8
          </span>
        </div>
      </div>
    </section>
  );
}
