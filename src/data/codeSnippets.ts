import type { Esp32BoardSpec } from '../types/micropython';

export type SnippetCategory = 'GPIO & PWM' | 'Buses & Sensors' | 'Displays & Net';

export interface CodeSnippetItem {
  id: string;
  title: string;
  category: SnippetCategory;
  summary: string;
  imports: string[];
  getPinsLabel: (board: Esp32BoardSpec) => string;
  getBody: (board: Esp32BoardSpec) => string;
  requiresWifi?: boolean;
}

export const CODE_SNIPPETS: CodeSnippetItem[] = [
  {
    id: 'snip-blink',
    title: 'Blink Onboard LED',
    category: 'GPIO & PWM',
    summary: 'Toggles the board LED on/off every 500 ms.',
    imports: ['from machine import Pin', 'from time import sleep_ms'],
    getPinsLabel: (b) => `GPIO ${b.ledPin}`,
    getBody: (b) => `led = Pin(${b.ledPin}, Pin.OUT)
for _ in range(6):
    led.toggle()
    sleep_ms(500)`,
  },
  {
    id: 'snip-pwm-fade',
    title: 'PWM LED Fade',
    category: 'GPIO & PWM',
    summary: 'Smoothly ramps 10-bit PWM duty cycle up and down.',
    imports: ['from machine import Pin, PWM', 'from time import sleep_ms'],
    getPinsLabel: (b) => `GPIO ${b.pwmPin}`,
    getBody: (b) => `pwm = PWM(Pin(${b.pwmPin}), freq=5000)
for d in range(0, 1024, 64):
    pwm.duty(d)
    sleep_ms(30)
for d in range(1023, -1, -64):
    pwm.duty(d)
    sleep_ms(30)`,
  },
  {
    id: 'snip-button',
    title: 'Pushbutton Input',
    category: 'GPIO & PWM',
    summary: 'Reads an active-low pull-up button and drives LED.',
    imports: ['from machine import Pin', 'from time import sleep_ms'],
    getPinsLabel: (b) => `BTN ${b.buttonPin} · LED ${b.ledPin}`,
    getBody: (b) => `btn = Pin(${b.buttonPin}, Pin.IN, Pin.PULL_UP)
led = Pin(${b.ledPin}, Pin.OUT)
if btn.value() == 0:
    led.on()
    print("Button pressed")
else:
    led.off()
sleep_ms(50)`,
  },
  {
    id: 'snip-i2c-scan',
    title: 'I2C Bus Scanner',
    category: 'Buses & Sensors',
    summary: 'Scans the I2C bus and prints detected device addresses.',
    imports: ['from machine import Pin, I2C'],
    getPinsLabel: (b) => `SCL ${b.i2cScl} · SDA ${b.i2cSda}`,
    getBody: (b) => `i2c = I2C(0, scl=Pin(${b.i2cScl}), sda=Pin(${b.i2cSda}))
devices = i2c.scan()
print("I2C devices:", [hex(addr) for addr in devices])`,
  },
  {
    id: 'snip-dht22',
    title: 'DHT22 Sensor Read',
    category: 'Buses & Sensors',
    summary: 'Measures and prints temperature (°C) and humidity (%).',
    imports: ['from machine import Pin', 'import dht'],
    getPinsLabel: (b) => `GPIO ${b.dhtPin}`,
    getBody: (b) => `sensor = dht.DHT22(Pin(${b.dhtPin}))
sensor.measure()
print(f"Temp: {sensor.temperature():.1f} C, Humidity: {sensor.humidity():.1f} %")`,
  },
  {
    id: 'snip-adc',
    title: 'ADC Voltage Read',
    category: 'Buses & Sensors',
    summary: 'Samples 12-bit analog input (0–4095) and computes volts.',
    imports: ['from machine import Pin, ADC'],
    getPinsLabel: (b) => `ADC GPIO ${b.adcPin}`,
    getBody: (b) => `adc = ADC(Pin(${b.adcPin}))
adc.atten(ADC.ATTN_11DB)
raw = adc.read()
volts = raw * 3.3 / 4095
print(f"ADC raw={raw} ({volts:.2f} V)")`,
  },
  {
    id: 'snip-oled',
    title: 'SSD1306 OLED Text',
    category: 'Displays & Net',
    summary: 'Clears the 128×64 OLED, draws a frame, and flushes.',
    imports: ['from machine import Pin, I2C', 'import ssd1306'],
    getPinsLabel: (b) => `I2C ${b.i2cScl}/${b.i2cSda}`,
    getBody: (b) => `i2c = I2C(0, scl=Pin(${b.i2cScl}), sda=Pin(${b.i2cSda}))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)
oled.fill(0)
oled.rect(0, 0, 128, 64, 1)
oled.text("${b.name}", 10, 18)
oled.text("MicroPython OK", 10, 36)
oled.show()`,
  },
  {
    id: 'snip-neopixel',
    title: 'NeoPixel RGB Strip',
    category: 'Displays & Net',
    summary: 'Lights all 8 WS2812B pixels with an emerald accent.',
    imports: ['from machine import Pin', 'import neopixel'],
    getPinsLabel: (b) => `GPIO ${b.neoPixelPin}`,
    getBody: (b) => `np = neopixel.NeoPixel(Pin(${b.neoPixelPin}), 8)
np.fill((0, 180, 110))
np.write()`,
  },
  {
    id: 'snip-wifi',
    title: 'Wi-Fi Station Connect',
    category: 'Displays & Net',
    summary: 'Activates STA_IF radio, connects, and prints IP config.',
    imports: ['import network'],
    requiresWifi: true,
    getPinsLabel: (b) => (b.wifi ? b.wifi : 'No Wi-Fi'),
    getBody: () => `sta = network.WLAN(network.STA_IF)
sta.active(True)
sta.connect("Workshop_WiFi_24G", "micropython")
if sta.isconnected():
    print("Connected:", sta.ifconfig())`,
  },
  {
    id: 'snip-ticks',
    title: 'Non-Blocking Timer',
    category: 'GPIO & PWM',
    summary: 'Uses time.ticks_ms() & ticks_diff() without blocking.',
    imports: ['from time import ticks_ms, ticks_diff, sleep_ms'],
    getPinsLabel: () => 'Software Timer',
    getBody: () => `last_tick = ticks_ms()
for _ in range(5):
    if ticks_diff(ticks_ms(), last_tick) >= 200:
        last_tick = ticks_ms()
        print("Tick @", last_tick, "ms")
    sleep_ms(50)`,
  },
];

/**
 * Inserts missing import statements cleanly at the top of existing MicroPython code
 * and appends/inserts the snippet body at the cursor position.
 */
export function buildCodeWithSnippet(
  currentCode: string,
  snippet: CodeSnippetItem,
  board: Esp32BoardSpec,
  cursorPos: number | null
): { nextCode: string; nextCursorPos: number } {
  const existingLines = currentCode.split('\n');
  const existingTrimmed = new Set(existingLines.map((l) => l.trim()));

  const missingImports: string[] = [];
  for (const imp of snippet.imports) {
    if (imp.startsWith('from ')) {
      const m = imp.match(/^from\s+(\w+)\s+import\s+(.+)$/);
      if (m) {
        const mod = m[1];
        const neededSyms = m[2].split(',').map((s) => s.trim());
        const stillNeeded = neededSyms.filter((sym) => {
          const alreadyFrom = existingLines.some((line) => {
            const lm = line.trim().match(new RegExp(`^from\\s+${mod}\\s+import\\s+(.+)$`));
            if (!lm) return false;
            return lm[1].split(',').map((s) => s.trim()).includes(sym);
          });
          return !alreadyFrom;
        });
        if (stillNeeded.length > 0) {
          missingImports.push(`from ${mod} import ${stillNeeded.join(', ')}`);
        }
      }
    } else if (!existingTrimmed.has(imp.trim())) {
      missingImports.push(imp);
    }
  }

  const body = snippet.getBody(board);
  const safePos =
    cursorPos !== null && cursorPos >= 0 && cursorPos <= currentCode.length
      ? cursorPos
      : currentCode.length;

  let codeWithBody = '';
  let insertedEndOffset = 0;

  if (!currentCode.trim()) {
    const headerBlock = missingImports.length > 0 ? `${missingImports.join('\n')}\n\n` : '';
    const full = `${headerBlock}# ${snippet.title}\n${body}\n`;
    return { nextCode: full, nextCursorPos: full.length };
  }

  const before = currentCode.slice(0, safePos);
  const after = currentCode.slice(safePos);
  const needsLeadingNewline = before.length > 0 && !before.endsWith('\n');
  const needsDoubleNewline = before.endsWith('\n') && !before.endsWith('\n\n');
  const prefix = needsLeadingNewline ? '\n\n' : needsDoubleNewline ? '\n' : '';
  const suffix = after.length > 0 && !after.startsWith('\n') ? '\n' : '';

  const block = `${prefix}# ${snippet.title}\n${body}${suffix}`;
  codeWithBody = before + block + after;
  insertedEndOffset = before.length + block.length;

  if (missingImports.length > 0) {
    // Insert missing imports after any existing leading imports/comments
    const splitLines = codeWithBody.split('\n');
    let insertLineIdx = 0;
    while (
      insertLineIdx < splitLines.length &&
      (splitLines[insertLineIdx].trim().startsWith('import ') ||
        splitLines[insertLineIdx].trim().startsWith('from ') ||
        splitLines[insertLineIdx].trim() === '')
    ) {
      insertLineIdx++;
    }
    const importBlock = missingImports.join('\n');
    const addedChars = importBlock.length + 1;
    splitLines.splice(insertLineIdx, 0, importBlock);
    return {
      nextCode: splitLines.join('\n'),
      nextCursorPos: insertedEndOffset + addedChars,
    };
  }

  return {
    nextCode: codeWithBody,
    nextCursorPos: insertedEndOffset,
  };
}
