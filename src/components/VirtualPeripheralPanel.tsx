import { Lightbulb, Thermometer, Droplets, Gauge, Activity } from 'lucide-react';
import type { Esp32State, SerialLine } from '../types/micropython';

interface VirtualPeripheralPanelProps {
  espState: Esp32State;
  serialLines: SerialLine[];
  isRunning: boolean;
  hasExecuted: boolean;
}

interface ParsedOutputMetrics {
  ledOnFromPrint: boolean | null;
  tempText: string | null;
  humidityText: string | null;
  adcText: string | null;
  voltageText: string | null;
  latestStdout: string | null;
}

function parseOutputMetrics(serialLines: SerialLine[]): ParsedOutputMetrics {
  let startIdx = 0;
  for (let i = serialLines.length - 1; i >= 0; i--) {
    if (serialLines[i].type === 'system' && serialLines[i].text.startsWith('Executing MicroPython')) {
      startIdx = i + 1;
      break;
    }
    if (serialLines[i].type === 'system' && serialLines[i].text.startsWith('Hardware reset')) {
      startIdx = i + 1;
      break;
    }
  }
  const stdoutLines = serialLines.slice(startIdx).filter((l) => l.type === 'stdout');
  let ledOnFromPrint: boolean | null = null;
  let tempText: string | null = null;
  let humidityText: string | null = null;
  let adcText: string | null = null;
  let voltageText: string | null = null;

  for (const line of stdoutLines) {
    const txt = line.text;

    const ledMatch = txt.match(/\b(?:led|gpio\s*2)\s*(?:=|:)?\s*(on|off|high|low|1|0)\b/i);
    if (ledMatch) {
      const token = ledMatch[1].toLowerCase();
      ledOnFromPrint = token === 'on' || token === 'high' || token === '1';
    }

    const tempMatch = txt.match(/(?:temp(?:erature)?)\s*[:=]?\s*(-?\d+(?:\.\d+)?)\s*°?\s*c\b/i);
    if (tempMatch) {
      tempText = `${Number(tempMatch[1]).toFixed(1)} °C`;
    }

    const humMatch = txt.match(/(?:hum(?:idity)?)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*%/i);
    if (humMatch) {
      humidityText = `${Number(humMatch[1]).toFixed(0)}% RH`;
    }

    const adcMatch = txt.match(/\badc(?:\s*raw)?\s*[:=]?\s*(\d{1,4})\b/i);
    if (adcMatch) {
      adcText = `${adcMatch[1]} / 4095`;
    }

    const voltMatch = txt.match(/(?:voltage|volts?)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*v\b/i);
    if (voltMatch) {
      voltageText = `${Number(voltMatch[1]).toFixed(2)} V`;
    }
  }

  return {
    ledOnFromPrint,
    tempText,
    humidityText,
    adcText,
    voltageText,
    latestStdout: stdoutLines.length > 0 ? stdoutLines[stdoutLines.length - 1].text : null,
  };
}

export function VirtualPeripheralPanel({
  espState,
  serialLines,
  isRunning,
  hasExecuted,
}: VirtualPeripheralPanelProps) {
  const parsed = parseOutputMetrics(serialLines);

  const pin2 = espState.pins[2];
  const pin5 = espState.pins[5];
  const pin34 = espState.pins[34];

  // Determine effective simulated LED state from GPIO 2, GPIO 5 PWM, or printed output
  const hasPwm = pin5?.mode === 'PWM';
  const pwmRatio = hasPwm ? Math.max(0, Math.min(1, pin5.value)) : 0;
  const gpio2On = pin2 ? pin2.value > 0 : null;

  let ledIntensity = 0;
  let ledLabel = 'IDLE (OFF)';
  let ledSource = 'GPIO 2 · Uninitialized';

  if (hasPwm) {
    ledIntensity = pwmRatio;
    const pct = Math.round(pwmRatio * 100);
    ledLabel = pct > 0 ? `PWM ACTIVE (${pct}%)` : 'PWM OFF (0%)';
    ledSource = `GPIO 5 · ${pin5.pwmFreq} Hz · Duty ${pin5.pwmDuty}/1023`;
  } else if (gpio2On !== null) {
    ledIntensity = gpio2On ? 1 : 0;
    ledLabel = gpio2On ? 'ON · HIGH (3.3V)' : 'OFF · LOW (0V)';
    ledSource = `GPIO 2 · Digital ${pin2.mode}`;
  } else if (parsed.ledOnFromPrint !== null) {
    ledIntensity = parsed.ledOnFromPrint ? 1 : 0;
    ledLabel = parsed.ledOnFromPrint ? 'ON (Output Signal)' : 'OFF (Output Signal)';
    ledSource = 'Derived from Serial Output';
  }

  // Determine sensor readouts from hardware state or parsed execution output
  const tempDisplay = espState.lastDhtRead
    ? `${espState.lastDhtRead.temp.toFixed(1)} °C`
    : parsed.tempText ?? '—';

  const humDisplay = espState.lastDhtRead
    ? `${espState.lastDhtRead.humidity.toFixed(0)}% RH`
    : parsed.humidityText ?? '—';

  const adcRaw = pin34?.mode === 'ADC' ? Math.round(pin34.value * 4095) : null;
  const adcDisplay = adcRaw !== null ? `${adcRaw} / 4095` : parsed.adcText ?? '—';
  const voltDisplay =
    adcRaw !== null ? `${((adcRaw * 3.3) / 4095).toFixed(2)} V` : parsed.voltageText ?? '—';

  const statusText = isRunning ? 'RUNNING' : hasExecuted ? 'SYNCED' : 'STANDBY';

  return (
    <section
      aria-label="Virtual Peripheral"
      className="bg-md-surface-container-low rounded-3xl border border-md-outline-variant/60 p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-md-outline-variant/40">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-md-primary" />
          <h2 className="font-display text-base font-semibold text-md-on-surface">
            Virtual Peripheral
          </h2>
        </div>
        <span className="font-mono text-xs font-medium text-md-on-surface-variant tabular-nums">
          {statusText}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
        {/* Simulated LED State */}
        <div className="sm:col-span-5 bg-md-card rounded-2xl border border-md-outline-variant/50 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-md-on-surface-variant">
            <span className="font-medium text-md-on-surface">Simulated LED</span>
            <span className="font-mono">{hasPwm ? 'IO5' : 'IO2'}</span>
          </div>

          <div className="flex items-center gap-3.5 py-1">
            <div
              className="w-12 h-12 rounded-2xl border border-md-outline-variant/60 flex items-center justify-center shrink-0 transition-all duration-150"
              style={{
                backgroundColor:
                  ledIntensity > 0
                    ? `rgba(0, 108, 81, ${0.22 + ledIntensity * 0.78})`
                    : 'var(--md-surface-container)',
                boxShadow:
                  ledIntensity > 0.05
                    ? `0 0 ${Math.round(8 + ledIntensity * 14)}px rgba(16, 185, 129, ${0.35 + ledIntensity * 0.4})`
                    : 'none',
              }}
              aria-hidden="true"
            >
              <Lightbulb
                className={`w-6 h-6 transition-colors ${
                  ledIntensity > 0.25 ? 'text-white' : 'text-md-on-surface-variant'
                }`}
              />
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="font-mono text-sm font-semibold text-md-on-surface truncate tabular-nums">
                {ledLabel}
              </div>
              <div className="text-[11px] text-md-on-surface-variant truncate">
                {ledSource}
              </div>
            </div>
          </div>
        </div>

        {/* Sensor Readouts */}
        <div className="sm:col-span-7 bg-md-card rounded-2xl border border-md-outline-variant/50 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-md-on-surface">Sensor Readout</span>
            <span className="font-mono text-md-on-surface-variant">DHT22 · ADC1</span>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-md-surface-container-low rounded-xl px-3 py-2">
              <dt className="flex items-center gap-1 text-[11px] text-md-on-surface-variant">
                <Thermometer className="w-3.5 h-3.5 text-rose-600" />
                Temperature
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-md-on-surface tabular-nums">
                {tempDisplay}
              </dd>
            </div>

            <div className="bg-md-surface-container-low rounded-xl px-3 py-2">
              <dt className="flex items-center gap-1 text-[11px] text-md-on-surface-variant">
                <Droplets className="w-3.5 h-3.5 text-sky-600" />
                Humidity
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-md-on-surface tabular-nums">
                {humDisplay}
              </dd>
            </div>

            <div className="bg-md-surface-container-low rounded-xl px-3 py-2">
              <dt className="flex items-center gap-1 text-[11px] text-md-on-surface-variant">
                <Gauge className="w-3.5 h-3.5 text-md-primary" />
                ADC (GPIO 34)
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-md-on-surface tabular-nums">
                {adcDisplay}
              </dd>
            </div>

            <div className="bg-md-surface-container-low rounded-xl px-3 py-2">
              <dt className="text-[11px] text-md-on-surface-variant">Analog Voltage</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-md-on-surface tabular-nums">
                {voltDisplay}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Latest Execution Output Bar */}
      <div className="bg-md-card rounded-2xl border border-md-outline-variant/50 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-md-on-surface-variant shrink-0">Latest Output</span>
        <span className="font-mono text-md-on-surface truncate">
          {parsed.latestStdout ?? (hasExecuted ? 'No print output emitted.' : 'Run code to inspect live LED and sensor output.')}
        </span>
      </div>
    </section>
  );
}
