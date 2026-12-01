import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Pause, Play, Trash2, Volume2 } from 'lucide-react';
import type { Esp32BoardSpec, Esp32State, LogicSample } from '../types/micropython';

interface LogicAnalyzerPanelProps {
  samples: LogicSample[];
  espState: Esp32State;
  boardSpec: Esp32BoardSpec;
  paused: boolean;
  onTogglePause: () => void;
  onClear: () => void;
}

interface ChannelDef {
  key: string;
  pin?: number;
  label: string;
  color: string;
  kind: 'pin' | 'buzzer' | 'encoder';
}

export function LogicAnalyzerPanel({
  samples,
  espState,
  boardSpec,
  paused,
  onTogglePause,
  onClear,
}: LogicAnalyzerPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [windowSize, setWindowSize] = useState<30 | 60 | 120>(60);

  const channels: ChannelDef[] = useMemo(
    () => [
      { key: `gpio-${boardSpec.ledPin}`, pin: boardSpec.ledPin, label: `IO${boardSpec.ledPin} LED`, color: '#38BDF8', kind: 'pin' },
      { key: `gpio-${boardSpec.pwmPin}`, pin: boardSpec.pwmPin, label: `IO${boardSpec.pwmPin} PWM`, color: '#F59E0B', kind: 'pin' },
      { key: `gpio-${boardSpec.buttonPin}`, pin: boardSpec.buttonPin, label: `IO${boardSpec.buttonPin} BTN`, color: '#F43F5E', kind: 'pin' },
      { key: 'gpio-16', pin: 16, label: 'IO16 RELAY', color: '#22C55E', kind: 'pin' },
      { key: 'gpio-17', pin: 17, label: 'IO17 SERVO', color: '#A855F7', kind: 'pin' },
      { key: 'gpio-18', pin: 18, label: 'IO18 BUZZER', color: '#14B8A6', kind: 'buzzer' },
    ],
    [boardSpec]
  );

  const visibleSamples = useMemo(
    () => samples.slice(-windowSize),
    [samples, windowSize]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#090E17';
    ctx.fillRect(0, 0, w, h);

    // Subtle oscilloscope grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    const cols = 10;
    for (let c = 1; c < cols; c++) {
      const gx = (w / cols) * c;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    const rowHeight = h / channels.length;
    const leftGutter = 78;
    const plotW = w - leftGutter - 10;

    channels.forEach((ch, idx) => {
      const rowTop = idx * rowHeight;
      const highY = rowTop + 10;
      const lowY = rowTop + rowHeight - 10;

      // Row divider
      if (idx > 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.beginPath();
        ctx.moveTo(0, rowTop);
        ctx.lineTo(w, rowTop);
        ctx.stroke();
      }

      // Channel label
      ctx.fillStyle = ch.color;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(ch.label, 8, rowTop + rowHeight / 2 + 3);

      if (visibleSamples.length === 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.beginPath();
        ctx.moveTo(leftGutter, lowY);
        ctx.lineTo(w - 10, lowY);
        ctx.stroke();
        return;
      }

      const stepX = plotW / Math.max(1, visibleSamples.length - 1);

      ctx.strokeStyle = ch.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();

      visibleSamples.forEach((sample, sIdx) => {
        const x = leftGutter + sIdx * stepX;
        let level = 0;
        if (ch.kind === 'buzzer') {
          const pin = sample.pins[18];
          if (sample.buzzerFreq > 0 || (pin && pin.pwmDuty > 0)) {
            const duty = pin?.pwmDuty ? pin.pwmDuty / 1023 : 0.5;
            level = sIdx % 2 === 0 ? duty : 0.08;
          }
        } else if (ch.pin !== undefined) {
          const p = sample.pins[ch.pin];
          if (p) {
            if (p.mode === 'PWM') {
              level = p.duty > 0 ? (sIdx % 2 === 0 ? Math.max(0.2, p.duty / 1023) : 0.05) : 0;
            } else {
              level = Math.max(0, Math.min(1, p.value));
            }
          }
        }

        const y = lowY - level * (lowY - highY);
        if (sIdx === 0) {
          ctx.moveTo(x, y);
        } else {
          const prevSample = visibleSamples[sIdx - 1];
          const prevPin = ch.pin !== undefined ? prevSample.pins[ch.pin] : undefined;
          const prevLevel =
            ch.kind === 'buzzer'
              ? prevSample.buzzerFreq > 0 && (sIdx - 1) % 2 === 0
                ? 0.5
                : 0
              : prevPin
                ? prevPin.mode === 'PWM'
                  ? (sIdx - 1) % 2 === 0 && prevPin.duty > 0
                    ? Math.max(0.2, prevPin.duty / 1023)
                    : 0.05
                  : Math.max(0, Math.min(1, prevPin.value))
                : 0;
          const prevY = lowY - prevLevel * (lowY - highY);
          ctx.lineTo(x, prevY);
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    });
  }, [channels, visibleSamples]);

  const pwmPin = espState.pins[boardSpec.pwmPin];

  return (
    <div className="bg-md-card rounded-3xl border border-md-outline-variant/60 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-md-outline-variant/40">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="w-4 h-4 text-md-primary shrink-0" />
          <h3 className="font-display text-base font-semibold text-md-on-surface truncate">
            Live GPIO Logic Analyzer &amp; PWM Plotter
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {([30, 60, 120] as const).map((win) => (
            <button
              key={win}
              type="button"
              onClick={() => setWindowSize(win)}
              className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
                windowSize === win
                  ? 'bg-md-secondary-container text-md-on-secondary-container border-md-primary'
                  : 'bg-md-surface-container-low text-md-on-surface-variant border-md-outline-variant'
              }`}
            >
              {win}S
            </button>
          ))}
          <button
            type="button"
            onClick={onTogglePause}
            className="min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold bg-md-surface-container-low border border-md-outline-variant text-md-on-surface inline-flex items-center gap-1 hover:bg-md-surface-container"
          >
            {paused ? <Play className="w-3 h-3 text-md-primary" /> : <Pause className="w-3 h-3" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={onClear}
            title="Clear trace buffer"
            aria-label="Clear logic analyzer samples"
            className="min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold bg-md-surface-container-low border border-md-outline-variant text-md-on-surface-variant hover:text-md-on-surface inline-flex items-center gap-1"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden border border-slate-800 bg-[#090E17]">
        <canvas
          ref={canvasRef}
          width={560}
          height={252}
          className="w-full h-[230px] block"
          aria-label="Real-time ESP32 GPIO and PWM digital logic analyzer waveforms"
        />
      </div>

      {/* Live Telemetry Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
        <div className="bg-md-surface-container-low rounded-xl border border-md-outline-variant/40 px-3 py-2">
          <div className="text-[10px] text-md-on-surface-variant">PWM IO{boardSpec.pwmPin}</div>
          <div className="font-semibold text-md-on-surface tabular-nums">
            {pwmPin?.mode === 'PWM' ? `${pwmPin.pwmFreq} Hz · ${pwmPin.pwmDuty}/1023` : 'Idle'}
          </div>
        </div>
        <div className="bg-md-surface-container-low rounded-xl border border-md-outline-variant/40 px-3 py-2">
          <div className="text-[10px] text-md-on-surface-variant flex items-center gap-1">
            <Volume2 className="w-3 h-3 text-teal-500" />
            <span>Piezo Buzzer IO18</span>
          </div>
          <div className="font-semibold text-md-on-surface tabular-nums">
            {espState.buzzer.active ? `${espState.buzzer.freq} Hz` : 'Silent'}
          </div>
        </div>
        <div className="bg-md-surface-container-low rounded-xl border border-md-outline-variant/40 px-3 py-2 col-span-2 sm:col-span-1">
          <div className="text-[10px] text-md-on-surface-variant">Captured Samples</div>
          <div className="font-semibold text-md-on-surface tabular-nums">
            {samples.length} frames
          </div>
        </div>
      </div>
    </div>
  );
}
