import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
} from 'react';
import {
  Wifi,
  Thermometer,
  Droplets,
  Sliders,
  Cpu,
  Gauge,
  Zap,
  Compass,
  Play,
  Layers,
  Monitor,
  Sun,
  Ruler,
  RotateCw,
  Volume2,
  VolumeX,
  Grid3x3,
  Move3d,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { pwmBuzzerSynth } from '../utils/pwmAudio';
import {
  EPAPER_HEIGHT,
  EPAPER_WIDTH,
  LCD_HEIGHT,
  LCD_WIDTH,
  OLED_HEIGHT,
  OLED_WIDTH,
} from '../engine/micropythonInterpreter';
import { getBoardById } from '../data/esp32Boards';
import {
  DEFAULT_MOUNTED_WAVESHARE,
  WAVESHARE_COMPONENTS,
} from '../data/waveshareComponents';
import type {
  Esp32BoardSpec,
  Esp32State,
  HardwareInputs,
  WaveshareComponentId,
  WaveshareLcdState,
} from '../types/micropython';

interface LcdCanvasPreviewProps {
  lcd: WaveshareLcdState;
  title: string;
  subtitle: string;
  isReflective?: boolean;
  accentHex: string;
  touchState?: HardwareInputs['touch'];
  onTouchChange?: (touch: HardwareInputs['touch']) => void;
  zoomed?: boolean;
}

function LcdCanvasPreview({
  lcd,
  title,
  subtitle,
  isReflective = false,
  accentHex,
  touchState,
  onTouchChange,
  zoomed = false,
}: LcdCanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!lcd.active) {
      if (isReflective) {
        ctx.fillStyle = lcd.backlight ? '#E7EFEA' : '#C6D2CC';
        ctx.fillRect(0, 0, LCD_WIDTH, LCD_HEIGHT);
        ctx.strokeStyle = '#18222B';
        ctx.lineWidth = 2;
        ctx.strokeRect(5, 5, LCD_WIDTH - 10, LCD_HEIGHT - 10);
        ctx.fillStyle = '#0B4EA2';
        ctx.fillRect(9, 9, LCD_WIDTH - 18, 22);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('WAVESHARE RLCD', LCD_WIDTH / 2, 24);
        ctx.fillStyle = '#11181C';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(title, LCD_WIDTH / 2, 54);
        ctx.font = '9px monospace';
        ctx.fillText(`${lcd.protocol} REFLECTIVE`, LCD_WIDTH / 2, 74);
        ctx.fillText(lcd.backlight ? 'FRONTLIGHT ON' : 'AMBIENT MODE', LCD_WIDTH / 2, 92);
      } else {
        ctx.fillStyle = lcd.backlight ? '#09101E' : '#04070D';
        ctx.fillRect(0, 0, LCD_WIDTH, LCD_HEIGHT);
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 2;
        ctx.strokeRect(5, 5, LCD_WIDTH - 10, LCD_HEIGHT - 10);
        ctx.fillStyle = accentHex;
        ctx.fillRect(9, 9, LCD_WIDTH - 18, 22);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('WAVESHARE LCD', LCD_WIDTH / 2, 24);
        ctx.fillStyle = lcd.backlight ? '#E2E8F0' : '#475569';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(title, LCD_WIDTH / 2, 56);
        ctx.fillStyle = lcd.backlight ? '#38BDF8' : '#334155';
        ctx.font = '9px monospace';
        ctx.fillText(subtitle, LCD_WIDTH / 2, 76);
        ctx.fillText(lcd.backlight ? 'BACKLIGHT ON' : 'BACKLIGHT OFF', LCD_WIDTH / 2, 94);
      }
    } else {
      const imgData = ctx.createImageData(LCD_WIDTH, LCD_HEIGHT);
      const buf = lcd.buffer;
      const dimFactor = isReflective ? (lcd.backlight ? 1.0 : 0.86) : lcd.backlight ? 1.0 : 0.25;
      for (let i = 0; i < LCD_WIDTH * LCD_HEIGHT; i++) {
        const col = buf[i] ?? 0;
        const idx = i * 4;
        imgData.data[idx] = Math.round(((col >> 16) & 0xff) * dimFactor);
        imgData.data[idx + 1] = Math.round(((col >> 8) & 0xff) * dimFactor);
        imgData.data[idx + 2] = Math.round((col & 0xff) * dimFactor);
        imgData.data[idx + 3] = 255;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    if (touchState?.pressed) {
      const tx = Math.max(2, Math.min(LCD_WIDTH - 2, touchState.x));
      const ty = Math.max(2, Math.min(LCD_HEIGHT - 2, touchState.y));
      ctx.save();
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tx, ty, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(tx, ty, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }, [
    lcd.active,
    lcd.backlight,
    lcd.buffer,
    lcd.protocol,
    lcd.revision,
    isReflective,
    title,
    subtitle,
    accentHex,
    touchState?.pressed,
    touchState?.x,
    touchState?.y,
  ]);

  const mapPointerCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(LCD_WIDTH - 1, Math.round(((e.clientX - rect.left) / rect.width) * LCD_WIDTH)));
    const y = Math.max(0, Math.min(LCD_HEIGHT - 1, Math.round(((e.clientY - rect.top) / rect.height) * LCD_HEIGHT)));
    return { x, y };
  };

  return (
    <canvas
      ref={canvasRef}
      width={LCD_WIDTH}
      height={LCD_HEIGHT}
      onPointerDown={(e) => {
        if (!onTouchChange) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const pt = mapPointerCoords(e);
        onTouchChange({ ...pt, pressed: true });
      }}
      onPointerMove={(e) => {
        if (!onTouchChange || !touchState?.pressed) return;
        const pt = mapPointerCoords(e);
        onTouchChange({ ...pt, pressed: true });
      }}
      onPointerUp={(e) => {
        if (!onTouchChange) return;
        const pt = mapPointerCoords(e);
        onTouchChange({ ...pt, pressed: false });
      }}
      onPointerCancel={(e) => {
        if (!onTouchChange) return;
        const pt = mapPointerCoords(e);
        onTouchChange({ ...pt, pressed: false });
      }}
      className={`rounded-xl border-2 border-[#0B4EA2]/70 shrink-0 transition-all ${
        zoomed ? 'w-full max-w-[300px] aspect-[4/3]' : 'w-28 h-[84px]'
      } ${
        onTouchChange ? 'cursor-crosshair touch-none' : ''
      }`}
      style={{ imageRendering: 'pixelated' }}
      aria-label={`${title} ${subtitle} interactive touch display preview`}
    />
  );
}

interface Esp32BoardProps {
  state: Esp32State;
  inputs: HardwareInputs;
  onChangeInputs: (updater: (prev: HardwareInputs) => HardwareInputs) => void;
  onChangeState?: Dispatch<SetStateAction<Esp32State>>;
  boardSpec?: Esp32BoardSpec;
  mountedWaveshare?: WaveshareComponentId[];
  onToggleWaveshare?: (id: WaveshareComponentId) => void;
  onRunWaveshareSample?: (code: string, title: string) => void;
  compact?: boolean;
  highlightedPins?: number[];
  selectedPin?: number | null;
  onSelectPin?: (pin: number) => void;
}

export function Esp32Board({
  state,
  inputs,
  onChangeInputs,
  onChangeState,
  boardSpec,
  mountedWaveshare = DEFAULT_MOUNTED_WAVESHARE,
  onToggleWaveshare,
  onRunWaveshareSample,
  compact = false,
  highlightedPins = [],
  selectedPin = null,
  onSelectPin,
}: Esp32BoardProps) {
  const board = boardSpec ?? getBoardById('esp32');
  const oledCanvasRef = useRef<HTMLCanvasElement>(null);
  const epaperCanvasRef = useRef<HTMLCanvasElement>(null);
  const [buzzerMuted, setBuzzerMuted] = useState(() => pwmBuzzerSynth.isMuted());
  const [wsZoomMode, setWsZoomMode] = useState<'compact' | 'zoomed'>('compact');
  const [zoomedDisplayId, setZoomedDisplayId] = useState<string | null>(null);

  useEffect(() => {
    const canvas = oledCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.createImageData(OLED_WIDTH, OLED_HEIGHT);
    const buf = state.oledBuffer;
    for (let i = 0; i < OLED_WIDTH * OLED_HEIGHT; i++) {
      const lit = buf[i] === 1;
      const idx = i * 4;
      if (lit) {
        imgData.data[idx] = 125;
        imgData.data[idx + 1] = 249;
        imgData.data[idx + 2] = 255;
        imgData.data[idx + 3] = 255;
      } else {
        imgData.data[idx] = 8;
        imgData.data[idx + 1] = 13;
        imgData.data[idx + 2] = 23;
        imgData.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }, [state.oledBuffer]);

  // Draw Waveshare 1.54" 200x200 tri-tone e-Paper canvas
  useEffect(() => {
    const canvas = epaperCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!state.epaperActive) {
      ctx.fillStyle = '#F3EFE4';
      ctx.fillRect(0, 0, EPAPER_WIDTH, EPAPER_HEIGHT);
      ctx.strokeStyle = '#181A1C';
      ctx.lineWidth = 3;
      ctx.strokeRect(8, 8, EPAPER_WIDTH - 16, EPAPER_HEIGHT - 16);
      ctx.fillStyle = '#181A1C';
      ctx.fillRect(14, 14, EPAPER_WIDTH - 28, 34);
      ctx.fillStyle = '#F3EFE4';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('WAVESHARE', EPAPER_WIDTH / 2, 36);
      ctx.fillStyle = '#181A1C';
      ctx.font = 'bold 15px monospace';
      ctx.fillText('1.54" e-Paper V2', EPAPER_WIDTH / 2, 92);
      ctx.fillStyle = '#C92A2A';
      ctx.fillRect(32, 110, EPAPER_WIDTH - 64, 4);
      ctx.font = 'bold 13px monospace';
      ctx.fillText('200x200 SPI READY', EPAPER_WIDTH / 2, 140);
      return;
    }

    const imgData = ctx.createImageData(EPAPER_WIDTH, EPAPER_HEIGHT);
    const buf = state.epaperBuffer;
    for (let i = 0; i < EPAPER_WIDTH * EPAPER_HEIGHT; i++) {
      const px = buf[i];
      const idx = i * 4;
      if (px === 1) {
        imgData.data[idx] = 24;
        imgData.data[idx + 1] = 26;
        imgData.data[idx + 2] = 28;
      } else if (px === 2) {
        imgData.data[idx] = 201;
        imgData.data[idx + 1] = 42;
        imgData.data[idx + 2] = 42;
      } else {
        imgData.data[idx] = 243;
        imgData.data[idx + 1] = 239;
        imgData.data[idx + 2] = 228;
      }
      imgData.data[idx + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }, [state.epaperBuffer, state.epaperActive, state.epaperRevision, mountedWaveshare]);

  const pin2 = state.pins[2] ?? state.pins[board.ledPin];
  const onboardLedOn = pin2 ? pin2.value > 0 : false;
  const pin5 = state.pins[5] ?? state.pins[board.pwmPin];
  const pwmLevel = pin5?.mode === 'PWM' ? pin5.value : pin5?.value ? 1 : 0;
  const pwmPct = Math.round(pwmLevel * 100);
  const potVolts = ((inputs.potentiometer * 3.3) / 4095).toFixed(2);
  const activePins = Object.values(state.pins).sort((a, b) => a.pin - b.pin);

  const radioSummary =
    [board.wifi, board.bluetooth, board.ieee802154 ? '802.15.4' : null]
      .filter(Boolean)
      .join(' · ') || 'No RF Radio';

  const mountedSet = new Set(mountedWaveshare);
  const linkedPinSet = new Set<number>([
    ...highlightedPins,
    ...(selectedPin !== null ? [selectedPin] : []),
  ]);
  const isPinLinked = (pin: number) => linkedPinSet.has(pin);
  const pinRingClass = (pins: number[]) =>
    pins.some((p) => linkedPinSet.has(p))
      ? 'ring-2 ring-md-primary bg-md-primary-container/20'
      : '';

  return (
    <div className="bg-md-card rounded-[24px] border border-md-outline-variant/50 p-4 sm:p-5 space-y-5">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-md-outline-variant/40">
        <div className="flex items-center gap-2.5">
          <Cpu className="w-4 h-4 text-md-primary" />
          <h3 className="font-display text-base font-semibold text-md-on-surface">
            {board.name} Hardware Stage
          </h3>
        </div>
        <div className="flex items-center gap-2.5 text-xs text-md-on-surface-variant font-mono tabular-nums">
          <span>{board.maxFreqMhz} MHz</span>
          <span aria-hidden="true">·</span>
          <span>{board.sramKb} KB SRAM</span>
          <span aria-hidden="true">·</span>
          <span>{(state.memFree / 1024).toFixed(1)} KB free</span>
        </div>
      </div>

      {/* Top Hardware Schematic: Active ESP32 PCB + OLED Display */}
      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-12'}`}>
        <div
          className={`${compact ? '' : 'xl:col-span-6'} bg-md-surface-container-low rounded-2xl p-3.5 flex flex-col justify-between gap-3 transition-shadow ${pinRingClass([board.ledPin])}`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-md-on-surface">{board.name} DevKit</span>
            <button
              type="button"
              onClick={() => onSelectPin?.(board.ledPin)}
              title="Highlight this GPIO pin in code"
              className={`font-mono tabular-nums rounded-md px-1.5 py-0.5 transition-colors ${
                isPinLinked(board.ledPin)
                  ? 'bg-md-primary text-md-on-primary font-semibold'
                  : 'text-md-on-surface-variant hover:text-md-on-surface'
              }`}
            >
              LED IO{board.ledPin}: {onboardLedOn ? 'HIGH (3.3V)' : 'LOW (0V)'}
            </button>
          </div>

          <div className="flex items-center justify-center py-1">
            <svg
              viewBox="0 0 320 146"
              className="w-full max-w-[330px] h-auto"
              role="img"
              aria-label={`${board.name} board with onboard LED ${onboardLedOn ? 'on' : 'off'}`}
            >
              <rect
                x="8"
                y="8"
                width="304"
                height="130"
                rx="8"
                fill="#1E293B"
                stroke="#334155"
                strokeWidth="1.5"
              />

              {Array.from({ length: 19 }).map((_, idx) => {
                const px = 26 + idx * 14.5;
                return (
                  <g key={idx}>
                    <circle
                      cx={px}
                      cy="17"
                      r="3"
                      fill="#CBD5E1"
                      stroke="#475569"
                      strokeWidth="1"
                    />
                    <circle
                      cx={px}
                      cy="129"
                      r="3"
                      fill="#CBD5E1"
                      stroke="#475569"
                      strokeWidth="1"
                    />
                  </g>
                );
              })}

              <rect
                x="28"
                y="34"
                width="118"
                height="78"
                rx="4"
                fill="#94A3B8"
                stroke="#64748B"
                strokeWidth="1.2"
              />
              <rect
                x="34"
                y="40"
                width="106"
                height="66"
                rx="2"
                fill="#CBD5E1"
                opacity="0.25"
              />
              <text
                x="87"
                y="66"
                textAnchor="middle"
                fill="#0F172A"
                fontSize="10"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
              >
                {board.name}
              </text>
              <text
                x="87"
                y="80"
                textAnchor="middle"
                fill="#334155"
                fontSize="6.8"
                fontFamily="IBM Plex Mono, monospace"
              >
                {board.architecture.split(' ')[0]} · {board.maxFreqMhz}MHz
              </text>

              {board.wifi || board.bluetooth || board.ieee802154 ? (
                <path
                  d="M14 52 H24 V60 H16 V68 H24 V76 H16 V84 H24 V92 H14"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2"
                />
              ) : (
                <rect x="14" y="54" width="8" height="38" rx="2" fill="#475569" />
              )}

              <rect
                x="174"
                y="56"
                width="28"
                height="28"
                rx="2"
                fill="#0F172A"
                stroke="#475569"
                strokeWidth="1"
              />
              <text
                x="188"
                y="73"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="6"
                fontFamily="IBM Plex Mono, monospace"
              >
                {board.usb.includes('OTG') ? 'USB' : 'UART'}
              </text>

              <rect
                x="276"
                y="54"
                width="38"
                height="38"
                rx="3"
                fill="#CBD5E1"
                stroke="#64748B"
                strokeWidth="1.5"
              />
              <rect x="286" y="61" width="24" height="24" rx="2" fill="#475569" />

              <rect x="224" y="34" width="24" height="16" rx="2" fill="#475569" />
              <circle cx="236" cy="42" r="4" fill="#E2E8F0" />
              <text
                x="236"
                y="59"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="6.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                EN
              </text>

              <rect x="224" y="94" width="24" height="16" rx="2" fill="#475569" />
              <circle cx="236" cy="102" r="4" fill="#E2E8F0" />
              <text
                x="236"
                y="89"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="6.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                BOOT
              </text>

              <circle cx="264" cy="40" r="3.5" fill="#EF4444" />
              <text
                x="264"
                y="52"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="6"
                fontFamily="IBM Plex Mono, monospace"
              >
                PWR
              </text>

              {onboardLedOn && (
                <circle cx="264" cy="104" r="11" fill="#38BDF8" opacity="0.35" />
              )}
              <circle
                cx="264"
                cy="104"
                r="4.5"
                fill={onboardLedOn ? '#38BDF8' : '#334155'}
                stroke={onboardLedOn ? '#BAE6FD' : '#475569'}
                strokeWidth="1"
              />
              <text
                x="264"
                y="92"
                textAnchor="middle"
                fill={onboardLedOn ? '#7DD3FC' : '#94A3B8'}
                fontSize="6.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                IO{board.ledPin}
              </text>
            </svg>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-md-outline-variant/40 text-xs gap-2">
            <span className="inline-flex items-center gap-1.5 text-md-on-surface-variant shrink-0">
              <Wifi
                className={`w-3.5 h-3.5 ${state.wifi.connected ? 'text-md-primary' : 'text-md-outline'}`}
              />
              Radio
            </span>
            <span className="font-mono text-md-on-surface tabular-nums truncate text-right">
              {state.wifi.connected ? `CONNECTED · ${state.wifi.ip}` : radioSummary}
            </span>
          </div>
        </div>

        {/* SSD1306 128x64 I2C OLED */}
        <div
          className={`${compact ? '' : 'xl:col-span-6'} bg-md-surface-container-low rounded-2xl p-3.5 flex flex-col justify-between gap-3 transition-shadow ${pinRingClass([board.i2cScl, board.i2cSda, board.neoPixelPin])}`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-md-on-surface">SSD1306 OLED (128×64 I2C)</span>
            <button
              type="button"
              onClick={() => onSelectPin?.(board.i2cScl)}
              title="Highlight I2C GPIO pins in code"
              className="font-mono text-md-on-surface-variant hover:text-md-primary transition-colors"
            >
              {state.oledActive ? '0x3C · ACTIVE' : `SCL ${board.i2cScl} / SDA ${board.i2cSda}`}
            </button>
          </div>

          <div className="flex items-center justify-center bg-slate-900 rounded-xl p-3 border border-slate-800">
            <canvas
              ref={oledCanvasRef}
              width={OLED_WIDTH}
              height={OLED_HEIGHT}
              className="w-full max-w-[256px] aspect-[2/1] rounded border border-slate-700 bg-[#080D17]"
              style={{ imageRendering: 'pixelated' }}
              aria-label="SSD1306 128 by 64 monochrome OLED screen"
            />
          </div>

          <div className="pt-2 border-t border-md-outline-variant/40 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-md-on-surface">WS2812 NeoPixel Strip</span>
              <span className="font-mono text-md-on-surface-variant">
                GPIO {board.neoPixelPin} · 8 LEDs
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1.5 bg-slate-900 rounded-xl p-2 border border-slate-800">
              {state.neopixels.map(([r, g, b], idx) => {
                const isLit = r + g + b > 0;
                const rgb = `rgb(${r}, ${g}, ${b})`;
                return (
                  <div key={idx} className="flex flex-col items-center gap-1">
                    <div
                      className="w-5 h-5 rounded-sm border border-slate-700 transition-colors duration-150"
                      style={{
                        backgroundColor: isLit ? rgb : '#1E293B',
                        boxShadow: isLit ? `0 0 10px ${rgb}` : 'none',
                      }}
                      title={`Pixel ${idx}: rgb(${r}, ${g}, ${b})`}
                    />
                    <span className="text-[9px] font-mono text-slate-400 tabular-nums">{idx}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Breadboard Inputs & PWM Output */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className={`bg-md-surface-container-low rounded-2xl p-3.5 space-y-2.5 transition-shadow ${pinRingClass([board.buttonPin])}`}>
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onSelectPin?.(board.buttonPin)}
              className="font-medium text-md-on-surface hover:text-md-primary transition-colors text-left"
            >
              Pushbutton (GPIO {board.buttonPin})
            </button>
            <span className="font-mono text-md-on-surface-variant tabular-nums">
              {inputs.buttonPressed ? 'PRESSED · 0' : 'RELEASED · 1'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => onChangeInputs((prev) => ({ ...prev, buttonPressed: true }))}
              onPointerUp={() => onChangeInputs((prev) => ({ ...prev, buttonPressed: false }))}
              onPointerLeave={() => onChangeInputs((prev) => ({ ...prev, buttonPressed: false }))}
              className={`m3-pressable flex-1 min-h-[44px] py-2 px-3 rounded-full text-xs font-semibold transition-colors ${
                inputs.buttonPressed
                  ? 'bg-md-primary text-md-on-primary'
                  : 'bg-md-card text-md-on-surface hover:bg-md-surface-container-high'
              }`}
            >
              Hold to Press
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeInputs((prev) => ({ ...prev, buttonPressed: !prev.buttonPressed }))
              }
              className="m3-pressable min-h-[44px] py-2 px-4 rounded-full text-xs font-semibold bg-md-secondary-container text-md-on-secondary-container hover:brightness-95 transition-all whitespace-nowrap"
            >
              {inputs.buttonPressed ? 'Unlatch' : 'Latch'}
            </button>
          </div>
        </div>

        <div className={`bg-md-surface-container-low rounded-2xl p-3.5 space-y-2.5 transition-shadow ${pinRingClass([board.pwmPin])}`}>
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onSelectPin?.(board.pwmPin)}
              className="font-medium text-md-on-surface hover:text-md-primary transition-colors text-left"
            >
              External PWM LED (GPIO {board.pwmPin})
            </button>
            <span className="font-mono text-md-on-surface-variant tabular-nums">
              {pin5?.mode === 'PWM' ? `${pin5.pwmFreq} Hz · ${pwmPct}%` : `${pwmPct}%`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-full border border-md-outline-variant shrink-0 transition-all duration-100"
              style={{
                backgroundColor:
                  pwmLevel > 0 ? `rgba(245, 158, 11, ${0.25 + pwmLevel * 0.75})` : 'var(--md-track)',
                boxShadow:
                  pwmLevel > 0.1
                    ? `0 0 ${Math.round(pwmLevel * 16)}px rgba(245, 158, 11, 0.75)`
                    : 'none',
              }}
              aria-hidden="true"
            />
            <div className="flex-1 space-y-1">
              <div className="h-2 bg-md-track rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all duration-100"
                  style={{ width: `${pwmPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-md-on-surface-variant tabular-nums">
                <span>Duty: {pin5?.pwmDuty ?? 0} / 1023</span>
                <span>{pwmPct}%</span>
              </div>
            </div>
          </div>
        </div>

        <div className={`bg-md-surface-container-low rounded-2xl p-3.5 space-y-2 transition-shadow ${pinRingClass([board.adcPin])}`}>
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onSelectPin?.(board.adcPin)}
              className="inline-flex items-center gap-1.5 font-medium text-md-on-surface hover:text-md-primary transition-colors text-left"
            >
              <Sliders className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              Potentiometer (GPIO {board.adcPin})
            </button>
            <span className="font-mono text-md-on-surface tabular-nums">
              {inputs.potentiometer} · {potVolts} V
            </span>
          </div>
          <input
            id="pot-slider"
            type="range"
            min={0}
            max={4095}
            step={1}
            value={inputs.potentiometer}
            onChange={(e) =>
              onChangeInputs((prev) => ({ ...prev, potentiometer: Number(e.target.value) }))
            }
            className="w-full accent-md-primary cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-mono text-md-on-surface-variant tabular-nums">
            <span>0 (0V)</span>
            <span>2048 (1.65V)</span>
            <span>4095 (3.3V)</span>
          </div>
        </div>

        <div className={`bg-md-surface-container-low rounded-2xl p-3.5 space-y-2 transition-shadow ${pinRingClass([board.dhtPin])}`}>
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onSelectPin?.(board.dhtPin)}
              className="font-medium text-md-on-surface hover:text-md-primary transition-colors text-left"
            >
              DHT22 Sensor (GPIO {board.dhtPin})
            </button>
            <span className="font-mono text-md-on-surface-variant tabular-nums">
              {inputs.dhtTemp.toFixed(1)} °C · {inputs.dhtHumidity.toFixed(0)}% RH
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="dht-temp"
                className="flex items-center gap-1 text-[11px] text-md-on-surface-variant mb-1"
              >
                <Thermometer className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                Temp (°C)
              </label>
              <input
                id="dht-temp"
                type="range"
                min={-10}
                max={50}
                step={0.5}
                value={inputs.dhtTemp}
                onChange={(e) =>
                  onChangeInputs((prev) => ({ ...prev, dhtTemp: Number(e.target.value) }))
                }
                className="w-full accent-rose-600 cursor-pointer"
              />
            </div>
            <div>
              <label
                htmlFor="dht-hum"
                className="flex items-center gap-1 text-[11px] text-md-on-surface-variant mb-1"
              >
                <Droplets className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                Humidity (%)
              </label>
              <input
                id="dht-hum"
                type="range"
                min={0}
                max={100}
                step={1}
                value={inputs.dhtHumidity}
                onChange={(e) =>
                  onChangeInputs((prev) => ({ ...prev, dhtHumidity: Number(e.target.value) }))
                }
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sensors, Audio Buzzer, Rotary Encoder & 4x4 Matrix Keypad */}
      <div className="pt-2 border-t border-md-outline-variant/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-md-on-surface">
            Sensors, Piezo Audio, Encoder &amp; 4×4 Keypad
          </h4>
          <span className="text-[11px] font-mono text-md-on-surface-variant">
            Touch LCD: ({inputs.touch.x}, {inputs.touch.y}) {inputs.touch.pressed ? 'DOWN' : 'UP'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* MPU6050 3D IMU */}
          <div className="bg-md-surface-container-low rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-md-on-surface">
                <Move3d className="w-3.5 h-3.5 text-violet-500" />
                MPU6050 3D IMU (I2C 0x68)
              </span>
              <span className="font-mono text-[11px] text-md-on-surface-variant tabular-nums">
                P {inputs.imu.pitch}° · R {inputs.imu.roll}°
              </span>
            </div>
            <div className="flex items-center gap-3">
              <svg viewBox="0 0 56 56" className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 shrink-0" aria-hidden="true">
                <g transform={`translate(28, 28) rotate(${inputs.imu.roll}) translate(0, ${Math.max(-12, Math.min(12, inputs.imu.pitch * 0.15))})`}>
                  <line x1="-22" y1="0" x2="22" y2="0" stroke="#38BDF8" strokeWidth="2.2" />
                  <circle cx="0" cy="0" r="4" fill="#A855F7" />
                </g>
              </svg>
              <div className="flex-1 grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="imu-pitch" className="block text-[10px] font-mono text-md-on-surface-variant">
                    Pitch
                  </label>
                  <input
                    id="imu-pitch"
                    type="range"
                    min={-90}
                    max={90}
                    step={1}
                    value={inputs.imu.pitch}
                    onChange={(e) => {
                      const pitch = Number(e.target.value);
                      onChangeInputs((prev) => ({
                        ...prev,
                        imu: { ...prev.imu, pitch },
                      }));
                    }}
                    className="w-full accent-violet-500 cursor-pointer"
                  />
                </div>
                <div>
                  <label htmlFor="imu-roll" className="block text-[10px] font-mono text-md-on-surface-variant">
                    Roll
                  </label>
                  <input
                    id="imu-roll"
                    type="range"
                    min={-90}
                    max={90}
                    step={1}
                    value={inputs.imu.roll}
                    onChange={(e) => {
                      const roll = Number(e.target.value);
                      onChangeInputs((prev) => ({
                        ...prev,
                        imu: { ...prev.imu, roll },
                      }));
                    }}
                    className="w-full accent-sky-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Ultrasonic HC-SR04 / Laser VL53L0X Distance */}
          <div className="bg-md-surface-container-low rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="dist-slider" className="inline-flex items-center gap-1.5 font-medium text-md-on-surface">
                <Ruler className="w-3.5 h-3.5 text-cyan-500" />
                HC-SR04 / VL53L0X Distance
              </label>
              <span className="font-mono text-md-on-surface tabular-nums">
                {inputs.distanceCm.toFixed(1)} cm ({Math.round(inputs.distanceCm * 10)} mm)
              </span>
            </div>
            <input
              id="dist-slider"
              type="range"
              min={2}
              max={400}
              step={1}
              value={inputs.distanceCm}
              onChange={(e) =>
                onChangeInputs((prev) => ({ ...prev, distanceCm: Number(e.target.value) }))
              }
              className="w-full accent-cyan-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-md-on-surface-variant tabular-nums">
              <span>2 cm (Near)</span>
              <span>I2C 0x29 / TRIG 19</span>
              <span>400 cm</span>
            </div>
          </div>

          {/* Rotary Encoder & Piezo Buzzer */}
          <div className="bg-md-surface-container-low rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-md-on-surface">
                <RotateCw className="w-3.5 h-3.5 text-amber-500" />
                KY-040 Rotary Encoder (CLK 32 / DT 33)
              </span>
              <span className="font-mono text-md-on-surface font-semibold tabular-nums">
                Pos: {inputs.encoder.position}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onChangeInputs((prev) => ({
                    ...prev,
                    encoder: { ...prev.encoder, position: prev.encoder.position - 1 },
                  }))
                }
                className="m3-pressable min-h-[38px] px-3 rounded-xl bg-md-card text-xs font-mono font-semibold text-md-on-surface hover:bg-md-surface-container-high transition-colors"
              >
                -1 CCW
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeInputs((prev) => ({
                    ...prev,
                    encoder: { ...prev.encoder, position: prev.encoder.position + 1 },
                  }))
                }
                className="m3-pressable min-h-[38px] px-3 rounded-xl bg-md-card text-xs font-mono font-semibold text-md-on-surface hover:bg-md-surface-container-high transition-colors"
              >
                +1 CW
              </button>
              <button
                type="button"
                onPointerDown={() =>
                  onChangeInputs((prev) => ({
                    ...prev,
                    encoder: { ...prev.encoder, buttonPressed: true },
                  }))
                }
                onPointerUp={() =>
                  onChangeInputs((prev) => ({
                    ...prev,
                    encoder: { ...prev.encoder, buttonPressed: false },
                  }))
                }
                onClick={() =>
                  onChangeInputs((prev) => ({
                    ...prev,
                    encoder: { ...prev.encoder, buttonPressed: !prev.encoder.buttonPressed },
                  }))
                }
                className={`m3-pressable min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                  inputs.encoder.buttonPressed
                    ? 'bg-md-primary text-md-on-primary'
                    : 'bg-md-card text-md-on-surface hover:bg-md-surface-container-high'
                }`}
              >
                Push SW {inputs.encoder.buttonPressed ? '(LOW)' : ''}
              </button>
            </div>

            <div className="pt-2 border-t border-md-outline-variant/40 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-md-on-surface">
                {buzzerMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-md-on-surface-variant" />
                ) : (
                  <Volume2 className={`w-3.5 h-3.5 ${state.buzzer.active ? 'text-teal-500' : 'text-md-on-surface-variant'}`} />
                )}
                <span>
                  Piezo IO{state.buzzer.pin}: {state.buzzer.active ? `${state.buzzer.freq} Hz (${Math.round((state.buzzer.duty / 1023) * 100)}%)` : 'Silent'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    pwmBuzzerSynth.unlock();
                    pwmBuzzerSynth.playTestBeep(880, 140);
                  }}
                  className="m3-pressable min-h-[34px] px-3 rounded-full bg-md-secondary-container text-md-on-secondary-container text-[11px] font-semibold"
                >
                  Test Beep
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !buzzerMuted;
                    pwmBuzzerSynth.setMuted(next);
                    setBuzzerMuted(next);
                  }}
                  className="m3-pressable min-h-[34px] px-3 rounded-full bg-md-card text-[11px] font-semibold text-md-on-surface hover:bg-md-surface-container-high"
                >
                  {buzzerMuted ? 'Unmute' : 'Mute'}
                </button>
              </div>
            </div>
          </div>

          {/* 4x4 Matrix Keypad */}
          <div className="bg-md-surface-container-low rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-md-on-surface">
                <Grid3x3 className="w-3.5 h-3.5 text-emerald-500" />
                4×4 Matrix Keypad
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-md-primary">
                  Key: {inputs.keypadKey ?? 'None'}
                </span>
                {inputs.keypadKey && (
                  <button
                    type="button"
                    onClick={() => onChangeInputs((prev) => ({ ...prev, keypadKey: null }))}
                    className="min-h-[28px] px-2 rounded-lg bg-md-card text-[11px] font-mono text-md-on-surface-variant hover:text-md-on-surface"
                  >
                    Clr
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D'].map(
                (k) => {
                  const pressed = inputs.keypadKey === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() =>
                        onChangeInputs((prev) => ({
                          ...prev,
                          keypadKey: prev.keypadKey === k ? null : k,
                        }))
                      }
                      aria-pressed={pressed}
                      className={`m3-pressable min-h-[36px] rounded-xl font-mono text-xs font-bold transition-colors ${
                        pressed
                          ? 'bg-md-primary text-md-on-primary'
                          : 'bg-md-card text-md-on-surface hover:bg-md-surface-container-high'
                      }`}
                    >
                      {k}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Waveshare Brand ESP32 Expansion Bay */}
      <div className="pt-2 border-t border-md-outline-variant/40 space-y-3.5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[11px] font-bold tracking-wider uppercase text-[#0B4EA2] dark:text-sky-400">
                Waveshare Expansion
              </div>
              <h4 className="text-xs font-semibold text-md-on-surface truncate">
                ESP32 Modules · Synced with 3D Board
              </h4>
            </div>

            {mountedWaveshare.length > 0 && (
              <div className="inline-flex items-center gap-0.5 p-1 rounded-full bg-md-surface-container-high shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setWsZoomMode('compact');
                    setZoomedDisplayId(null);
                  }}
                  className={`px-2.5 min-h-[30px] rounded-full text-[11px] font-semibold transition-colors ${
                    wsZoomMode === 'compact' && !zoomedDisplayId
                      ? 'bg-md-card text-md-on-surface m3-elev-1'
                      : 'text-md-on-surface-variant hover:text-md-on-surface'
                  }`}
                >
                  Compact
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWsZoomMode('zoomed');
                    setZoomedDisplayId(null);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-full text-[11px] font-semibold transition-colors ${
                    wsZoomMode === 'zoomed' || zoomedDisplayId
                      ? 'bg-md-card text-md-on-surface m3-elev-1'
                      : 'text-md-on-surface-variant hover:text-md-on-surface'
                  }`}
                >
                  <ZoomIn className="w-3 h-3 text-[#0B4EA2] dark:text-sky-400" />
                  <span>Zoom</span>
                </button>
              </div>
            )}
          </div>

          {onToggleWaveshare && (
            <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5">
              {WAVESHARE_COMPONENTS.map((ws) => {
                const active = mountedSet.has(ws.id);
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => onToggleWaveshare(ws.id)}
                    aria-pressed={active}
                    className={`m3-pressable min-h-[36px] px-3 py-1 rounded-xl text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0B4EA2] text-white'
                        : 'bg-md-surface-container-low text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
                    }`}
                  >
                    {ws.shortName}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {mountedWaveshare.length === 0 ? (
          <div className="rounded-2xl bg-md-surface-container-low p-4 text-center text-xs text-md-on-surface-variant">
            No Waveshare expansion modules mounted. Toggle modules above to add them to the Lab &amp; 3D Board.
          </div>
        ) : (
          <div
            className={`grid gap-3.5 ${
              wsZoomMode === 'zoomed' || zoomedDisplayId ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {mountedSet.has('ws-epaper') && (() => {
              const isZoomed = wsZoomMode === 'zoomed' || zoomedDisplayId === 'ws-epaper';
              return (
                <div className={`bg-md-surface-container-low rounded-2xl p-3.5 space-y-2.5 transition-shadow ${pinRingClass([15, 27, 26])}`}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#0B4EA2] dark:text-sky-400 shrink-0" />
                      <span className="font-semibold text-md-on-surface truncate">
                        Waveshare 1.54&quot; e-Paper V2
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedDisplayId((prev) => (prev === 'ws-epaper' ? null : 'ws-epaper'))
                        }
                        title={isZoomed ? 'Compact preview' : 'Zoom display preview'}
                        aria-label={isZoomed ? 'Compact e-Paper preview' : 'Zoom e-Paper preview'}
                        className="m3-pressable w-8 h-8 rounded-full bg-md-card text-md-on-surface-variant hover:text-md-on-surface inline-flex items-center justify-center"
                      >
                        {isZoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                      </button>
                      {onRunWaveshareSample && (
                        <button
                          type="button"
                          onClick={() => {
                            const spec = WAVESHARE_COMPONENTS.find((w) => w.id === 'ws-epaper')!;
                            onRunWaveshareSample(spec.sampleCode(board), spec.name);
                          }}
                          className="m3-pressable inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-full bg-[#0B4EA2] text-white text-[11px] font-semibold hover:brightness-110 shrink-0"
                        >
                          <Play className="w-3 h-3" />
                          Demo
                        </button>
                      )}
                    </div>
                  </div>
                  <div className={`flex ${isZoomed ? 'flex-col items-start' : 'items-center'} gap-3`}>
                    <canvas
                      ref={epaperCanvasRef}
                      width={EPAPER_WIDTH}
                      height={EPAPER_HEIGHT}
                      className={`rounded-xl border-2 border-[#0B4EA2]/70 bg-[#F3EFE4] shrink-0 transition-all ${
                        isZoomed ? 'w-full max-w-[260px] aspect-square' : 'w-24 h-24'
                      }`}
                      style={{ imageRendering: 'pixelated' }}
                      aria-label="Waveshare 1.54 inch e-Paper display preview"
                    />
                    <div className="min-w-0 space-y-1 text-[11px] text-md-on-surface-variant">
                      <div className="font-mono font-semibold text-md-on-surface">
                        {state.epaperActive ? 'IMAGE LATCHED' : 'SPI STANDBY'}
                      </div>
                      <div className="font-mono text-[10px]">200×200 B/W/Red Ink</div>
                      <div className="font-mono text-[10px]">CS 15 · DC 27 · RST 26</div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {mountedSet.has('ws-bme280') && (
              <div className="bg-md-surface-container-low rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-[#0B4EA2] dark:text-sky-400 shrink-0" />
                    <span className="font-semibold text-md-on-surface truncate">
                      Waveshare BME280 Sensor
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-md-on-surface-variant shrink-0">
                    I2C 0x76
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[11px]">
                  <div className="bg-md-card rounded-xl py-1.5 px-1">
                    <div className="text-[9px] text-md-on-surface-variant">TEMP</div>
                    <div className="font-semibold text-md-on-surface tabular-nums">
                      {inputs.dhtTemp.toFixed(1)}°C
                    </div>
                  </div>
                  <div className="bg-md-card rounded-xl py-1.5 px-1">
                    <div className="text-[9px] text-md-on-surface-variant">HUM</div>
                    <div className="font-semibold text-md-on-surface tabular-nums">
                      {Math.round(inputs.dhtHumidity)}%
                    </div>
                  </div>
                  <div className="bg-md-card rounded-xl py-1.5 px-1">
                    <div className="text-[9px] text-md-on-surface-variant">PRESS</div>
                    <div className="font-semibold text-md-on-surface tabular-nums">
                      {inputs.pressureHpa.toFixed(0)}hPa
                    </div>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="bme-press"
                    className="flex justify-between text-[10px] font-mono text-md-on-surface-variant mb-1"
                  >
                    <span>Barometric Pressure</span>
                    <span>{inputs.pressureHpa.toFixed(1)} hPa</span>
                  </label>
                  <input
                    id="bme-press"
                    type="range"
                    min={950}
                    max={1050}
                    step={0.5}
                    value={inputs.pressureHpa}
                    onChange={(e) =>
                      onChangeInputs((prev) => ({
                        ...prev,
                        pressureHpa: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#0B4EA2] cursor-pointer"
                  />
                </div>
              </div>
            )}

            {mountedSet.has('ws-relay') && (
              <div className={`bg-md-surface-container-low rounded-2xl p-3.5 space-y-2.5 transition-shadow ${pinRingClass([16])}`}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-[#0B4EA2] dark:text-sky-400 shrink-0" />
                    <span className="font-semibold text-md-on-surface truncate">
                      Waveshare 1-Ch Relay
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPin?.(16)}
                    className="font-mono text-[11px] text-md-on-surface-variant hover:text-md-primary shrink-0"
                  >
                    IN1 GPIO 16
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all"
                      style={{
                        backgroundColor: state.relayOn ? '#16A34A' : 'var(--md-surface-container-high)',
                        boxShadow: state.relayOn ? '0 0 14px rgba(34,197,94,0.55)' : 'none',
                      }}
                    >
                      <Zap
                        className={`w-4 h-4 ${
                          state.relayOn ? 'text-white' : 'text-md-on-surface-variant'
                        }`}
                      />
                    </div>
                    <div className="min-w-0 text-xs">
                      <div className="font-mono font-semibold text-md-on-surface truncate">
                        {state.relayOn ? 'ENERGIZED (NO)' : 'IDLE (NC)'}
                      </div>
                      <div className="text-[10px] font-mono text-md-on-surface-variant">
                        10A 250VAC Optocoupler
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeState?.((prev) => ({
                        ...prev,
                        relayOn: !prev.relayOn,
                        pins: {
                          ...prev.pins,
                          16: {
                            pin: 16,
                            mode: 'OUT',
                            pull: 'NONE',
                            value: prev.relayOn ? 0 : 1,
                            pwmFreq: 0,
                            pwmDuty: 0,
                          },
                        },
                      }))
                    }
                    className={`m3-pressable min-h-[38px] px-3.5 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                      state.relayOn
                        ? 'bg-emerald-600 text-white'
                        : 'bg-md-card text-md-on-surface hover:bg-md-surface-container-high'
                    }`}
                  >
                    {state.relayOn ? 'Switch OFF' : 'Switch ON'}
                  </button>
                </div>
              </div>
            )}

            {mountedSet.has('ws-servo') && (
              <div className={`bg-md-surface-container-low rounded-2xl p-3.5 space-y-2.5 transition-shadow ${pinRingClass([17])}`}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-[#0B4EA2] dark:text-sky-400 shrink-0" />
                    <span className="font-semibold text-md-on-surface truncate">
                      Waveshare Servo Driver
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPin?.(17)}
                    className="font-mono text-[11px] text-md-on-surface-variant hover:text-md-primary tabular-nums shrink-0"
                  >
                    IO17 · {state.servoAngle}°
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <svg viewBox="0 0 64 40" className="w-16 h-10 shrink-0" aria-hidden="true">
                    <path
                      d="M 8 34 A 24 24 0 0 1 56 34"
                      fill="none"
                      stroke="#64748B"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <g transform={`translate(32, 34) rotate(${state.servoAngle - 90})`}>
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="-21"
                        stroke="#0B4EA2"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                      <circle cx="0" cy="-21" r="2.5" fill="#F43F5E" />
                    </g>
                    <circle cx="32" cy="34" r="4" fill="#1E293B" />
                  </svg>
                  <div className="flex-1 space-y-1">
                    <input
                      type="range"
                      min={0}
                      max={180}
                      step={1}
                      value={state.servoAngle}
                      aria-label="Waveshare Servo angle"
                      onChange={(e) => {
                        const deg = Number(e.target.value);
                        const duty = Math.round(26 + (deg / 180) * (128 - 26));
                        onChangeState?.((prev) => ({
                          ...prev,
                          servoAngle: deg,
                          pins: {
                            ...prev.pins,
                            17: {
                              pin: 17,
                              mode: 'PWM',
                              pull: 'NONE',
                              value: duty / 1023,
                              pwmFreq: 50,
                              pwmDuty: duty,
                            },
                          },
                        }));
                      }}
                      className="w-full accent-[#0B4EA2] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] font-mono text-md-on-surface-variant tabular-nums">
                      <span>0°</span>
                      <span>90°</span>
                      <span>180°</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mountedSet.has('ws-rlcd') && (() => {
              const isZoomed = wsZoomMode === 'zoomed' || zoomedDisplayId === 'ws-rlcd';
              return (
                <div className="bg-md-surface-container-low rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 text-[#0B4EA2] dark:text-sky-400 shrink-0" />
                      <span className="font-semibold text-md-on-surface truncate">
                        Waveshare 4.2&quot; RLCD
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedDisplayId((prev) => (prev === 'ws-rlcd' ? null : 'ws-rlcd'))
                        }
                        title={isZoomed ? 'Compact preview' : 'Zoom interactive touch preview'}
                        aria-label={isZoomed ? 'Compact RLCD preview' : 'Zoom RLCD preview'}
                        className="m3-pressable w-8 h-8 rounded-full bg-md-card text-md-on-surface-variant hover:text-md-on-surface inline-flex items-center justify-center"
                      >
                        {isZoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                      </button>
                      {onRunWaveshareSample && (
                        <button
                          type="button"
                          onClick={() => {
                            const spec = WAVESHARE_COMPONENTS.find((w) => w.id === 'ws-rlcd')!;
                            onRunWaveshareSample(spec.sampleCode(board), spec.name);
                          }}
                          className="m3-pressable inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-full bg-[#0B4EA2] text-white text-[11px] font-semibold hover:brightness-110 shrink-0"
                        >
                          <Play className="w-3 h-3" />
                          Demo
                        </button>
                      )}
                    </div>
                  </div>
                  <div className={`flex ${isZoomed ? 'flex-col items-start' : 'items-center'} gap-3`}>
                    <LcdCanvasPreview
                      lcd={state.rlcd}
                      title='4.2" RLCD'
                      subtitle={state.rlcd.protocol}
                      isReflective
                      accentHex="#0B4EA2"
                      touchState={inputs.touch}
                      zoomed={isZoomed}
                      onTouchChange={(touch) =>
                        onChangeInputs((prev) => ({ ...prev, touch }))
                      }
                    />
                    <div className="min-w-0 flex-1 space-y-1.5 text-[11px] text-md-on-surface-variant">
                      <div className="font-mono font-semibold text-md-on-surface truncate">
                        {state.rlcd.active ? `${state.rlcd.protocol} ACTIVE` : `${state.rlcd.protocol} STANDBY`}
                      </div>
                      <div className="font-mono text-[10px] truncate">Sunlight Reflective LCD</div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onChangeState?.((prev) => ({
                              ...prev,
                              rlcd: {
                                ...prev.rlcd,
                                protocol: prev.rlcd.protocol === 'SPI' ? 'QSPI' : 'SPI',
                                revision: prev.rlcd.revision + 1,
                              },
                            }))
                          }
                          className="m3-pressable min-h-[30px] px-2.5 rounded-lg bg-md-card text-[10px] font-mono font-semibold text-md-on-surface hover:bg-md-surface-container-high"
                        >
                          Bus: {state.rlcd.protocol}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeState?.((prev) => ({
                              ...prev,
                              rlcd: {
                                ...prev.rlcd,
                                backlight: !prev.rlcd.backlight,
                                revision: prev.rlcd.revision + 1,
                              },
                            }))
                          }
                          className={`m3-pressable min-h-[30px] px-2.5 rounded-lg text-[10px] font-mono font-semibold transition-colors ${
                            state.rlcd.backlight
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-md-card text-md-on-surface-variant'
                          }`}
                        >
                          Light: {state.rlcd.backlight ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {([
              {
                id: 'ws-lcd-spi' as const,
                key: 'spi' as const,
                title: 'Waveshare 2.4" SPI LCD',
                shortTitle: '2.4" ST7789',
                busLabel: '4-Wire SPI · CS 5',
                accent: '#0B4EA2',
                lcd: state.lcds.spi,
              },
              {
                id: 'ws-lcd-qspi' as const,
                key: 'qspi' as const,
                title: 'Waveshare 1.85" QSPI LCD',
                shortTitle: '1.85" QSPI',
                busLabel: 'Quad-SPI D0–D3',
                accent: '#0891B2',
                lcd: state.lcds.qspi,
              },
              {
                id: 'ws-lcd-rgb' as const,
                key: 'rgb' as const,
                title: 'Waveshare 4.3" RGB LCD',
                shortTitle: '4.3" RGB565',
                busLabel: '16-Bit PCLK/DE',
                accent: '#2563EB',
                lcd: state.lcds.rgb,
              },
              {
                id: 'ws-lcd-mipi' as const,
                key: 'mipi' as const,
                title: 'Waveshare 5" MIPI-DSI LCD',
                shortTitle: '5" MIPI-DSI',
                busLabel: '2-Lane Diff DSI',
                accent: '#7C3AED',
                lcd: state.lcds.mipi,
              },
            ]).map((item) => {
              if (!mountedSet.has(item.id)) return null;
              const isZoomed = wsZoomMode === 'zoomed' || zoomedDisplayId === item.id;
              return (
                <div
                  key={item.id}
                  className="bg-md-surface-container-low rounded-2xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <Monitor className="w-3.5 h-3.5 text-[#0B4EA2] dark:text-sky-400 shrink-0" />
                      <span className="font-semibold text-md-on-surface truncate">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedDisplayId((prev) => (prev === item.id ? null : item.id))
                        }
                        title={isZoomed ? 'Compact preview' : 'Zoom interactive touch preview'}
                        aria-label={isZoomed ? `Compact ${item.shortTitle} preview` : `Zoom ${item.shortTitle} preview`}
                        className="m3-pressable w-8 h-8 rounded-full bg-md-card text-md-on-surface-variant hover:text-md-on-surface inline-flex items-center justify-center"
                      >
                        {isZoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                      </button>
                      {onRunWaveshareSample && (
                        <button
                          type="button"
                          onClick={() => {
                            const spec = WAVESHARE_COMPONENTS.find((w) => w.id === item.id)!;
                            onRunWaveshareSample(spec.sampleCode(board), spec.name);
                          }}
                          className="m3-pressable inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-full bg-[#0B4EA2] text-white text-[11px] font-semibold hover:brightness-110 shrink-0"
                        >
                          <Play className="w-3 h-3" />
                          Demo
                        </button>
                      )}
                    </div>
                  </div>
                  <div className={`flex ${isZoomed ? 'flex-col items-start' : 'items-center'} gap-3`}>
                    <LcdCanvasPreview
                      lcd={item.lcd}
                      title={item.shortTitle}
                      subtitle={item.busLabel}
                      accentHex={item.accent}
                      touchState={inputs.touch}
                      zoomed={isZoomed}
                      onTouchChange={(touch) =>
                        onChangeInputs((prev) => ({ ...prev, touch }))
                      }
                    />
                    <div className="min-w-0 flex-1 space-y-1.5 text-[11px] text-md-on-surface-variant">
                      <div className="font-mono font-semibold text-md-on-surface truncate">
                        {item.lcd.active ? `${item.lcd.protocol} ACTIVE` : `${item.lcd.protocol} READY`}
                      </div>
                      <div className="font-mono text-[10px] truncate">{item.busLabel}</div>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeState?.((prev) => ({
                            ...prev,
                            lcds: {
                              ...prev.lcds,
                              [item.key]: {
                                ...prev.lcds[item.key],
                                backlight: !prev.lcds[item.key].backlight,
                                revision: prev.lcds[item.key].revision + 1,
                              },
                            },
                          }))
                        }
                        className={`m3-pressable min-h-[30px] px-2.5 rounded-lg text-[10px] font-mono font-semibold transition-colors ${
                          item.lcd.backlight
                            ? 'bg-sky-600 text-white'
                            : 'bg-md-card text-md-on-surface-variant'
                        }`}
                      >
                        BL: {item.lcd.backlight ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Active GPIO Pin Register Table */}
      <div className="pt-1">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-semibold text-md-on-surface">Active GPIO Registers</h4>
          <span className="text-xs font-mono text-md-on-surface-variant tabular-nums">
            {activePins.length} configured
          </span>
        </div>
        {activePins.length === 0 ? (
          <p className="text-xs text-md-on-surface-variant py-2.5 px-3.5 bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40">
            No GPIO pins initialized yet. Run a script using machine.Pin, PWM, ADC, or I2C.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-md-outline-variant/50">
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead className="bg-md-surface-container-low text-md-on-surface-variant border-b border-md-outline-variant/40">
                <tr>
                  <th className="py-2 px-3 font-medium">Pin</th>
                  <th className="py-2 px-3 font-medium">Mode</th>
                  <th className="py-2 px-3 font-medium">Pull</th>
                  <th className="py-2 px-3 font-medium">Level / Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-md-outline-variant/30 bg-md-card">
                {activePins.map((p) => {
                  const linked = isPinLinked(p.pin);
                  return (
                    <tr
                      key={p.pin}
                      onClick={() => onSelectPin?.(p.pin)}
                      title="Click to highlight references in MicroPython code"
                      className={`cursor-pointer transition-colors ${
                        linked
                          ? 'bg-md-primary-container/50 text-md-on-primary-container'
                          : 'hover:bg-md-surface-container-low'
                      }`}
                    >
                      <td className="py-2 px-3 font-semibold text-md-on-surface">GPIO {p.pin}</td>
                      <td className="py-2 px-3 text-md-on-surface-variant">{p.mode}</td>
                      <td className="py-2 px-3 text-md-on-surface-variant">{p.pull}</td>
                      <td className="py-2 px-3 text-md-on-surface">
                        {p.mode === 'PWM'
                          ? `${p.pwmFreq} Hz · duty ${p.pwmDuty}`
                          : p.mode === 'ADC'
                            ? `${Math.round(p.value * 4095)} / 4095`
                            : p.mode === 'I2C'
                              ? 'SCL/SDA Bus'
                              : p.value > 0
                                ? 'HIGH (1)'
                                : 'LOW (0)'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
