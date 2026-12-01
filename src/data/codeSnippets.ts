import type { Esp32BoardSpec } from '../types/micropython';

export type SnippetCategory = 'GPIO & PWM' | 'Buses & Sensors' | 'Displays & Net' | 'Waveshare';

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
  {
    id: 'snip-ws-epaper',
    title: 'Waveshare 1.54" e-Paper',
    category: 'Waveshare',
    summary: 'Draws a crisp label & red accent line on 200×200 e-Paper.',
    imports: ['import waveshare_epd'],
    getPinsLabel: () => 'SPI CS15/DC27',
    getBody: (b) => `epd = waveshare_epd.EPD_1in54_V2()
epd.init()
epd.Clear(0)
epd.rect(6, 6, 188, 188, 1)
epd.fill_rect(14, 14, 172, 34, 1)
epd.text("WAVESHARE", 34, 24, 0)
epd.text("${b.name}", 24, 72, 1)
epd.hline(20, 108, 160, 2)
epd.text("e-Paper V2 OK", 20, 130, 2)
epd.display()`,
  },
  {
    id: 'snip-ws-bme280',
    title: 'Waveshare BME280 Sensor',
    category: 'Waveshare',
    summary: 'Reads temp, humidity, and barometric pressure @ 0x76.',
    imports: ['from machine import Pin, I2C', 'import bme280'],
    getPinsLabel: (b) => `I2C ${b.i2cScl}/${b.i2cSda} · 0x76`,
    getBody: (b) => `i2c = I2C(0, scl=Pin(${b.i2cScl}), sda=Pin(${b.i2cSda}))
bme = bme280.BME280(i2c=i2c, address=0x76)
print(f"BME280: {bme.temperature():.1f}C, {bme.humidity():.0f}%, {bme.pressure():.1f}hPa")`,
  },
  {
    id: 'snip-ws-relay',
    title: 'Waveshare 1-Ch Relay',
    category: 'Waveshare',
    summary: 'Pulses the Waveshare optocoupler relay on GPIO 16.',
    imports: ['from machine import Pin', 'from time import sleep_ms'],
    getPinsLabel: () => 'GPIO 16 (IN1)',
    getBody: () => `relay = Pin(16, Pin.OUT)
relay.on()
print("Waveshare Relay: ENERGIZED")
sleep_ms(400)
relay.off()
print("Waveshare Relay: IDLE")`,
  },
  {
    id: 'snip-ws-servo',
    title: 'Waveshare Servo Sweep',
    category: 'Waveshare',
    summary: 'Sweeps the Waveshare SG90 servo horn 0° → 180° → 90°.',
    imports: ['from machine import Pin', 'from time import sleep_ms', 'import waveshare'],
    getPinsLabel: () => 'GPIO 17 (50Hz)',
    getBody: () => `servo = waveshare.Servo(Pin(17))
for ang in [0, 90, 180, 90]:
    servo.angle(ang)
    sleep_ms(220)`,
  },
  {
    id: 'snip-ws-rlcd',
    title: 'Waveshare 4.2" RLCD',
    category: 'Waveshare',
    summary: 'Reflective LCD over SPI/QSPI with sunlight-ready frontlight.',
    imports: ['import waveshare_lcd'],
    getPinsLabel: () => 'SPI / QSPI · BL 46',
    getBody: (b) => `rlcd = waveshare_lcd.RLCD(protocol="QSPI")
rlcd.init()
rlcd.frontlight(True)
rlcd.clear(0)
rlcd.rect(4, 4, 152, 112, 1)
rlcd.text("WAVESHARE RLCD", 14, 16, 1)
rlcd.text("${b.name}", 14, 46, 1)
rlcd.text("SPI/QSPI READY", 14, 76, 1)
rlcd.show()`,
  },
  {
    id: 'snip-ws-lcd-spi',
    title: 'Waveshare SPI LCD',
    category: 'Waveshare',
    summary: '4-wire SPI color IPS TFT (ST7789) graphics & bars.',
    imports: ['import waveshare_lcd'],
    getPinsLabel: () => '4W SPI · CS 5 / DC 16',
    getBody: (b) => `lcd = waveshare_lcd.SPI_LCD()
lcd.init()
lcd.fill(0x0B1526)
lcd.fill_rect(0, 0, 160, 20, 0x0B4EA2)
lcd.text("SPI IPS ST7789", 14, 6, 0xFFFFFF)
lcd.text("${b.name}", 14, 44, 0x38BDF8)
lcd.show()`,
  },
  {
    id: 'snip-ws-lcd-qspi',
    title: 'Waveshare QSPI LCD',
    category: 'Waveshare',
    summary: 'Quad-SPI 4-lane (D0–D3) high-speed DMA graphics.',
    imports: ['import waveshare_lcd'],
    getPinsLabel: () => 'QSPI · D0..D3',
    getBody: () => `qspi = waveshare_lcd.QSPI_LCD()
qspi.init()
qspi.fill(0x090D16)
qspi.circle(80, 62, 34, 0x22D3EE)
qspi.fill_circle(80, 62, 14, 0x10B981)
qspi.text("QSPI 4-LANE", 34, 10, 0xFDE047)
qspi.show()`,
  },
  {
    id: 'snip-ws-lcd-rgb',
    title: 'Waveshare RGB LCD',
    category: 'Waveshare',
    summary: '16-bit Parallel RGB565 panel with HSYNC/VSYNC/DE/PCLK.',
    imports: ['import waveshare_lcd'],
    getPinsLabel: () => '16-bit RGB565 · FPC',
    getBody: () => `rgb = waveshare_lcd.RGB_LCD()
rgb.init()
rgb.fill(0x111827)
for i, col in enumerate([0xEF4444, 0xEAB308, 0x22C55E, 0x3B82F6]):
    rgb.fill_rect(12 + i * 36, 36, 28, 42, col)
rgb.text("RGB565 PARALLEL", 16, 12, 0xFFFFFF)
rgb.show()`,
  },
  {
    id: 'snip-ws-lcd-mipi',
    title: 'Waveshare MIPI LCD',
    category: 'Waveshare',
    summary: '2-Lane differential MIPI-DSI IPS display over FFC cable.',
    imports: ['import waveshare_lcd'],
    getPinsLabel: () => '2-Lane MIPI-DSI',
    getBody: () => `mipi = waveshare_lcd.MIPI_LCD()
mipi.init()
mipi.fill(0x090F1A)
mipi.rect(6, 6, 148, 108, 0xA855F7)
mipi.fill_circle(110, 64, 22, 0xEC4899)
mipi.text("MIPI-DSI 2L", 16, 22, 0xE9D5FF)
mipi.show()`,
  },
  {
    id: 'snip-buzzer-melody',
    title: 'Piezo Buzzer Melody',
    category: 'GPIO & PWM',
    summary: 'Plays a musical arpeggio via GPIO 18 PWM audio synthesizer.',
    imports: ['from machine import Pin, PWM', 'from time import sleep_ms'],
    getPinsLabel: () => 'GPIO 18 (Audio PWM)',
    getBody: () => `bz = PWM(Pin(18), freq=440, duty=512)
for note in [523, 659, 784, 1046]:
    bz.freq(note)
    bz.duty(512)
    sleep_ms(140)
bz.deinit()`,
  },
  {
    id: 'snip-imu-distance',
    title: 'MPU6050 Tilt & Ultrasonic',
    category: 'Buses & Sensors',
    summary: 'Samples 6-axis IMU orientation and HC-SR04 target distance.',
    imports: ['import mpu6050', 'import hcsr04'],
    getPinsLabel: (b) => `I2C ${b.i2cScl}/${b.i2cSda} · Trig/Echo`,
    getBody: () => `imu = mpu6050.MPU6050()
sonar = hcsr04.HCSR04()
pitch, roll = imu.pitch_roll()
dist = sonar.distance_cm()
print(f"Pitch={pitch} deg, Roll={roll} deg, Dist={dist} cm")`,
  },
  {
    id: 'snip-touch-keypad',
    title: 'Touchscreen & 4x4 Keypad',
    category: 'Waveshare',
    summary: 'Polls GT911 touch coordinates and 4x4 keypad press on QSPI LCD.',
    imports: ['import waveshare_lcd', 'import keypad'],
    getPinsLabel: () => 'GT911 0x5D · Keypad',
    getBody: () => `lcd = waveshare_lcd.QSPI_LCD()
kp = keypad.Keypad4x4()
lcd.init()
lcd.fill(0x0B1526)
pressed, tx, ty = lcd.touch()
key = kp.scan()
lcd.text(f"KEY: {key or 'NONE'}", 14, 24, 0x38BDF8)
lcd.text(f"TOUCH: {tx},{ty}", 14, 48, 0x22C55E if pressed else 0x94A3B8)
lcd.show()`,
  },
  {
    id: 'snip-mqtt-http',
    title: 'MQTT & HTTP Request',
    category: 'Displays & Net',
    summary: 'Fetches simulated sensor API via urequests and publishes over MQTT.',
    imports: ['import network', 'import urequests', 'from umqtt.simple import MQTTClient'],
    requiresWifi: true,
    getPinsLabel: () => 'Wi-Fi · HTTP/MQTT',
    getBody: () => `sta = network.WLAN(network.STA_IF)
sta.active(True)
sta.connect("Workshop_WiFi_24G", "micropython")
resp = urequests.get("https://api.weather.local/sensor")
data = resp.json()
mq = MQTTClient("esp32-lab", "broker.emqx.io")
mq.connect()
mq.publish("esp32/telemetry", str(data))
print("HTTP + MQTT OK:", data)`,
  },
  {
    id: 'snip-sd-csv',
    title: 'SD Card CSV Logger',
    category: 'Buses & Sensors',
    summary: 'Appends a timestamped sensor row to /sd/telemetry.csv.',
    imports: ['from time import ticks_ms', 'import dht', 'from machine import Pin'],
    getPinsLabel: () => 'SPI MicroSD (/sd)',
    getBody: (b) => `s = dht.DHT22(Pin(${b.dhtPin}))
s.measure()
line = f"{ticks_ms()},{s.temperature():.1f},{s.humidity():.0f},1013.2,84.0\\n"
with open("/sd/telemetry.csv", "a") as f:
    f.write(line)
print("Appended to /sd/telemetry.csv:", line.strip())`,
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
