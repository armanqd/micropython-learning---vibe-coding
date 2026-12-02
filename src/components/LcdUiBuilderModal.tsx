import { useMemo, useState } from 'react';
import { Layers, Play, Plus, Trash2, X } from 'lucide-react';
import { showSnackbar } from '../utils/snackbar';

export interface LcdUiWidget {
  id: string;
  kind: 'banner' | 'text' | 'gauge' | 'button' | 'circle';
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  value: number;
  color: string;
}

type LcdDriverTarget = 'RLCD' | 'SPI_LCD' | 'QSPI_LCD' | 'RGB_LCD' | 'MIPI_LCD';

interface LcdUiBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyCode: (code: string, runImmediately: boolean) => void;
}

const DEFAULT_WIDGETS: LcdUiWidget[] = [
  { id: 'w1', kind: 'banner', x: 0, y: 0, w: 160, h: 22, label: 'WAVESHARE OS', value: 0, color: '#0B4EA2' },
  { id: 'w2', kind: 'text', x: 10, y: 32, w: 100, h: 12, label: 'TEMP: 24.5C', value: 0, color: '#38BDF8' },
  { id: 'w3', kind: 'gauge', x: 10, y: 50, w: 140, h: 16, label: 'LOAD', value: 72, color: '#22C55E' },
  { id: 'w4', kind: 'button', x: 12, y: 80, w: 68, h: 26, label: 'START', value: 0, color: '#10B981' },
  { id: 'w5', kind: 'circle', x: 124, y: 92, w: 28, h: 28, label: '', value: 14, color: '#F59E0B' },
];

export function LcdUiBuilderModal({
  isOpen,
  onClose,
  onApplyCode,
}: LcdUiBuilderModalProps) {
  const [target, setTarget] = useState<LcdDriverTarget>('QSPI_LCD');
  const [bgHex, setBgHex] = useState('#090D16');
  const [widgets, setWidgets] = useState<LcdUiWidget[]>(DEFAULT_WIDGETS);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_WIDGETS[0].id);

  const selectedWidget = widgets.find((w) => w.id === selectedId) ?? widgets[0] ?? null;

  const generatedPython = useMemo(() => {
    const isRlcd = target === 'RLCD';
    const ctor = isRlcd ? 'waveshare_lcd.RLCD(protocol="QSPI")' : `waveshare_lcd.${target}()`;
    const toHexInt = (hex: string) => {
      if (isRlcd) {
        return hex.toUpperCase() === '#FFFFFF' || hex.toUpperCase() === '#D4DED8' ? '0' : '1';
      }
      return `0x${hex.replace('#', '').toUpperCase()}`;
    };

    const lines: string[] = [
      'import waveshare_lcd',
      '',
      `lcd = ${ctor}`,
      'lcd.init()',
      isRlcd ? 'lcd.frontlight(True)' : 'lcd.backlight(True)',
      `lcd.fill(${isRlcd ? '0' : toHexInt(bgHex)})`,
    ];

    for (const w of widgets) {
      const colExpr = toHexInt(w.color);
      if (w.kind === 'banner') {
        lines.push(`lcd.fill_rect(${w.x}, ${w.y}, ${w.w}, ${w.h}, ${colExpr})`);
        lines.push(`lcd.text(${JSON.stringify(w.label)}, ${w.x + 8}, ${w.y + 7}, ${isRlcd ? '0' : '0xFFFFFF'})`);
      } else if (w.kind === 'text') {
        lines.push(`lcd.text(${JSON.stringify(w.label)}, ${w.x}, ${w.y}, ${colExpr})`);
      } else if (w.kind === 'gauge') {
        const fillW = Math.max(0, Math.round(((w.w - 4) * Math.max(0, Math.min(100, w.value))) / 100));
        lines.push(`lcd.rect(${w.x}, ${w.y}, ${w.w}, ${w.h}, ${isRlcd ? '1' : '0x64748B'})`);
        lines.push(`lcd.fill_rect(${w.x + 2}, ${w.y + 2}, ${fillW}, ${Math.max(4, w.h - 4)}, ${colExpr})`);
      } else if (w.kind === 'button') {
        lines.push(`lcd.fill_rect(${w.x}, ${w.y}, ${w.w}, ${w.h}, ${colExpr})`);
        lines.push(`lcd.text(${JSON.stringify(w.label)}, ${w.x + 10}, ${w.y + 9}, ${isRlcd ? '0' : '0xFFFFFF'})`);
      } else if (w.kind === 'circle') {
        const r = Math.max(4, Math.round(w.value || 14));
        lines.push(`lcd.fill_circle(${w.x}, ${w.y}, ${r}, ${colExpr})`);
      }
    }

    lines.push('lcd.show()');
    return lines.join('\n');
  }, [target, bgHex, widgets]);

  if (!isOpen) return null;

  const updateSelected = (patch: Partial<LcdUiWidget>) => {
    if (!selectedWidget) return;
    setWidgets((prev) =>
      prev.map((w) => (w.id === selectedWidget.id ? { ...w, ...patch } : w))
    );
  };

  const addWidget = (kind: LcdUiWidget['kind']) => {
    const id = `w-${Date.now().toString(36).slice(-4)}`;
    const defaults: Record<LcdUiWidget['kind'], Omit<LcdUiWidget, 'id'>> = {
      banner: { kind: 'banner', x: 0, y: 0, w: 160, h: 20, label: 'HEADER', value: 0, color: '#0B4EA2' },
      text: { kind: 'text', x: 12, y: 40, w: 96, h: 12, label: 'STATUS OK', value: 0, color: '#38BDF8' },
      gauge: { kind: 'gauge', x: 12, y: 64, w: 136, h: 14, label: 'BAR', value: 65, color: '#22C55E' },
      button: { kind: 'button', x: 18, y: 84, w: 64, h: 24, label: 'ACTION', value: 0, color: '#6366F1' },
      circle: { kind: 'circle', x: 120, y: 88, w: 28, h: 28, label: '', value: 14, color: '#F59E0B' },
    };
    const next: LcdUiWidget = { id, ...defaults[kind] };
    setWidgets((prev) => [...prev, next]);
    setSelectedId(id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Waveshare Visual LCD UI Builder"
    >
      <div className="m3-sheet-enter w-full sm:max-w-4xl max-h-[92dvh] sm:max-h-[90vh] pb-safe flex flex-col bg-md-surface-container-low text-md-on-surface rounded-t-[28px] sm:rounded-[28px] m3-elev-3 overflow-hidden">
        <div className="w-8 h-1 bg-md-outline/40 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
        <div className="px-5 py-3.5 border-b border-md-outline-variant/40 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-md-primary-container text-md-on-primary-container flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </span>
            <h2 className="font-display text-base sm:text-lg font-bold truncate">
              Visual UI Builder · Waveshare LCD / RLCD
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Visual UI Builder"
            className="m3-pressable min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container-high shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: 160x120 interactive preview + widget palette */}
          <div className="md:col-span-6 space-y-3.5">
            <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 py-0.5">
              {(['RLCD', 'SPI_LCD', 'QSPI_LCD', 'RGB_LCD', 'MIPI_LCD'] as const).map((drv) => (
                <button
                  key={drv}
                  type="button"
                  onClick={() => setTarget(drv)}
                  className={`m3-pressable min-h-[34px] px-3 py-1 rounded-full font-mono text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    target === drv
                      ? 'bg-[#0B4EA2] text-white'
                      : 'bg-md-card text-md-on-surface-variant hover:text-md-on-surface'
                  }`}
                >
                  {drv}
                </button>
              ))}
            </div>

            {/* Interactive SVG 160x120 screen stage */}
            <div className="bg-slate-900 rounded-2xl p-3 border border-slate-800 flex justify-center">
              <svg
                viewBox="0 0 160 120"
                className="w-full max-w-[320px] aspect-[4/3] rounded-lg border border-[#0B4EA2]"
                style={{ backgroundColor: target === 'RLCD' ? '#D4DED8' : bgHex }}
              >
                {widgets.map((w) => {
                  const isSel = w.id === selectedWidget?.id;
                  const fillCol = target === 'RLCD' ? '#11181C' : w.color;
                  if (w.kind === 'banner' || w.kind === 'button') {
                    return (
                      <g
                        key={w.id}
                        onClick={() => setSelectedId(w.id)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={w.x}
                          y={w.y}
                          width={w.w}
                          height={w.h}
                          fill={fillCol}
                          stroke={isSel ? '#FACC15' : 'none'}
                          strokeWidth={1.5}
                        />
                        <text
                          x={w.x + 8}
                          y={w.y + Math.min(w.h - 5, 14)}
                          fill="#FFFFFF"
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          {w.label}
                        </text>
                      </g>
                    );
                  }
                  if (w.kind === 'gauge') {
                    const fillW = Math.max(0, Math.round(((w.w - 4) * Math.max(0, Math.min(100, w.value))) / 100));
                    return (
                      <g key={w.id} onClick={() => setSelectedId(w.id)} className="cursor-pointer">
                        <rect
                          x={w.x}
                          y={w.y}
                          width={w.w}
                          height={w.h}
                          fill="none"
                          stroke={isSel ? '#FACC15' : '#64748B'}
                          strokeWidth={1.2}
                        />
                        <rect
                          x={w.x + 2}
                          y={w.y + 2}
                          width={fillW}
                          height={Math.max(4, w.h - 4)}
                          fill={fillCol}
                        />
                      </g>
                    );
                  }
                  if (w.kind === 'circle') {
                    const r = Math.max(4, w.value || 14);
                    return (
                      <circle
                        key={w.id}
                        cx={w.x}
                        cy={w.y}
                        r={r}
                        fill={fillCol}
                        stroke={isSel ? '#FACC15' : 'none'}
                        strokeWidth={1.5}
                        onClick={() => setSelectedId(w.id)}
                        className="cursor-pointer"
                      />
                    );
                  }
                  return (
                    <text
                      key={w.id}
                      x={w.x}
                      y={w.y + 8}
                      fill={fillCol}
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="bold"
                      onClick={() => setSelectedId(w.id)}
                      className="cursor-pointer"
                    >
                      {w.label}
                    </text>
                  );
                })}
              </svg>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-md-on-surface-variant mr-1">
                Add:
              </span>
              {(['banner', 'text', 'gauge', 'button', 'circle'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => addWidget(kind)}
                  className="m3-pressable min-h-[34px] px-3 py-1 rounded-xl bg-md-card text-xs font-semibold inline-flex items-center gap-1 hover:bg-md-surface-container-high"
                >
                  <Plus className="w-3 h-3 text-md-primary" />
                  <span className="capitalize">{kind}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Widget Properties + Generated MicroPython */}
          <div className="md:col-span-6 space-y-3.5">
            {selectedWidget && (
              <div className="bg-md-card rounded-2xl p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-md-on-surface uppercase font-mono">
                    Edit {selectedWidget.kind}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1 text-[11px]">
                      <span>BG</span>
                      <input
                        type="color"
                        value={bgHex}
                        onChange={(e) => setBgHex(e.target.value)}
                        className="w-6 h-5 rounded border-0 cursor-pointer"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setWidgets((prev) => prev.filter((w) => w.id !== selectedWidget.id));
                      }}
                      className="p-1 rounded-lg text-md-error hover:bg-md-error-container"
                      title="Delete widget"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-md-on-surface-variant">X</span>
                    <input
                      type="number"
                      min={0}
                      max={155}
                      value={selectedWidget.x}
                      onChange={(e) => updateSelected({ x: Number(e.target.value) })}
                      className="w-full px-2 py-1 rounded-lg bg-md-card border border-md-outline-variant"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-md-on-surface-variant">Y</span>
                    <input
                      type="number"
                      min={0}
                      max={115}
                      value={selectedWidget.y}
                      onChange={(e) => updateSelected({ y: Number(e.target.value) })}
                      className="w-full px-2 py-1 rounded-lg bg-md-card border border-md-outline-variant"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-md-on-surface-variant">Width</span>
                    <input
                      type="number"
                      min={8}
                      max={160}
                      value={selectedWidget.w}
                      onChange={(e) => updateSelected({ w: Number(e.target.value) })}
                      className="w-full px-2 py-1 rounded-lg bg-md-card border border-md-outline-variant"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-md-on-surface-variant">Color</span>
                    <input
                      type="color"
                      value={selectedWidget.color}
                      onChange={(e) => updateSelected({ color: e.target.value })}
                      className="w-full h-7 rounded-lg bg-md-card border border-md-outline-variant cursor-pointer"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedWidget.kind !== 'circle' && (
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-md-on-surface-variant">Label</span>
                      <input
                        type="text"
                        value={selectedWidget.label}
                        onChange={(e) => updateSelected({ label: e.target.value })}
                        className="w-full px-2.5 py-1 rounded-lg bg-md-card border border-md-outline-variant font-mono"
                      />
                    </label>
                  )}
                  {(selectedWidget.kind === 'gauge' || selectedWidget.kind === 'circle') && (
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-md-on-surface-variant">
                        {selectedWidget.kind === 'gauge' ? 'Fill %' : 'Radius'}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={selectedWidget.value}
                        onChange={(e) => updateSelected({ value: Number(e.target.value) })}
                        className="w-full px-2.5 py-1 rounded-lg bg-md-card border border-md-outline-variant font-mono"
                      />
                    </label>
                  )}
                </div>
              </div>
            )}

            <pre className="p-3 rounded-2xl bg-slate-950 text-slate-200 border border-slate-800 font-mono text-[11px] max-h-48 overflow-auto whitespace-pre-wrap">
              <code>{generatedPython}</code>
            </pre>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onApplyCode(generatedPython, false);
                  showSnackbar({ message: `Inserted ${target} UI code into editor`, tone: 'success' });
                  onClose();
                }}
                className="m3-pressable min-h-[40px] px-4 rounded-full bg-md-secondary-container text-md-on-secondary-container text-xs font-semibold"
              >
                Insert Code
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyCode(generatedPython, true);
                  showSnackbar({ message: `Running UI on ${target} display`, tone: 'success' });
                  onClose();
                }}
                className="m3-pressable min-h-[40px] px-5 rounded-full bg-md-primary text-md-on-primary text-xs font-semibold inline-flex items-center gap-1.5 m3-elev-1"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Insert &amp; Run on Display</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
