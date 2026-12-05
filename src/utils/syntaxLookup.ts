import { SYNTAX_LIBRARY } from '../data/syntaxLibrary';
import type { SyntaxEntry } from '../types/micropython';

export interface HoveredSyntaxMatch {
  entry: SyntaxEntry;
  token: string;
  qualifiedName: string;
  startCol: number;
  endCol: number;
}

const ENTRY_BY_ID = new Map<string, SyntaxEntry>(
  SYNTAX_LIBRARY.map((entry) => [entry.id, entry])
);

const DOTTED_SYNTAX_MAP: Record<string, string> = {
  // machine module
  'machine.Pin': 'mod-pin',
  'Pin.OUT': 'mod-pin',
  'Pin.IN': 'mod-pin',
  'Pin.PULL_UP': 'mod-pin',
  'Pin.PULL_DOWN': 'mod-pin',
  'Pin.OPEN_DRAIN': 'mod-pin',
  'Pin.IRQ_RISING': 'mod-timer-irq',
  'Pin.IRQ_FALLING': 'mod-timer-irq',
  'machine.PWM': 'mod-pwm',
  'machine.ADC': 'mod-adc',
  'ADC.ATTN_11DB': 'mod-adc',
  'ADC.ATTN_6DB': 'mod-adc',
  'ADC.ATTN_2_5DB': 'mod-adc',
  'ADC.ATTN_0DB': 'mod-adc',
  'ADC.WIDTH_12BIT': 'mod-adc',
  'machine.I2C': 'mod-i2c',
  'machine.SoftI2C': 'mod-i2c',
  'machine.SPI': 'mod-spi',
  'machine.UART': 'mod-uart',
  'machine.Timer': 'mod-timer-irq',
  'Timer.PERIODIC': 'mod-timer-irq',
  'Timer.ONE_SHOT': 'mod-timer-irq',
  'machine.freq': 'mod-pwm',

  // timing
  'time.sleep': 'time-sleep',
  'time.sleep_ms': 'time-sleep',
  'time.sleep_us': 'time-sleep',
  'utime.sleep': 'time-sleep',
  'utime.sleep_ms': 'time-sleep',
  'utime.sleep_us': 'time-sleep',
  'time.ticks_ms': 'time-utime',
  'time.ticks_us': 'time-utime',
  'time.ticks_diff': 'time-utime',
  'time.ticks_add': 'time-utime',
  'utime.ticks_ms': 'time-utime',
  'utime.ticks_us': 'time-utime',
  'utime.ticks_diff': 'time-utime',
  'utime.ticks_add': 'time-utime',

  // system, math, filesystem, json
  'gc.mem_free': 'sys-gc',
  'gc.mem_alloc': 'sys-gc',
  'gc.collect': 'sys-gc',
  'esp32.hall_sensor': 'sys-gc',
  'esp32.raw_temperature': 'sys-gc',
  'sys.platform': 'sys-gc',
  'sys.implementation': 'sys-gc',
  'os.listdir': 'sys-os',
  'os.stat': 'sys-os',
  'os.remove': 'sys-os',
  'os.mkdir': 'sys-os',
  'uos.listdir': 'sys-os',
  'uos.stat': 'sys-os',
  'uos.remove': 'sys-os',
  'uos.mkdir': 'sys-os',
  'json.dumps': 'sys-json',
  'json.loads': 'sys-json',
  'ujson.dumps': 'sys-json',
  'ujson.loads': 'sys-json',
  'math.sin': 'sys-math-random',
  'math.cos': 'sys-math-random',
  'math.tan': 'sys-math-random',
  'math.sqrt': 'sys-math-random',
  'math.pow': 'sys-math-random',
  'math.floor': 'sys-math-random',
  'math.ceil': 'sys-math-random',
  'math.pi': 'sys-math-random',
  'random.randint': 'sys-math-random',
  'random.random': 'sys-math-random',
  'random.choice': 'sys-math-random',

  // sensors & displays
  'dht.DHT22': 'lib-dht',
  'dht.DHT11': 'lib-dht',
  'neopixel.NeoPixel': 'lib-neopixel',
  'ssd1306.SSD1306_I2C': 'lib-ssd1306',
  'waveshare_lcd.RLCD': 'lib-waveshare-lcd',
  'waveshare_lcd.SPI_LCD': 'lib-waveshare-lcd',
  'waveshare_lcd.QSPI_LCD': 'lib-waveshare-lcd',
  'waveshare_lcd.RGB_LCD': 'lib-waveshare-lcd',
  'waveshare_lcd.MIPI_LCD': 'lib-waveshare-lcd',
  'waveshare_lcd.RGB565': 'lib-waveshare-lcd',
  'waveshare.RLCD': 'lib-waveshare-lcd',
  'waveshare.SPI_LCD': 'lib-waveshare-lcd',
  'waveshare.QSPI_LCD': 'lib-waveshare-lcd',
  'waveshare.RGB_LCD': 'lib-waveshare-lcd',
  'waveshare.MIPI_LCD': 'lib-waveshare-lcd',
  'waveshare.Buzzer': 'lib-sensors-waveshare',
  'waveshare_epd.EPD': 'lib-waveshare-epd',
  'waveshare_epd.EPD_1in54_V2': 'lib-waveshare-epd',
  'epd1in54.EPD': 'lib-waveshare-epd',
  'epd1in54.EPD_1in54_V2': 'lib-waveshare-epd',

  // networking
  'network.WLAN': 'lib-network',
  'network.STA_IF': 'lib-network',
  'network.AP_IF': 'lib-network',
  'urequests.get': 'lib-urequests',
  'urequests.post': 'lib-urequests',
  'urequests.put': 'lib-urequests',
  'urequests.delete': 'lib-urequests',
  'requests.get': 'lib-urequests',
  'requests.post': 'lib-urequests',
  'umqtt.simple': 'lib-umqtt',
  'simple.MQTTClient': 'lib-umqtt',
};

const TOKEN_SYNTAX_MAP: Record<string, string> = {
  // Keywords & flow
  if: 'syn-if-else',
  elif: 'syn-if-else',
  else: 'syn-if-else',
  for: 'syn-for',
  while: 'syn-while',
  break: 'syn-break-continue',
  continue: 'syn-break-continue',
  pass: 'syn-break-continue',
  def: 'syn-functions',
  return: 'syn-return',
  import: 'syn-import',
  from: 'syn-import',
  as: 'syn-import',
  try: 'syn-try-except',
  except: 'syn-try-except',
  finally: 'syn-try-except',
  raise: 'syn-try-except',
  with: 'syn-with',
  class: 'syn-class',

  // Data types & logic
  True: 'syn-bool-none',
  False: 'syn-bool-none',
  None: 'syn-bool-none',
  bool: 'syn-casting',
  int: 'syn-casting',
  float: 'syn-casting',
  str: 'syn-casting',
  list: 'syn-lists',
  tuple: 'syn-tuples',
  dict: 'syn-dicts',
  and: 'syn-logic-ops',
  or: 'syn-logic-ops',
  not: 'syn-logic-ops',
  in: 'syn-logic-ops',
  is: 'syn-bool-none',

  // Built-in functions
  print: 'syn-print',
  range: 'syn-range',
  len: 'syn-len',
  enumerate: 'syn-enumerate-zip',
  zip: 'syn-enumerate-zip',
  type: 'syn-casting',
  abs: 'syn-math-builtins',
  round: 'syn-math-builtins',
  min: 'syn-math-builtins',
  max: 'syn-math-builtins',
  sum: 'syn-math-builtins',
  hex: 'syn-hex-bin',
  bin: 'syn-hex-bin',
  ord: 'syn-hex-bin',
  chr: 'syn-hex-bin',
  open: 'syn-open',

  // Common string / list / dict methods
  strip: 'syn-strings',
  split: 'syn-strings',
  upper: 'syn-strings',
  lower: 'syn-strings',
  replace: 'syn-strings',
  join: 'syn-strings',
  startswith: 'syn-strings',
  endswith: 'syn-strings',
  append: 'syn-lists',
  extend: 'syn-lists',
  pop: 'syn-lists',
  keys: 'syn-dicts',
  values: 'syn-dicts',
  items: 'syn-dicts',

  // machine & hardware symbols
  machine: 'mod-pin',
  Pin: 'mod-pin',
  OUT: 'mod-pin',
  IN: 'mod-pin',
  PULL_UP: 'mod-pin',
  PULL_DOWN: 'mod-pin',
  OPEN_DRAIN: 'mod-pin',
  on: 'mod-pin',
  off: 'mod-pin',
  toggle: 'mod-pin',
  PWM: 'mod-pwm',
  duty: 'mod-pwm',
  duty_u16: 'mod-pwm',
  freq: 'mod-pwm',
  deinit: 'mod-pwm',
  ADC: 'mod-adc',
  atten: 'mod-adc',
  ATTN_11DB: 'mod-adc',
  ATTN_6DB: 'mod-adc',
  ATTN_2_5DB: 'mod-adc',
  ATTN_0DB: 'mod-adc',
  WIDTH_12BIT: 'mod-adc',
  I2C: 'mod-i2c',
  SoftI2C: 'mod-i2c',
  scan: 'mod-i2c',
  SPI: 'mod-spi',
  UART: 'mod-uart',
  Timer: 'mod-timer-irq',
  irq: 'mod-timer-irq',
  PERIODIC: 'mod-timer-irq',
  ONE_SHOT: 'mod-timer-irq',

  // Timing & system
  time: 'time-sleep',
  sleep: 'time-sleep',
  sleep_ms: 'time-sleep',
  sleep_us: 'time-sleep',
  utime: 'time-utime',
  ticks_ms: 'time-utime',
  ticks_us: 'time-utime',
  ticks_diff: 'time-utime',
  ticks_add: 'time-utime',
  gc: 'sys-gc',
  mem_free: 'sys-gc',
  mem_alloc: 'sys-gc',
  collect: 'sys-gc',
  sys: 'sys-gc',
  esp32: 'sys-gc',
  hall_sensor: 'sys-gc',
  raw_temperature: 'sys-gc',
  os: 'sys-os',
  uos: 'sys-os',
  listdir: 'sys-os',
  stat: 'sys-os',
  remove: 'sys-os',
  mkdir: 'sys-os',
  json: 'sys-json',
  ujson: 'sys-json',
  dumps: 'sys-json',
  loads: 'sys-json',
  math: 'sys-math-random',
  random: 'sys-math-random',
  sin: 'sys-math-random',
  cos: 'sys-math-random',
  sqrt: 'sys-math-random',
  randint: 'sys-math-random',
  choice: 'sys-math-random',

  // Sensors & Displays
  dht: 'lib-dht',
  DHT22: 'lib-dht',
  DHT11: 'lib-dht',
  measure: 'lib-dht',
  temperature: 'lib-dht',
  humidity: 'lib-dht',
  neopixel: 'lib-neopixel',
  NeoPixel: 'lib-neopixel',
  ssd1306: 'lib-ssd1306',
  SSD1306_I2C: 'lib-ssd1306',
  waveshare_lcd: 'lib-waveshare-lcd',
  waveshare: 'lib-waveshare-lcd',
  RLCD: 'lib-waveshare-lcd',
  SPI_LCD: 'lib-waveshare-lcd',
  QSPI_LCD: 'lib-waveshare-lcd',
  RGB_LCD: 'lib-waveshare-lcd',
  MIPI_LCD: 'lib-waveshare-lcd',
  ST7789: 'lib-waveshare-lcd',
  st7789: 'lib-waveshare-lcd',
  rlcd: 'lib-waveshare-lcd',
  qspi_lcd: 'lib-waveshare-lcd',
  rgb_lcd: 'lib-waveshare-lcd',
  mipi_dsi: 'lib-waveshare-lcd',
  RGB565: 'lib-waveshare-lcd',
  waveshare_epd: 'lib-waveshare-epd',
  epd1in54: 'lib-waveshare-epd',
  EPD: 'lib-waveshare-epd',
  EPD_1in54_V2: 'lib-waveshare-epd',
  mpu6050: 'lib-sensors-waveshare',
  MPU6050: 'lib-sensors-waveshare',
  hcsr04: 'lib-sensors-waveshare',
  HCSR04: 'lib-sensors-waveshare',
  vl53l0x: 'lib-sensors-waveshare',
  VL53L0X: 'lib-sensors-waveshare',
  Buzzer: 'lib-sensors-waveshare',
  pitch_roll: 'lib-sensors-waveshare',
  distance_cm: 'lib-sensors-waveshare',
  rotary: 'lib-sensors-waveshare',
  RotaryIRQ: 'lib-sensors-waveshare',
  keypad: 'lib-sensors-waveshare',
  Keypad4x4: 'lib-sensors-waveshare',
  gt911: 'lib-sensors-waveshare',
  GT911: 'lib-sensors-waveshare',
  bme280: 'lib-sensors-waveshare',
  BME280: 'lib-sensors-waveshare',

  // Networking
  network: 'lib-network',
  WLAN: 'lib-network',
  STA_IF: 'lib-network',
  AP_IF: 'lib-network',
  ifconfig: 'lib-network',
  isconnected: 'lib-network',
  urequests: 'lib-urequests',
  requests: 'lib-urequests',
  umqtt: 'lib-umqtt',
  MQTTClient: 'lib-umqtt',
  publish: 'lib-umqtt',
  subscribe: 'lib-umqtt',
  check_msg: 'lib-umqtt',
};

function isIdentChar(ch: string): boolean {
  return (
    (ch >= 'a' && ch <= 'z') ||
    (ch >= 'A' && ch <= 'Z') ||
    (ch >= '0' && ch <= '9') ||
    ch === '_'
  );
}

function isIdentStart(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isColInStringOrComment(lineText: string, colIdx: number): boolean {
  let quote: '"' | "'" | null = null;
  for (let i = 0; i <= colIdx && i < lineText.length; i++) {
    const ch = lineText[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) {
        if (i === colIdx) return true;
        quote = null;
      }
      if (i === colIdx) return true;
    } else {
      if (ch === '#') {
        return true;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        if (i === colIdx) return true;
      }
    }
  }
  return false;
}

export function findHoveredSyntaxEntry(
  lineText: string,
  colIdx: number
): HoveredSyntaxMatch | null {
  if (!lineText || colIdx < 0 || colIdx >= lineText.length) return null;
  if (!isIdentChar(lineText[colIdx])) return null;
  if (isColInStringOrComment(lineText, colIdx)) return null;

  let start = colIdx;
  while (start > 0 && isIdentChar(lineText[start - 1])) {
    start--;
  }
  let end = colIdx + 1;
  while (end < lineText.length && isIdentChar(lineText[end])) {
    end++;
  }

  const token = lineText.slice(start, end);
  if (!token || !isIdentStart(token[0])) return null;

  // Check dotted qualifier immediately before token, e.g. machine.Pin or time.sleep_ms
  let qualifiedName = token;
  let entryId: string | undefined;

  if (start >= 2 && lineText[start - 1] === '.') {
    let leftStart = start - 2;
    while (leftStart > 0 && isIdentChar(lineText[leftStart - 1])) {
      leftStart--;
    }
    const leftToken = lineText.slice(leftStart, start - 1);
    if (leftToken && isIdentStart(leftToken[0])) {
      const dotted = `${leftToken}.${token}`;
      if (DOTTED_SYNTAX_MAP[dotted]) {
        entryId = DOTTED_SYNTAX_MAP[dotted];
        qualifiedName = dotted;
      }
    }
  }

  if (!entryId) {
    entryId = TOKEN_SYNTAX_MAP[token];
  }

  if (!entryId) return null;
  const entry = ENTRY_BY_ID.get(entryId);
  if (!entry) return null;

  return {
    entry,
    token,
    qualifiedName,
    startCol: start,
    endCol: end,
  };
}
