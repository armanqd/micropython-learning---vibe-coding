import { useEffect, useRef } from 'react';
import { Wifi, Thermometer, Droplets, Sliders, Cpu } from 'lucide-react';
import { OLED_HEIGHT, OLED_WIDTH } from '../engine/micropythonInterpreter';
import { getBoardById } from '../data/esp32Boards';
import type { Esp32BoardSpec, Esp32State, HardwareInputs } from '../types/micropython';

interface Esp32BoardProps {
  state: Esp32State;
  inputs: HardwareInputs;
  onChangeInputs: (updater: (prev: HardwareInputs) => HardwareInputs) => void;
  boardSpec?: Esp32BoardSpec;
  compact?: boolean;
}

export function Esp32Board({
  state,
  inputs,
  onChangeInputs,
  boardSpec,
  compact = false,
}: Esp32BoardProps) {
  const board = boardSpec ?? getBoardById('esp32');
  const oledCanvasRef = useRef<HTMLCanvasElement>(null);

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

  const pin2 = state.pins[2] ?? state.pins[board.ledPin];
  const onboardLedOn = pin2 ? pin2.value > 0 : false;
  const pin5 = state.pins[5] ?? state.pins[board.pwmPin];
  const pwmLevel = pin5?.mode === 'PWM' ? pin5.value : pin5?.value ? 1 : 0;
  const pwmPct = Math.round(pwmLevel * 100);
  const potVolts = ((inputs.potentiometer * 3.3) / 4095).toFixed(2);
  const activePins = Object.values(state.pins).sort((a, b) => a.pin - b.pin);

  const radioSummary = [
    board.wifi,
    board.bluetooth,
    board.ieee802154 ? '802.15.4' : null,
  ]
    .filter(Boolean)
    .join(' · ') || 'No RF Radio';

  return (
    <div className="bg-md-card rounded-3xl border border-md-outline-variant/60 p-4 sm:p-5 space-y-5">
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
        <div className={`${compact ? '' : 'xl:col-span-6'} bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40 p-3.5 flex flex-col justify-between gap-3`}>
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-md-on-surface">{board.name} DevKit</span>
            <span className="font-mono text-md-on-surface-variant tabular-nums">
              LED IO{board.ledPin}: {onboardLedOn ? 'HIGH (3.3V)' : 'LOW (0V)'}
            </span>
          </div>

          <div className="flex items-center justify-center py-1">
            <svg
              viewBox="0 0 320 146"
              className="w-full max-w-[330px] h-auto"
              role="img"
              aria-label={`${board.name} board with onboard LED ${onboardLedOn ? 'on' : 'off'}`}
            >
              <rect x="8" y="8" width="304" height="130" rx="8" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />

              {Array.from({ length: 19 }).map((_, idx) => {
                const px = 26 + idx * 14.5;
                return (
                  <g key={idx}>
                    <circle cx={px} cy="17" r="3" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
                    <circle cx={px} cy="129" r="3" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
                  </g>
                );
              })}

              <rect x="28" y="34" width="118" height="78" rx="4" fill="#94A3B8" stroke="#64748B" strokeWidth="1.2" />
              <rect x="34" y="40" width="106" height="66" rx="2" fill="#CBD5E1" opacity="0.25" />
              <text x="87" y="66" textAnchor="middle" fill="#0F172A" fontSize="10" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
                {board.name}
              </text>
              <text x="87" y="80" textAnchor="middle" fill="#334155" fontSize="6.8" fontFamily="IBM Plex Mono, monospace">
                {board.architecture.split(' ')[0]} · {board.maxFreqMhz}MHz
              </text>

              {/* Antenna if board has wireless radio */}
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

              <rect x="174" y="56" width="28" height="28" rx="2" fill="#0F172A" stroke="#475569" strokeWidth="1" />
              <text x="188" y="73" textAnchor="middle" fill="#94A3B8" fontSize="6" fontFamily="IBM Plex Mono, monospace">
                {board.usb.includes('OTG') ? 'USB' : 'UART'}
              </text>

              <rect x="276" y="54" width="38" height="38" rx="3" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.5" />
              <rect x="286" y="61" width="24" height="24" rx="2" fill="#475569" />

              <rect x="224" y="34" width="24" height="16" rx="2" fill="#475569" />
              <circle cx="236" cy="42" r="4" fill="#E2E8F0" />
              <text x="236" y="59" textAnchor="middle" fill="#94A3B8" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
                EN
              </text>

              <rect x="224" y="94" width="24" height="16" rx="2" fill="#475569" />
              <circle cx="236" cy="102" r="4" fill="#E2E8F0" />
              <text x="236" y="89" textAnchor="middle" fill="#94A3B8" fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
                BOOT
              </text>

              <circle cx="264" cy="40" r="3.5" fill="#EF4444" />
              <text x="264" y="52" textAnchor="middle" fill="#94A3B8" fontSize="6" fontFamily="IBM Plex Mono, monospace">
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
              <text x="264" y="92" textAnchor="middle" fill={onboardLedOn ? '#7DD3FC' : '#94A3B8'} fontSize="6.5" fontFamily="IBM Plex Mono, monospace">
                IO{board.ledPin}
              </text>
            </svg>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-md-outline-variant/40 text-xs gap-2">
            <span className="inline-flex items-center gap-1.5 text-md-on-surface-variant shrink-0">
              <Wifi className={`w-3.5 h-3.5 ${state.wifi.connected ? 'text-md-primary' : 'text-md-outline'}`} />
              Radio
            </span>
            <span className="font-mono text-md-on-surface tabular-nums truncate text-right">
              {state.wifi.connected
                ? `CONNECTED · ${state.wifi.ip}`
                : radioSummary}
            </span>
          </div>
        </div>

        {/* SSD1306 128x64 I2C OLED */}
        <div className={`${compact ? '' : 'xl:col-span-6'} bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40 p-3.5 flex flex-col justify-between gap-3`}>
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-md-on-surface">SSD1306 OLED (128×64 I2C)</span>
            <span className="font-mono text-md-on-surface-variant">
              {state.oledActive ? '0x3C · ACTIVE' : `SCL ${board.i2cScl} / SDA ${board.i2cSda}`}
            </span>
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
              <span className="font-mono text-md-on-surface-variant">GPIO {board.neoPixelPin} · 8 LEDs</span>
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
        <div className="bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-md-on-surface">Pushbutton (GPIO {board.buttonPin})</span>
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
              className={`m3-pressable flex-1 min-h-[44px] py-2 px-3 rounded-full text-xs font-semibold border transition-colors ${
                inputs.buttonPressed
                  ? 'bg-md-primary text-md-on-primary border-md-primary'
                  : 'bg-md-card text-md-on-surface border-md-outline-variant hover:bg-md-surface-container'
              }`}
            >
              Hold to Press
            </button>
            <button
              type="button"
              onClick={() => onChangeInputs((prev) => ({ ...prev, buttonPressed: !prev.buttonPressed }))}
              className="m3-pressable min-h-[44px] py-2 px-4 rounded-full text-xs font-semibold bg-md-secondary-container text-md-on-secondary-container hover:brightness-95 transition-all whitespace-nowrap"
            >
              {inputs.buttonPressed ? 'Unlatch' : 'Latch'}
            </button>
          </div>
        </div>

        <div className="bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-md-on-surface">External PWM LED (GPIO {board.pwmPin})</span>
            <span className="font-mono text-md-on-surface-variant tabular-nums">
              {pin5?.mode === 'PWM' ? `${pin5.pwmFreq} Hz · ${pwmPct}%` : `${pwmPct}%`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-full border border-md-outline-variant shrink-0 transition-all duration-100"
              style={{
                backgroundColor: pwmLevel > 0 ? `rgba(245, 158, 11, ${0.25 + pwmLevel * 0.75})` : 'var(--md-track)',
                boxShadow: pwmLevel > 0.1 ? `0 0 ${Math.round(pwmLevel * 16)}px rgba(245, 158, 11, 0.75)` : 'none',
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

        <div className="bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="pot-slider" className="inline-flex items-center gap-1.5 font-medium text-md-on-surface">
              <Sliders className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              Potentiometer (GPIO {board.adcPin})
            </label>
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

        <div className="bg-md-surface-container-low rounded-2xl border border-md-outline-variant/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-md-on-surface">DHT22 Sensor (GPIO {board.dhtPin})</span>
            <span className="font-mono text-md-on-surface-variant tabular-nums">
              {inputs.dhtTemp.toFixed(1)} °C · {inputs.dhtHumidity.toFixed(0)}% RH
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="dht-temp" className="flex items-center gap-1 text-[11px] text-md-on-surface-variant mb-1">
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
              <label htmlFor="dht-hum" className="flex items-center gap-1 text-[11px] text-md-on-surface-variant mb-1">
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
                {activePins.map((p) => (
                  <tr key={p.pin}>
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
