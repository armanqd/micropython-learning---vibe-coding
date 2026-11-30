import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Cpu, CheckCircle2, Check } from 'lucide-react';
import { getBoardById } from '../data/esp32Boards';
import type {
  Esp32BoardId,
  Esp32PinInfo,
  PinCapabilityFilter,
} from '../types/micropython';
import { BoardSelector } from './BoardSelector';
import { WiringGuidePanel } from './WiringGuidePanel';

interface PinoutViewProps {
  selectedBoardId: Esp32BoardId;
  onSelectBoard: (id: Esp32BoardId) => void;
  onOpenInLab?: (code: string) => void;
}

const FILTERS: Array<{ id: PinCapabilityFilter; label: string }> = [
  { id: 'all', label: 'All Pins' },
  { id: 'adc', label: 'ADC Analog' },
  { id: 'pwm', label: 'PWM Capable' },
  { id: 'touch', label: 'Capacitive Touch' },
  { id: 'i2c_spi', label: 'I2C / SPI / UART' },
  { id: 'input_only', label: 'Input-Only' },
  { id: 'caution', label: 'Boot & Flash Warnings' },
];

function matchesFilter(pin: Esp32PinInfo, filter: PinCapabilityFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'adc') return Boolean(pin.adc);
  if (filter === 'pwm') return pin.pwm;
  if (filter === 'touch') return Boolean(pin.touch);
  if (filter === 'i2c_spi') {
    return /I2C|SPI|UART/.test(pin.role);
  }
  if (filter === 'input_only') return Boolean(pin.inputOnly);
  if (filter === 'caution') return Boolean(pin.flashPin || pin.strapping || pin.inputOnly);
  return true;
}

export function PinoutView({ selectedBoardId, onSelectBoard, onOpenInLab }: PinoutViewProps) {
  const board = useMemo(() => getBoardById(selectedBoardId), [selectedBoardId]);
  const [filter, setFilter] = useState<PinCapabilityFilter>('all');
  const [selectedPin, setSelectedPin] = useState<Esp32PinInfo>(
    () => board.pins.find((p) => p.gpio === board.ledPin) ?? board.pins[0]
  );

  useEffect(() => {
    setSelectedPin(board.pins.find((p) => p.gpio === board.ledPin) ?? board.pins[0]);
  }, [board]);

  const leftPins = useMemo(
    () => board.pins.filter((p) => p.side === 'left').sort((a, b) => a.index - b.index),
    [board]
  );
  const rightPins = useMemo(
    () => board.pins.filter((p) => p.side === 'right').sort((a, b) => a.index - b.index),
    [board]
  );

  const getPinStyle = (pin: Esp32PinInfo, isSelected: boolean, isHighlighted: boolean) => {
    if (isSelected) {
      return 'bg-md-primary text-md-on-primary border-md-primary m3-elev-1';
    }
    if (!isHighlighted) {
      return 'bg-md-surface-container-low text-md-outline border-md-outline-variant/40 opacity-50';
    }
    if (pin.flashPin) {
      return 'bg-md-error-container text-md-on-error-container border-md-error/30 hover:border-md-error';
    }
    if (pin.strapping || pin.inputOnly) {
      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 border-amber-200 dark:border-amber-800 hover:border-amber-400';
    }
    if (pin.gpio === null) {
      return 'bg-md-surface-container text-md-on-surface-variant border-md-outline-variant hover:border-md-outline';
    }
    return 'bg-md-card text-md-on-surface border-md-outline-variant/70 hover:border-md-primary';
  };

  const wirelessTags = [
    board.wifi,
    board.bluetooth,
    board.ieee802154 ? 'IEEE 802.15.4 (Zigbee/Thread)' : null,
  ].filter(Boolean);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Header */}
      <div className="space-y-4 pb-5 border-b border-md-outline-variant/50">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-md-on-surface-variant">
            <span>Hardware Reference</span>
            <span aria-hidden="true">·</span>
            <span>Espressif SoC Family (14 Boards)</span>
            <span aria-hidden="true">·</span>
            <span>3.3V Logic Level</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-md-on-surface text-balance">
            {board.name} GPIO Pinout &amp; Architecture
          </h1>
        </div>

        {/* All 14 ESP32 Family Boards */}
        <BoardSelector selectedBoardId={selectedBoardId} onSelectBoard={onSelectBoard} />
      </div>

      {/* Selected Board Architecture Summary Strip */}
      <section className="bg-md-surface-container-low rounded-3xl border border-md-outline-variant/50 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-md-on-surface">
            {board.name} Silicon &amp; Bus Profile
          </h2>
          <span className="font-mono text-xs text-md-on-surface-variant tabular-nums">
            {board.gpioCount} GPIOs · {board.sramKb} KB SRAM · {board.maxFreqMhz} MHz
          </span>
        </div>
        <p className="text-sm text-md-on-surface-variant leading-relaxed">{board.highlights}</p>
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
          <div className="bg-md-card rounded-2xl border border-md-outline-variant/40 p-3">
            <dt className="text-md-on-surface-variant mb-0.5">CPU Architecture</dt>
            <dd className="font-mono font-semibold text-md-on-surface">
              {board.architecture} ({board.cores})
            </dd>
          </div>
          <div className="bg-md-card rounded-2xl border border-md-outline-variant/40 p-3">
            <dt className="text-md-on-surface-variant mb-0.5">Wireless Radios</dt>
            <dd className="font-mono font-semibold text-md-on-surface">
              {wirelessTags.length > 0 ? wirelessTags.join(' · ') : 'None (Wired MCU)'}
            </dd>
          </div>
          <div className="bg-md-card rounded-2xl border border-md-outline-variant/40 p-3">
            <dt className="text-md-on-surface-variant mb-0.5">USB / Host Interface</dt>
            <dd className="font-mono font-semibold text-md-on-surface">{board.usb}</dd>
          </div>
          <div className="bg-md-card rounded-2xl border border-md-outline-variant/40 p-3">
            <dt className="text-md-on-surface-variant mb-0.5">Default Lab Mapping</dt>
            <dd className="font-mono font-semibold text-md-on-surface tabular-nums">
              LED IO{board.ledPin} · I2C {board.i2cScl}/{board.i2cSda} · ADC IO{board.adcPin}
            </dd>
          </div>
        </dl>
      </section>

      {/* Material 3 Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`m3-pressable inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-md-secondary-container text-md-on-secondary-container border-md-secondary-container'
                  : 'bg-md-card text-md-on-surface-variant border-md-outline-variant hover:bg-md-surface-container'
              }`}
            >
              {active && <Check className="w-3.5 h-3.5" />}
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Two-Column Interactive Board + Pin Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 min-w-0 bg-md-card rounded-3xl border border-md-outline-variant/60 p-3.5 sm:p-6">
          <div className="flex items-center justify-between mb-4 text-xs text-md-on-surface-variant">
            <span>Tap any header pin to inspect electrical rules</span>
            <span className="font-mono tabular-nums">{board.pins.length} header pins</span>
          </div>

          <div className="grid grid-cols-11 gap-1.5 sm:gap-2 items-stretch">
            {/* Left Header Column */}
            <div className="col-span-4 min-w-0 space-y-1.5">
              {leftPins.map((pin) => {
                const isSelected =
                  selectedPin.side === pin.side && selectedPin.index === pin.index;
                const isHighlighted = matchesFilter(pin, filter);
                return (
                  <button
                    key={`L-${pin.index}`}
                    type="button"
                    onClick={() => setSelectedPin(pin)}
                    className={`m3-pressable w-full flex items-center justify-between px-2.5 py-2 rounded-xl border text-xs font-mono transition-colors ${getPinStyle(
                      pin,
                      isSelected,
                      isHighlighted
                    )}`}
                  >
                    <span className="truncate">{pin.label}</span>
                    <span className="text-[10px] opacity-65 ml-1.5 tabular-nums">{pin.index}</span>
                  </button>
                );
              })}
            </div>

            {/* Center PCB Core Illustration */}
            <div className="col-span-3 min-w-0 bg-slate-900 rounded-2xl border border-slate-800 p-2 sm:p-3 flex flex-col items-center justify-between text-center">
              <div className="w-full py-6 px-1.5 sm:px-2 bg-slate-300 rounded-xl border border-slate-400 text-slate-900 overflow-hidden">
                <div className="font-mono text-[10px] sm:text-[11px] font-bold break-words">{board.name}</div>
                <div className="font-mono text-[9px] text-slate-700 mt-1">
                  {board.architecture.split(' ')[0]}
                </div>
                <div className="font-mono text-[9px] text-slate-700 tabular-nums">
                  {board.maxFreqMhz} MHz
                </div>
              </div>

              <div className="my-4 space-y-2 text-[9px] sm:text-[10px] font-mono text-slate-400 w-full">
                <div className="px-1.5 py-1 rounded-lg bg-slate-800 text-slate-200 break-words">
                  Selected: {selectedPin.label}
                </div>
                <div>3.3V CMOS Logic</div>
                <div>Do not apply 5V to GPIOs</div>
              </div>

              <div className="w-full max-w-16 h-9 bg-slate-300 rounded-lg border border-slate-400 flex items-center justify-center font-mono text-[8px] sm:text-[9px] font-semibold text-slate-800">
                {board.usb.includes('OTG') ? 'USB-OTG' : 'USB-UART'}
              </div>
            </div>

            {/* Right Header Column */}
            <div className="col-span-4 min-w-0 space-y-1.5">
              {rightPins.map((pin) => {
                const isSelected =
                  selectedPin.side === pin.side && selectedPin.index === pin.index;
                const isHighlighted = matchesFilter(pin, filter);
                return (
                  <button
                    key={`R-${pin.index}`}
                    type="button"
                    onClick={() => setSelectedPin(pin)}
                    className={`m3-pressable w-full flex items-center justify-between px-2 sm:px-2.5 py-2 rounded-xl border text-[11px] sm:text-xs font-mono transition-colors ${getPinStyle(
                      pin,
                      isSelected,
                      isHighlighted
                    )}`}
                  >
                    <span className="text-[10px] opacity-65 mr-1 tabular-nums">{pin.index}</span>
                    <span className="truncate text-right">{pin.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selected Pin Datasheet Card + General Rules */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          <div className="bg-md-card rounded-3xl border border-md-outline-variant/60 p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-md-outline-variant/40">
              <div className="space-y-1">
                <div className="text-xs text-md-on-surface-variant font-mono tabular-nums">
                  {board.name} · {selectedPin.side === 'left' ? 'Left' : 'Right'} Pin {selectedPin.index}
                </div>
                <h2 className="font-display text-2xl font-bold text-md-on-surface">
                  {selectedPin.label}
                </h2>
              </div>
              <Cpu className="w-5 h-5 text-md-primary shrink-0" />
            </div>

            <p className="text-sm font-medium text-md-on-surface">{selectedPin.role}</p>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40">
                <dt className="text-md-on-surface-variant mb-1">GPIO Number</dt>
                <dd className="font-mono font-semibold text-md-on-surface tabular-nums">
                  {selectedPin.gpio !== null ? `GPIO ${selectedPin.gpio}` : 'Power / Control'}
                </dd>
              </div>
              <div className="p-3.5 bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40">
                <dt className="text-md-on-surface-variant mb-1">PWM Output</dt>
                <dd className="font-mono font-semibold text-md-on-surface">
                  {selectedPin.pwm ? 'Supported' : 'Not Supported'}
                </dd>
              </div>
              <div className="p-3.5 bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40">
                <dt className="text-md-on-surface-variant mb-1">ADC Channel</dt>
                <dd className="font-mono font-semibold text-md-on-surface">
                  {selectedPin.adc ?? 'None'}
                </dd>
              </div>
              <div className="p-3.5 bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40">
                <dt className="text-md-on-surface-variant mb-1">Touch / RTC</dt>
                <dd className="font-mono font-semibold text-md-on-surface">
                  {selectedPin.touch || selectedPin.rtc
                    ? [selectedPin.touch, selectedPin.rtc].filter(Boolean).join(' · ')
                    : 'None'}
                </dd>
              </div>
            </dl>

            <div
              className={`p-4 rounded-2xl border text-xs leading-relaxed flex items-start gap-2.5 ${
                selectedPin.flashPin
                  ? 'bg-md-error-container border-md-error/30 text-md-on-error-container'
                  : selectedPin.strapping || selectedPin.inputOnly
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200'
                    : 'bg-md-secondary-container/60 border-md-primary/25 text-md-on-secondary-container'
              }`}
            >
              {selectedPin.flashPin || selectedPin.strapping || selectedPin.inputOnly ? (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-md-primary" />
              )}
              <div>
                <strong className="font-semibold block mb-0.5">
                  {selectedPin.flashPin
                    ? 'SPI Flash Pin — Do Not Use'
                    : selectedPin.strapping
                      ? 'Boot Strapping Caution'
                      : selectedPin.inputOnly
                        ? 'Input-Only Hardware Constraint'
                        : 'Electrical Notes'}
                </strong>
                {selectedPin.note}
              </div>
            </div>

            {selectedPin.gpio !== null && !selectedPin.flashPin && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-md-on-surface">MicroPython Initialization</div>
                <pre className="bg-slate-950 text-slate-100 rounded-2xl p-3.5 font-mono text-xs overflow-x-auto">
                  <code>
                    {selectedPin.inputOnly
                      ? `from machine import Pin, ADC\npin = Pin(${selectedPin.gpio}, Pin.IN)\nadc = ADC(pin)`
                      : `from machine import Pin\npin = Pin(${selectedPin.gpio}, Pin.OUT)\npin.on()`}
                  </code>
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Board-Mapped Wiring Guide */}
      <WiringGuidePanel board={board} onTryInLab={onOpenInLab} />
    </div>
  );
}
