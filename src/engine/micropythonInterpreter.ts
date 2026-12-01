import type {
  DebugPauseState,
  DebugVariableSnapshot,
  Esp32BoardSpec,
  Esp32State,
  HardwareInputs,
  PinMode,
  PinPull,
  PinState,
  VfsFile,
  WaveshareDisplayProtocol,
  WaveshareLcdState,
} from '../types/micropython';
import { getBoardById } from '../data/esp32Boards';
import {
  deleteVfsFile,
  findPythonModuleFile,
  normalizeVfsPath,
  readVfsFile,
} from './virtualFs';

export const OLED_WIDTH = 128;
export const OLED_HEIGHT = 64;
export const EPAPER_WIDTH = 200;
export const EPAPER_HEIGHT = 200;
export const LCD_WIDTH = 160;
export const LCD_HEIGHT = 120;

export function createInitialLcdState(
  protocol: WaveshareDisplayProtocol,
  backlight = true
): WaveshareLcdState {
  const defaultBg = protocol === 'SPI' ? 0x0b1526 : 0x090d16;
  return {
    active: false,
    protocol,
    backlight,
    rotation: 0,
    revision: 0,
    buffer: new Array(LCD_WIDTH * LCD_HEIGHT).fill(defaultBg),
  };
}

export function createInitialHardwareInputs(): HardwareInputs {
  return {
    buttonPressed: false,
    potentiometer: 2048,
    dhtTemp: 24.5,
    dhtHumidity: 52,
    pressureHpa: 1013.2,
    touch: { x: 80, y: 60, pressed: false },
    imu: { pitch: 0, roll: 0, yaw: 0 },
    distanceCm: 84.0,
    encoder: { position: 0, buttonPressed: false },
    keypadKey: null,
  };
}

export function createInitialEsp32State(): Esp32State {
  const rlcdInit: WaveshareLcdState = {
    active: false,
    protocol: 'SPI',
    backlight: false,
    rotation: 0,
    revision: 0,
    buffer: new Array(LCD_WIDTH * LCD_HEIGHT).fill(0xd0dad4),
  };
  return {
    pins: {},
    oledBuffer: new Array(OLED_WIDTH * OLED_HEIGHT).fill(0),
    oledActive: false,
    neopixels: Array.from({ length: 8 }, () => [0, 0, 0] as [number, number, number]),
    wifi: {
      active: false,
      connected: false,
      ssid: '',
      ip: '0.0.0.0',
      rssi: -48,
    },
    lastDhtRead: null,
    epaperBuffer: new Array(EPAPER_WIDTH * EPAPER_HEIGHT).fill(0),
    epaperActive: false,
    epaperRevision: 0,
    relayOn: false,
    servoAngle: 90,
    lastBmeRead: null,
    lastImuRead: null,
    lastDistanceCm: null,
    buzzer: { active: false, pin: 18, freq: 0, duty: 0 },
    httpLog: [],
    mqttLog: [],
    mqttSubscribed: [],
    rlcd: rlcdInit,
    lcds: {
      spi: createInitialLcdState('SPI', true),
      qspi: createInitialLcdState('QSPI', true),
      rgb: createInitialLcdState('RGB', true),
      mipi: createInitialLcdState('MIPI', true),
    },
    memFree: 111168,
  };
}

// Compact 5x7 ASCII bitmap font (32..126) encoded as 5 columns of 7 bits
const FONT_5X7: Record<string, number[]> = {
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00],
  '!': [0x00, 0x00, 0x5f, 0x00, 0x00],
  '"': [0x00, 0x07, 0x00, 0x07, 0x00],
  '#': [0x14, 0x7f, 0x14, 0x7f, 0x14],
  '$': [0x24, 0x2a, 0x7f, 0x2a, 0x12],
  '%': [0x23, 0x13, 0x08, 0x64, 0x62],
  '&': [0x36, 0x49, 0x55, 0x22, 0x50],
  "'": [0x00, 0x05, 0x03, 0x00, 0x00],
  '(': [0x00, 0x1c, 0x22, 0x41, 0x00],
  ')': [0x00, 0x41, 0x22, 0x1c, 0x00],
  '*': [0x14, 0x08, 0x3e, 0x08, 0x14],
  '+': [0x08, 0x08, 0x3e, 0x08, 0x08],
  ',': [0x00, 0x50, 0x30, 0x00, 0x00],
  '-': [0x08, 0x08, 0x08, 0x08, 0x08],
  '.': [0x00, 0x60, 0x60, 0x00, 0x00],
  '/': [0x20, 0x10, 0x08, 0x04, 0x02],
  '0': [0x3e, 0x51, 0x49, 0x45, 0x3e],
  '1': [0x00, 0x42, 0x7f, 0x40, 0x00],
  '2': [0x42, 0x61, 0x51, 0x49, 0x46],
  '3': [0x21, 0x41, 0x45, 0x4b, 0x31],
  '4': [0x18, 0x14, 0x12, 0x7f, 0x10],
  '5': [0x27, 0x45, 0x45, 0x45, 0x39],
  '6': [0x3c, 0x4a, 0x49, 0x49, 0x30],
  '7': [0x01, 0x71, 0x09, 0x05, 0x03],
  '8': [0x36, 0x49, 0x49, 0x49, 0x36],
  '9': [0x06, 0x49, 0x49, 0x29, 0x1e],
  ':': [0x00, 0x36, 0x36, 0x00, 0x00],
  ';': [0x00, 0x56, 0x36, 0x00, 0x00],
  '<': [0x08, 0x14, 0x22, 0x41, 0x00],
  '=': [0x14, 0x14, 0x14, 0x14, 0x14],
  '>': [0x00, 0x41, 0x22, 0x14, 0x08],
  '?': [0x02, 0x01, 0x51, 0x09, 0x06],
  '@': [0x32, 0x49, 0x79, 0x41, 0x3e],
  A: [0x7e, 0x11, 0x11, 0x11, 0x7e],
  B: [0x7f, 0x49, 0x49, 0x49, 0x36],
  C: [0x3e, 0x41, 0x41, 0x41, 0x22],
  D: [0x7f, 0x41, 0x41, 0x22, 0x1c],
  E: [0x7f, 0x49, 0x49, 0x49, 0x41],
  F: [0x7f, 0x09, 0x09, 0x09, 0x01],
  G: [0x3e, 0x41, 0x49, 0x49, 0x7a],
  H: [0x7f, 0x08, 0x08, 0x08, 0x7f],
  I: [0x00, 0x41, 0x7f, 0x41, 0x00],
  J: [0x20, 0x40, 0x41, 0x3f, 0x01],
  K: [0x7f, 0x08, 0x14, 0x22, 0x41],
  L: [0x7f, 0x40, 0x40, 0x40, 0x40],
  M: [0x7f, 0x02, 0x0c, 0x02, 0x7f],
  N: [0x7f, 0x04, 0x08, 0x10, 0x7f],
  O: [0x3e, 0x41, 0x41, 0x41, 0x3e],
  P: [0x7f, 0x09, 0x09, 0x09, 0x06],
  Q: [0x3e, 0x41, 0x51, 0x21, 0x5e],
  R: [0x7f, 0x09, 0x19, 0x29, 0x46],
  S: [0x46, 0x49, 0x49, 0x49, 0x31],
  T: [0x01, 0x01, 0x7f, 0x01, 0x01],
  U: [0x3f, 0x40, 0x40, 0x40, 0x3f],
  V: [0x1f, 0x20, 0x40, 0x20, 0x1f],
  W: [0x3f, 0x40, 0x38, 0x40, 0x3f],
  X: [0x63, 0x14, 0x08, 0x14, 0x63],
  Y: [0x07, 0x08, 0x70, 0x08, 0x07],
  Z: [0x61, 0x51, 0x49, 0x45, 0x43],
  '[': [0x00, 0x7f, 0x41, 0x41, 0x00],
  '\\': [0x02, 0x04, 0x08, 0x10, 0x20],
  ']': [0x00, 0x41, 0x41, 0x7f, 0x00],
  '^': [0x04, 0x02, 0x01, 0x02, 0x04],
  _: [0x40, 0x40, 0x40, 0x40, 0x40],
  a: [0x20, 0x54, 0x54, 0x54, 0x78],
  b: [0x7f, 0x48, 0x44, 0x44, 0x38],
  c: [0x38, 0x44, 0x44, 0x44, 0x20],
  d: [0x38, 0x44, 0x44, 0x48, 0x7f],
  e: [0x38, 0x54, 0x54, 0x54, 0x18],
  f: [0x08, 0x7e, 0x09, 0x01, 0x02],
  g: [0x0c, 0x52, 0x52, 0x52, 0x3e],
  h: [0x7f, 0x08, 0x04, 0x04, 0x78],
  i: [0x00, 0x44, 0x7d, 0x40, 0x00],
  j: [0x20, 0x40, 0x44, 0x3d, 0x00],
  k: [0x7f, 0x10, 0x28, 0x44, 0x00],
  l: [0x00, 0x41, 0x7f, 0x40, 0x00],
  m: [0x7c, 0x04, 0x18, 0x04, 0x78],
  n: [0x7c, 0x08, 0x04, 0x04, 0x78],
  o: [0x38, 0x44, 0x44, 0x44, 0x38],
  p: [0x7c, 0x14, 0x14, 0x14, 0x08],
  q: [0x08, 0x14, 0x14, 0x18, 0x7c],
  r: [0x7c, 0x08, 0x04, 0x04, 0x08],
  s: [0x48, 0x54, 0x54, 0x54, 0x20],
  t: [0x04, 0x3f, 0x44, 0x40, 0x20],
  u: [0x3c, 0x40, 0x40, 0x20, 0x7c],
  v: [0x1c, 0x20, 0x40, 0x20, 0x1c],
  w: [0x3c, 0x40, 0x30, 0x40, 0x3c],
  x: [0x44, 0x28, 0x10, 0x28, 0x44],
  y: [0x0c, 0x50, 0x50, 0x50, 0x3c],
  z: [0x44, 0x64, 0x54, 0x4c, 0x44],
  '{': [0x00, 0x08, 0x36, 0x41, 0x00],
  '|': [0x00, 0x00, 0x7f, 0x00, 0x00],
  '}': [0x00, 0x41, 0x36, 0x08, 0x00],
  '~': [0x08, 0x04, 0x08, 0x10, 0x08],
  '°': [0x00, 0x06, 0x09, 0x06, 0x00],
};

class PySignal extends Error {
  kind: 'return' | 'break' | 'continue';
  value?: unknown;
  constructor(kind: 'return' | 'break' | 'continue', value?: unknown) {
    super(kind);
    this.kind = kind;
    this.value = value;
  }
}

export class PyRuntimeError extends Error {
  lineNumber?: number;
  constructor(message: string, lineNumber?: number) {
    super(lineNumber ? `Line ${lineNumber}: ${message}` : message);
    this.lineNumber = lineNumber;
  }
}

interface PyTuple {
  __type: 'tuple';
  items: unknown[];
}

interface PyKwargs {
  __kwargs: true;
  values: Record<string, unknown>;
}

interface PyObjectInstance {
  __class: string;
  props: Record<string, unknown>;
  methods: Record<string, (...args: unknown[]) => unknown | Promise<unknown>>;
  getItem?: (idx: unknown) => unknown;
  setItem?: (idx: unknown, val: unknown) => void;
}

function isTuple(v: unknown): v is PyTuple {
  return typeof v === 'object' && v !== null && (v as PyTuple).__type === 'tuple';
}

function isKwargs(v: unknown): v is PyKwargs {
  return typeof v === 'object' && v !== null && (v as PyKwargs).__kwargs === true;
}

function isPyObject(v: unknown): v is PyObjectInstance {
  return typeof v === 'object' && v !== null && typeof (v as PyObjectInstance).__class === 'string';
}

function makeTuple(items: unknown[]): PyTuple {
  return { __type: 'tuple', items };
}

function unpackArgs(rawArgs: unknown[]): { positional: unknown[]; kwargs: Record<string, unknown> } {
  const positional: unknown[] = [];
  const kwargs: Record<string, unknown> = {};
  for (const a of rawArgs) {
    if (isKwargs(a)) {
      Object.assign(kwargs, a.values);
    } else {
      positional.push(a);
    }
  }
  return { positional, kwargs };
}

export function formatPyValue(val: unknown, repr = false): string {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  if (typeof val === 'number') return Number.isInteger(val) ? String(val) : String(val);
  if (typeof val === 'string') return repr ? `'${val}'` : val;
  if (isTuple(val)) {
    const inner = val.items.map((i) => formatPyValue(i, true)).join(', ');
    return val.items.length === 1 ? `(${inner},)` : `(${inner})`;
  }
  if (Array.isArray(val)) {
    return `[${val.map((i) => formatPyValue(i, true)).join(', ')}]`;
  }
  if (isPyObject(val)) {
    return `<${val.__class} object>`;
  }
  if (typeof val === 'function') {
    return `<function>`;
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).map(
      ([k, v]) => `'${k}': ${formatPyValue(v, true)}`
    );
    return `{${entries.join(', ')}}`;
  }
  return String(val);
}

function isTruthy(val: unknown): boolean {
  if (val === null || val === undefined || val === false || val === 0 || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  if (isTuple(val)) return val.items.length > 0;
  if (typeof val === 'object' && !isPyObject(val)) return Object.keys(val as object).length > 0;
  return true;
}

function pyEquals(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, idx) => pyEquals(v, b[idx]));
  }
  if (isTuple(a) && isTuple(b)) {
    return a.items.length === b.items.length && a.items.every((v, idx) => pyEquals(v, b.items[idx]));
  }
  return false;
}

// Tokenizer for Python expressions & statements
type TokType = 'num' | 'str' | 'fstr' | 'id' | 'op' | 'punc';
interface Token {
  type: TokType;
  value: string;
}

function tokenizeExpr(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const twoCharOps = new Set(['==', '!=', '<=', '>=', '//', '**', '<<', '>>', '+=', '-=', '*=', '/=', '%=']);
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '#') break;

    // f-string
    if ((ch === 'f' || ch === 'F') && (src[i + 1] === '"' || src[i + 1] === "'")) {
      const quote = src[i + 1];
      i += 2;
      let str = '';
      while (i < src.length && src[i] !== quote) {
        if (src[i] === '\\' && i + 1 < src.length) {
          const next = src[i + 1];
          str += next === 'n' ? '\n' : next === 't' ? '\t' : next;
          i += 2;
        } else {
          str += src[i++];
        }
      }
      i++;
      tokens.push({ type: 'fstr', value: str });
      continue;
    }

    // String literal
    if (ch === '"' || ch === "'") {
      const triple = src.slice(i, i + 3) === ch.repeat(3);
      const quote = ch;
      i += triple ? 3 : 1;
      let str = '';
      while (i < src.length) {
        if (triple && src.slice(i, i + 3) === quote.repeat(3)) {
          i += 3;
          break;
        }
        if (!triple && src[i] === quote) {
          i++;
          break;
        }
        if (src[i] === '\\' && i + 1 < src.length) {
          const next = src[i + 1];
          str += next === 'n' ? '\n' : next === 't' ? '\t' : next;
          i += 2;
        } else {
          str += src[i++];
        }
      }
      tokens.push({ type: 'str', value: str });
      continue;
    }

    // Number (hex, bin, float, int)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      let numStr = '';
      if (src.slice(i, i + 2).toLowerCase() === '0x') {
        numStr = src.slice(i, i + 2);
        i += 2;
        while (i < src.length && /[0-9a-fA-F_]/.test(src[i])) numStr += src[i++];
      } else if (src.slice(i, i + 2).toLowerCase() === '0b') {
        numStr = src.slice(i, i + 2);
        i += 2;
        while (i < src.length && /[01_]/.test(src[i])) numStr += src[i++];
      } else {
        while (i < src.length && /[0-9._]/.test(src[i])) numStr += src[i++];
      }
      tokens.push({ type: 'num', value: numStr.replace(/_/g, '') });
      continue;
    }

    // Identifier / keyword
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < src.length && /[a-zA-Z0-9_]/.test(src[i])) id += src[i++];
      if (id === 'and' || id === 'or' || id === 'not' || id === 'in' || id === 'is') {
        tokens.push({ type: 'op', value: id });
      } else {
        tokens.push({ type: 'id', value: id });
      }
      continue;
    }

    // Two char ops
    const two = src.slice(i, i + 2);
    if (twoCharOps.has(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('+-*/%<>=!&|^~'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if ('()[]{},:.;'.includes(ch)) {
      tokens.push({ type: 'punc', value: ch });
      i++;
      continue;
    }

    throw new PyRuntimeError(`Unexpected character '${ch}'`);
  }
  return tokens;
}

// Strip comments from a line safely outside quotes
function stripCommentsAndTrailing(line: string): string {
  let inQuote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === inQuote) inQuote = null;
    } else {
      if (ch === '"' || ch === "'") inQuote = ch;
      else if (ch === '#') return line.slice(0, i).trimEnd();
    }
  }
  return line.trimEnd();
}

interface ParsedLine {
  lineNumber: number;
  indent: number;
  text: string;
}

function preprocessLines(code: string): ParsedLine[] {
  const rawLines = code.split(/\r?\n/);
  const result: ParsedLine[] = [];
  let buffer = '';
  let bufferLine = 1;
  let bufferIndent = 0;
  let bracketDepth = 0;

  const countBrackets = (s: string) => {
    let inQ: string | null = null;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQ) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === inQ) inQ = null;
      } else {
        if (ch === '"' || ch === "'") inQ = ch;
        else if (ch === '(' || ch === '[' || ch === '{') bracketDepth++;
        else if (ch === ')' || ch === ']' || ch === '}') bracketDepth = Math.max(0, bracketDepth - 1);
      }
    }
  };

  for (let idx = 0; idx < rawLines.length; idx++) {
    const raw = rawLines[idx];
    const clean = stripCommentsAndTrailing(raw);
    if (!clean.trim() && bracketDepth === 0) continue;

    if (buffer === '') {
      const match = clean.match(/^(\s*)(.*)$/);
      const indentStr = match ? match[1].replace(/\t/g, '    ') : '';
      bufferIndent = indentStr.length;
      bufferLine = idx + 1;
      buffer = match ? match[2] : clean.trim();
    } else {
      buffer += ' ' + clean.trim();
    }
    countBrackets(clean);

    if (bracketDepth === 0 && buffer.trim() !== '') {
      result.push({ lineNumber: bufferLine, indent: bufferIndent, text: buffer.trim() });
      buffer = '';
    }
  }
  if (buffer.trim() !== '') {
    result.push({ lineNumber: bufferLine, indent: bufferIndent, text: buffer.trim() });
  }
  return result;
}

export type DebugResumeAction = 'step' | 'continue' | 'stop';

export interface ExecutionOptions {
  getInputs: () => HardwareInputs;
  onStateChange: (state: Esp32State) => void;
  onPrint: (text: string) => void;
  shouldStop: () => boolean;
  initialState?: Esp32State;
  boardSpec?: Esp32BoardSpec;
  startPaused?: boolean;
  getBreakpoints?: () => Set<number>;
  onDebugPause?: (info: DebugPauseState) => Promise<DebugResumeAction>;
  onDebugResume?: () => void;
  getVfsFiles?: () => VfsFile[];
  onVfsWrite?: (path: string, content: string, append?: boolean) => void;
  onVfsDelete?: (path: string) => void;
  consumeMqttInbox?: () => Array<{ topic: string; payload: string }>;
}

const BUILTIN_GLOBAL_KEYS = new Set([
  'True',
  'False',
  'None',
  'print',
  'range',
  'len',
  'int',
  'float',
  'str',
  'bool',
  'list',
  'tuple',
  'abs',
  'round',
  'min',
  'max',
  'sum',
  'enumerate',
  'zip',
  'sorted',
  'hex',
  'bin',
  'ord',
  'chr',
  'type',
  'Pin',
  'PWM',
  'ADC',
  'I2C',
]);

export class MicroPythonEngine {
  private state: Esp32State;
  private getInputs: () => HardwareInputs;
  private onStateChange: (state: Esp32State) => void;
  private onPrint: (text: string) => void;
  private shouldStop: () => boolean;
  private boardSpec: Esp32BoardSpec;
  private bootTime = Date.now();
  private globals: Record<string, unknown> = {};
  private loopTickCounter = 0;
  private debugStepPending = false;
  private getBreakpoints?: () => Set<number>;
  private onDebugPause?: (info: DebugPauseState) => Promise<DebugResumeAction>;
  private onDebugResume?: () => void;
  private getVfsFiles?: () => VfsFile[];
  private onVfsWrite?: (path: string, content: string, append?: boolean) => void;
  private onVfsDelete?: (path: string) => void;
  private consumeMqttInbox?: () => Array<{ topic: string; payload: string }>;
  private moduleCache: Record<string, Record<string, unknown>> = {};
  private localVfsMem: VfsFile[] = [];
  private callStack: string[] = ['<module>'];

  constructor(opts: ExecutionOptions) {
    this.state = opts.initialState ?? createInitialEsp32State();
    this.getInputs = opts.getInputs;
    this.onStateChange = opts.onStateChange;
    this.onPrint = opts.onPrint;
    this.shouldStop = opts.shouldStop;
    this.boardSpec = opts.boardSpec ?? getBoardById('esp32');
    this.debugStepPending = Boolean(opts.startPaused);
    this.getBreakpoints = opts.getBreakpoints;
    this.onDebugPause = opts.onDebugPause;
    this.onDebugResume = opts.onDebugResume;
    this.getVfsFiles = opts.getVfsFiles;
    this.onVfsWrite = opts.onVfsWrite;
    this.onVfsDelete = opts.onVfsDelete;
    this.consumeMqttInbox = opts.consumeMqttInbox;
    this.initBuiltins();
  }

  public getState(): Esp32State {
    return this.state;
  }

  private emitState() {
    this.onStateChange({
      ...this.state,
      pins: { ...this.state.pins },
      oledBuffer: [...this.state.oledBuffer],
      neopixels: this.state.neopixels.map((c) => [...c] as [number, number, number]),
      wifi: { ...this.state.wifi },
      epaperBuffer: this.state.epaperBuffer,
      buzzer: { ...this.state.buzzer },
      httpLog: [...this.state.httpLog],
      mqttLog: [...this.state.mqttLog],
      mqttSubscribed: [...this.state.mqttSubscribed],
      rlcd: { ...this.state.rlcd },
      lcds: {
        spi: { ...this.state.lcds.spi },
        qspi: { ...this.state.lcds.qspi },
        rgb: { ...this.state.lcds.rgb },
        mipi: { ...this.state.lcds.mipi },
      },
    });
  }

  private ensurePin(num: number): PinState {
    if (!this.state.pins[num]) {
      this.state.pins[num] = {
        pin: num,
        mode: 'UNSET',
        pull: 'NONE',
        value: 0,
        pwmFreq: 0,
        pwmDuty: 0,
      };
    }
    return this.state.pins[num];
  }

  private syncPeripheralFromPin(pinNum: number, pinState: PinState) {
    if (pinNum === 16 && pinState.mode === 'OUT') {
      this.state.relayOn = pinState.value > 0;
    }
    if (pinNum === 17 && pinState.mode === 'PWM') {
      // Standard 50Hz hobby servo duty range: ~26 (0.5ms / 0 deg) .. ~128 (2.5ms / 180 deg) on 10-bit
      const norm = Math.max(0, Math.min(1, (pinState.pwmDuty - 26) / (128 - 26)));
      this.state.servoAngle = Math.round(norm * 180);
    }
    // Piezo buzzer tracking on PWM pins (excluding servo 50Hz pin 17 unless tuned as audible tone)
    if (pinState.mode === 'PWM') {
      const audible = pinNum !== 17 && pinState.pwmFreq >= 60 && pinState.pwmDuty > 0;
      if (audible) {
        this.state.buzzer = {
          active: true,
          pin: pinNum,
          freq: pinState.pwmFreq,
          duty: pinState.pwmDuty,
        };
      } else if (this.state.buzzer.pin === pinNum) {
        this.state.buzzer = { active: false, pin: pinNum, freq: pinState.pwmFreq, duty: 0 };
      }
    } else if (this.state.buzzer.pin === pinNum && this.state.buzzer.active) {
      this.state.buzzer = { active: false, pin: pinNum, freq: 0, duty: 0 };
    }
  }

  private createPinObject(pinArg: unknown, modeArg?: unknown, pullArg?: unknown, valueArg?: unknown): PyObjectInstance {
    const pinNum = Number(pinArg);
    if (Number.isNaN(pinNum)) throw new PyRuntimeError(`Invalid Pin number: ${formatPyValue(pinArg)}`);
    const pinState = this.ensurePin(pinNum);

    if (modeArg !== undefined) {
      pinState.mode = String(modeArg) as PinMode;
    }
    if (pullArg !== undefined && pullArg !== null) {
      pinState.pull = String(pullArg) as PinPull;
    }
    if (valueArg !== undefined) {
      pinState.value = Number(valueArg) ? 1 : 0;
    } else if (pinState.mode === 'IN' && pinState.pull === 'PULL_UP') {
      pinState.value = 1;
    }
    this.syncPeripheralFromPin(pinNum, pinState);
    this.emitState();

    const readCurrentPinValue = (): number => {
      const inputs = this.getInputs();
      if ((pinNum === 14 || pinNum === this.boardSpec.buttonPin) && pinState.mode === 'IN') {
        if (pinState.pull === 'PULL_UP') {
          return inputs.buttonPressed ? 0 : 1;
        }
        return inputs.buttonPressed ? 1 : 0;
      }
      return pinState.value;
    };

    return {
      __class: 'Pin',
      props: { id: pinNum },
      methods: {
        value: (...args: unknown[]) => {
          const { positional } = unpackArgs(args);
          if (positional.length === 0) {
            const v = readCurrentPinValue();
            pinState.value = v;
            return v;
          }
          pinState.value = isTruthy(positional[0]) ? 1 : 0;
          this.syncPeripheralFromPin(pinNum, pinState);
          this.emitState();
          return null;
        },
        on: () => {
          pinState.value = 1;
          this.syncPeripheralFromPin(pinNum, pinState);
          this.emitState();
          return null;
        },
        off: () => {
          pinState.value = 0;
          this.syncPeripheralFromPin(pinNum, pinState);
          this.emitState();
          return null;
        },
        toggle: () => {
          pinState.value = pinState.value ? 0 : 1;
          this.syncPeripheralFromPin(pinNum, pinState);
          this.emitState();
          return null;
        },
        init: (...args: unknown[]) => {
          const { positional, kwargs } = unpackArgs(args);
          if (positional[0] !== undefined) pinState.mode = String(positional[0]) as PinMode;
          if (kwargs.mode !== undefined) pinState.mode = String(kwargs.mode) as PinMode;
          if (positional[1] !== undefined) pinState.pull = String(positional[1]) as PinPull;
          if (kwargs.pull !== undefined) pinState.pull = String(kwargs.pull) as PinPull;
          this.emitState();
          return null;
        },
      },
    };
  }

  private getModule(name: string): Record<string, unknown> {
    if (name === 'machine') {
      const PinCtor = Object.assign(
        (...args: unknown[]) => {
          const { positional, kwargs } = unpackArgs(args);
          return this.createPinObject(
            positional[0],
            kwargs.mode ?? positional[1],
            kwargs.pull ?? positional[2],
            kwargs.value ?? positional[3]
          );
        },
        {
          OUT: 'OUT',
          IN: 'IN',
          PULL_UP: 'PULL_UP',
          PULL_DOWN: 'PULL_DOWN',
        }
      );

      const PWMCtor = (...args: unknown[]): PyObjectInstance => {
        const { positional, kwargs } = unpackArgs(args);
        const pinObj = positional[0];
        const pinNum = isPyObject(pinObj) && pinObj.__class === 'Pin' ? Number(pinObj.props.id) : Number(pinObj);
        const pinState = this.ensurePin(pinNum);
        pinState.mode = 'PWM';
        pinState.pwmFreq = Number(kwargs.freq ?? positional[1] ?? 5000);
        pinState.pwmDuty = Number(kwargs.duty ?? positional[2] ?? 512);
        pinState.value = Math.max(0, Math.min(1, pinState.pwmDuty / 1023));
        this.syncPeripheralFromPin(pinNum, pinState);
        this.emitState();

        return {
          __class: 'PWM',
          props: { pin: pinNum },
          methods: {
            freq: (...a: unknown[]) => {
              const { positional: p } = unpackArgs(a);
              if (p.length === 0) return pinState.pwmFreq;
              pinState.pwmFreq = Number(p[0]);
              this.syncPeripheralFromPin(pinNum, pinState);
              this.emitState();
              return null;
            },
            duty: (...a: unknown[]) => {
              const { positional: p } = unpackArgs(a);
              if (p.length === 0) return pinState.pwmDuty;
              pinState.pwmDuty = Math.max(0, Math.min(1023, Math.round(Number(p[0]))));
              pinState.value = pinState.pwmDuty / 1023;
              this.syncPeripheralFromPin(pinNum, pinState);
              this.emitState();
              return null;
            },
            duty_u16: (...a: unknown[]) => {
              const { positional: p } = unpackArgs(a);
              if (p.length === 0) return Math.round((pinState.pwmDuty / 1023) * 65535);
              const u16 = Math.max(0, Math.min(65535, Number(p[0])));
              pinState.pwmDuty = Math.round((u16 / 65535) * 1023);
              pinState.value = u16 / 65535;
              this.syncPeripheralFromPin(pinNum, pinState);
              this.emitState();
              return null;
            },
            deinit: () => {
              pinState.mode = 'UNSET';
              pinState.pwmDuty = 0;
              pinState.value = 0;
              this.syncPeripheralFromPin(pinNum, pinState);
              this.emitState();
              return null;
            },
          },
        };
      };

      const ADCCtor = Object.assign(
        (...args: unknown[]): PyObjectInstance => {
          const { positional } = unpackArgs(args);
          const pinObj = positional[0];
          const pinNum = isPyObject(pinObj) && pinObj.__class === 'Pin' ? Number(pinObj.props.id) : Number(pinObj);
          const pinState = this.ensurePin(pinNum);
          pinState.mode = 'ADC';
          let atten = 3;
          this.emitState();

          const readAdc12 = () => {
            const inputs = this.getInputs();
            if (pinNum === 34 || pinNum === this.boardSpec.adcPin) {
              return Math.round(inputs.potentiometer);
            }
            if (pinNum === 35) return Math.round(inputs.potentiometer * 0.72);
            return Math.round(inputs.potentiometer * 0.5);
          };

          return {
            __class: 'ADC',
            props: { pin: pinNum, atten },
            methods: {
              read: () => {
                const raw = readAdc12();
                pinState.value = raw / 4095;
                this.emitState();
                return raw;
              },
              read_u16: () => {
                const raw = readAdc12();
                pinState.value = raw / 4095;
                this.emitState();
                return Math.round((raw / 4095) * 65535);
              },
              read_uv: () => {
                const raw = readAdc12();
                return Math.round((raw / 4095) * 3300000);
              },
              atten: (val: unknown) => {
                atten = Number(val);
                return null;
              },
              width: () => null,
            },
          };
        },
        {
          ATTN_0DB: 0,
          ATTN_2_5DB: 1,
          ATTN_6DB: 2,
          ATTN_11DB: 3,
          WIDTH_12BIT: 3,
        }
      );

      const I2CCtor = (...args: unknown[]): PyObjectInstance => {
        const { positional, kwargs } = unpackArgs(args);
        const sclObj = kwargs.scl ?? positional[1];
        const sdaObj = kwargs.sda ?? positional[2];
        const sclPin = isPyObject(sclObj) ? Number(sclObj.props.id) : Number(sclObj ?? 22);
        const sdaPin = isPyObject(sdaObj) ? Number(sdaObj.props.id) : Number(sdaObj ?? 21);
        this.ensurePin(sclPin).mode = 'I2C';
        this.ensurePin(sdaPin).mode = 'I2C';
        this.emitState();

        return {
          __class: 'I2C',
          props: { scl: sclPin, sda: sdaPin },
          methods: {
            scan: () => [0x29, 0x3c, 0x5d, 0x68, 0x76], // VL53L0X, SSD1306, GT911 Touch, MPU6050, BME280
            writeto: () => 1,
            readfrom: (_addr: unknown, n: unknown) => new Array(Number(n) || 1).fill(0),
          },
        };
      };

      const SoftI2CCtor = (...args: unknown[]) => I2CCtor(0, ...args);

      const SPICtor = (...args: unknown[]): PyObjectInstance => {
        const { positional, kwargs } = unpackArgs(args);
        const sckPin = isPyObject(kwargs.sck) ? Number(kwargs.sck.props.id) : Number(kwargs.sck ?? 18);
        const mosiPin = isPyObject(kwargs.mosi) ? Number(kwargs.mosi.props.id) : Number(kwargs.mosi ?? 23);
        this.ensurePin(sckPin).mode = 'OUT';
        this.ensurePin(mosiPin).mode = 'OUT';
        this.emitState();
        return {
          __class: 'SPI',
          props: { id: positional[0] ?? 1, sck: sckPin, mosi: mosiPin },
          methods: {
            init: () => null,
            write: () => null,
            read: (n: unknown) => new Array(Number(n) || 1).fill(0),
            deinit: () => null,
          },
        };
      };

      return {
        Pin: PinCtor,
        PWM: PWMCtor,
        ADC: ADCCtor,
        I2C: I2CCtor,
        SoftI2C: SoftI2CCtor,
        SPI: SPICtor,
        freq: () => this.boardSpec.maxFreqMhz * 1_000_000,
        unique_id: () => `${this.boardSpec.id}-7c9ebd4a10f2`,
        reset: () => {
          this.state = createInitialEsp32State();
          this.emitState();
          return null;
        },
      };
    }

    if (name === 'time' || name === 'utime') {
      return {
        sleep: async (sec: unknown) => {
          const ms = Math.max(0, Math.min(Number(sec) * 1000, 10000));
          await this.sleepInterruptible(ms);
          return null;
        },
        sleep_ms: async (msVal: unknown) => {
          const ms = Math.max(0, Math.min(Number(msVal), 10000));
          await this.sleepInterruptible(ms);
          return null;
        },
        sleep_us: async (usVal: unknown) => {
          const ms = Math.max(1, Math.min(Number(usVal) / 1000, 100));
          await this.sleepInterruptible(ms);
          return null;
        },
        ticks_ms: () => Date.now() - this.bootTime,
        ticks_us: () => (Date.now() - this.bootTime) * 1000,
        ticks_diff: (a: unknown, b: unknown) => Number(a) - Number(b),
        ticks_add: (a: unknown, b: unknown) => Number(a) + Number(b),
        time: () => Math.floor(Date.now() / 1000),
      };
    }

    if (name === 'dht') {
      const DHT22Ctor = (...args: unknown[]): PyObjectInstance => {
        const { positional } = unpackArgs(args);
        const pinObj = positional[0];
        const pinNum = isPyObject(pinObj) ? Number(pinObj.props.id) : Number(pinObj ?? 4);
        const pinState = this.ensurePin(pinNum);
        pinState.mode = 'IN';
        let temp = this.getInputs().dhtTemp;
        let hum = this.getInputs().dhtHumidity;

        return {
          __class: 'DHT22',
          props: { pin: pinNum },
          methods: {
            measure: () => {
              const inputs = this.getInputs();
              temp = inputs.dhtTemp;
              hum = inputs.dhtHumidity;
              this.state.lastDhtRead = { temp, humidity: hum };
              this.emitState();
              return null;
            },
            temperature: () => temp,
            humidity: () => hum,
          },
        };
      };
      return { DHT22: DHT22Ctor, DHT11: DHT22Ctor };
    }

    if (name === 'neopixel') {
      const NeoPixelCtor = (...args: unknown[]): PyObjectInstance => {
        const { positional } = unpackArgs(args);
        const pinObj = positional[0];
        const count = Math.max(1, Math.min(8, Number(positional[1] ?? 8)));
        const pinNum = isPyObject(pinObj) ? Number(pinObj.props.id) : Number(pinObj ?? 13);
        this.ensurePin(pinNum).mode = 'OUT';
        const staged: [number, number, number][] = Array.from({ length: count }, () => [0, 0, 0]);
        this.emitState();

        return {
          __class: 'NeoPixel',
          props: { n: count, pin: pinNum },
          getItem: (idx: unknown) => {
            const i = Number(idx);
            const c = staged[i] ?? [0, 0, 0];
            return makeTuple(c);
          },
          setItem: (idx: unknown, val: unknown) => {
            const i = Number(idx);
            if (i < 0 || i >= count) return;
            const items = isTuple(val) ? val.items : Array.isArray(val) ? val : [0, 0, 0];
            staged[i] = [
              Math.max(0, Math.min(255, Number(items[0] ?? 0))),
              Math.max(0, Math.min(255, Number(items[1] ?? 0))),
              Math.max(0, Math.min(255, Number(items[2] ?? 0))),
            ];
          },
          methods: {
            fill: (val: unknown) => {
              const items = isTuple(val) ? val.items : Array.isArray(val) ? val : [0, 0, 0];
              const rgb: [number, number, number] = [
                Math.max(0, Math.min(255, Number(items[0] ?? 0))),
                Math.max(0, Math.min(255, Number(items[1] ?? 0))),
                Math.max(0, Math.min(255, Number(items[2] ?? 0))),
              ];
              for (let i = 0; i < count; i++) staged[i] = [...rgb];
              return null;
            },
            write: () => {
              for (let i = 0; i < 8; i++) {
                this.state.neopixels[i] = i < count ? [...staged[i]] : [0, 0, 0];
              }
              this.emitState();
              return null;
            },
          },
        };
      };
      return { NeoPixel: NeoPixelCtor };
    }

    if (name === 'ssd1306') {
      const SSD1306Ctor = (...args: unknown[]): PyObjectInstance => {
        const { positional } = unpackArgs(args);
        const width = Number(positional[0] ?? OLED_WIDTH);
        const height = Number(positional[1] ?? OLED_HEIGHT);
        const working = new Array(OLED_WIDTH * OLED_HEIGHT).fill(0);
        this.state.oledActive = true;
        this.emitState();

        const setPixel = (x: number, y: number, col = 1) => {
          const xi = Math.round(x);
          const yi = Math.round(y);
          if (xi >= 0 && xi < OLED_WIDTH && yi >= 0 && yi < OLED_HEIGHT) {
            working[yi * OLED_WIDTH + xi] = col ? 1 : 0;
          }
        };

        return {
          __class: 'SSD1306_I2C',
          props: { width, height },
          methods: {
            fill: (col: unknown) => {
              working.fill(isTruthy(col) ? 1 : 0);
              return null;
            },
            pixel: (x: unknown, y: unknown, col = 1) => {
              setPixel(Number(x), Number(y), isTruthy(col) ? 1 : 0);
              return null;
            },
            hline: (x: unknown, y: unknown, w: unknown, col = 1) => {
              const x0 = Number(x);
              const y0 = Number(y);
              const ww = Number(w);
              for (let dx = 0; dx < ww; dx++) setPixel(x0 + dx, y0, isTruthy(col) ? 1 : 0);
              return null;
            },
            vline: (x: unknown, y: unknown, h: unknown, col = 1) => {
              const x0 = Number(x);
              const y0 = Number(y);
              const hh = Number(h);
              for (let dy = 0; dy < hh; dy++) setPixel(x0, y0 + dy, isTruthy(col) ? 1 : 0);
              return null;
            },
            rect: (x: unknown, y: unknown, w: unknown, h: unknown, col = 1) => {
              const x0 = Number(x);
              const y0 = Number(y);
              const ww = Number(w);
              const hh = Number(h);
              const c = isTruthy(col) ? 1 : 0;
              for (let dx = 0; dx < ww; dx++) {
                setPixel(x0 + dx, y0, c);
                setPixel(x0 + dx, y0 + hh - 1, c);
              }
              for (let dy = 0; dy < hh; dy++) {
                setPixel(x0, y0 + dy, c);
                setPixel(x0 + ww - 1, y0 + dy, c);
              }
              return null;
            },
            fill_rect: (x: unknown, y: unknown, w: unknown, h: unknown, col = 1) => {
              const x0 = Number(x);
              const y0 = Number(y);
              const ww = Number(w);
              const hh = Number(h);
              const c = isTruthy(col) ? 1 : 0;
              for (let dy = 0; dy < hh; dy++) {
                for (let dx = 0; dx < ww; dx++) setPixel(x0 + dx, y0 + dy, c);
              }
              return null;
            },
            text: (txt: unknown, x: unknown, y: unknown, col = 1) => {
              const str = String(txt);
              let cx = Number(x);
              const cy = Number(y);
              const c = isTruthy(col) ? 1 : 0;
              for (const ch of str) {
                const glyph = FONT_5X7[ch] ?? FONT_5X7[' '];
                for (let colIdx = 0; colIdx < 5; colIdx++) {
                  const bits = glyph[colIdx];
                  for (let rowIdx = 0; rowIdx < 7; rowIdx++) {
                    if ((bits >> rowIdx) & 1) {
                      setPixel(cx + colIdx, cy + rowIdx, c);
                    }
                  }
                }
                cx += 8;
              }
              return null;
            },
            show: () => {
              this.state.oledActive = true;
              this.state.oledBuffer = [...working];
              this.emitState();
              return null;
            },
          },
        };
      };
      return { SSD1306_I2C: SSD1306Ctor };
    }

    if (name === 'network') {
      const WLANCtor = (mode: unknown): PyObjectInstance => {
        const isSta = mode === 'STA_IF';
        const hasWifi = Boolean(this.boardSpec.wifi);
        const supports5Ghz = Boolean(this.boardSpec.wifi?.includes('5'));
        const supports6Ghz = Boolean(this.boardSpec.wifi?.includes('6 GHz'));
        return {
          __class: 'WLAN',
          props: { mode },
          methods: {
            active: (val?: unknown) => {
              if (!hasWifi && val && isTruthy(val)) {
                throw new PyRuntimeError(
                  `OSError: Wi-Fi radio not present on ${this.boardSpec.name}`
                );
              }
              if (val === undefined) return this.state.wifi.active;
              this.state.wifi.active = isTruthy(val);
              if (!this.state.wifi.active) this.state.wifi.connected = false;
              this.emitState();
              return this.state.wifi.active;
            },
            connect: (ssid: unknown) => {
              if (!hasWifi) {
                throw new PyRuntimeError(
                  `OSError: Wi-Fi radio not present on ${this.boardSpec.name}`
                );
              }
              this.state.wifi.active = true;
              this.state.wifi.connected = true;
              this.state.wifi.ssid = String(ssid);
              this.state.wifi.ip = isSta ? '192.168.1.42' : '192.168.4.1';
              this.emitState();
              return null;
            },
            disconnect: () => {
              this.state.wifi.connected = false;
              this.state.wifi.ip = '0.0.0.0';
              this.emitState();
              return null;
            },
            isconnected: () => this.state.wifi.connected,
            ifconfig: () =>
              makeTuple([
                this.state.wifi.ip,
                '255.255.255.0',
                '192.168.1.1',
                '8.8.8.8',
              ]),
            scan: () => {
              if (!hasWifi) return [];
              const nets = [
                makeTuple(['Workshop_WiFi_24G', 'b0:4e:26:11:a4:08', 6, -48, 3, false]),
                makeTuple(['IoT_Sensor_Net', 'c8:3a:35:90:12:ff', 11, -67, 3, false]),
              ];
              if (supports5Ghz) {
                nets.push(makeTuple(['Lab_WiFi6_5G', 'd4:ca:6d:41:88:10', 36, -52, 4, false]));
              }
              if (supports6Ghz) {
                nets.push(makeTuple(['Studio_WiFi6E_6G', 'e8:9f:80:22:19:aa', 5, -55, 4, false]));
              }
              return nets;
            },
          },
        };
      };
      return {
        WLAN: WLANCtor,
        STA_IF: 'STA_IF',
        AP_IF: 'AP_IF',
      };
    }

    if (name === 'esp32') {
      return {
        hall_sensor: () => Math.round(42 + Math.sin(Date.now() / 800) * 6),
        raw_temperature: () => Math.round(122 + Math.sin(Date.now() / 1200) * 2),
      };
    }

    if (name === 'math') {
      return {
        pi: Math.PI,
        e: Math.E,
        sin: Math.sin,
        cos: Math.cos,
        tan: Math.tan,
        sqrt: Math.sqrt,
        pow: Math.pow,
        floor: Math.floor,
        ceil: Math.ceil,
        fabs: Math.abs,
      };
    }

    if (name === 'random') {
      return {
        randint: (a: unknown, b: unknown) => {
          const min = Math.ceil(Number(a));
          const max = Math.floor(Number(b));
          return Math.floor(Math.random() * (max - min + 1)) + min;
        },
        random: () => Math.random(),
        choice: (seq: unknown) => {
          const arr = Array.isArray(seq) ? seq : isTuple(seq) ? seq.items : [];
          return arr[Math.floor(Math.random() * arr.length)];
        },
      };
    }

    if (name === 'gc') {
      return {
        mem_free: () => this.state.memFree,
        mem_alloc: () => 128000 - this.state.memFree,
        collect: () => {
          this.state.memFree = 111168;
          this.emitState();
          return null;
        },
      };
    }

    if (name === 'sys') {
      return {
        platform: 'esp32',
        version: '3.4.0; MicroPython v1.23.0 on 2024-06-02',
        implementation: makeTuple([
          'micropython',
          makeTuple([1, 23, 0]),
          `${this.boardSpec.name} (${this.boardSpec.architecture})`,
        ]),
      };
    }

    if (name === 'waveshare_epd' || name === 'epd1in54') {
      const EpdCtor = (...args: unknown[]): PyObjectInstance => {
        const { kwargs } = unpackArgs(args);
        const csPin = isPyObject(kwargs.cs) ? Number(kwargs.cs.props.id) : 15;
        const dcPin = isPyObject(kwargs.dc) ? Number(kwargs.dc.props.id) : 27;
        const rstPin = isPyObject(kwargs.rst) ? Number(kwargs.rst.props.id) : 26;
        const busyPin = isPyObject(kwargs.busy) ? Number(kwargs.busy.props.id) : 25;
        const working = new Array(EPAPER_WIDTH * EPAPER_HEIGHT).fill(0);

        const setEpdPixel = (x: number, y: number, col = 1) => {
          const xi = Math.round(x);
          const yi = Math.round(y);
          if (xi >= 0 && xi < EPAPER_WIDTH && yi >= 0 && yi < EPAPER_HEIGHT) {
            working[yi * EPAPER_WIDTH + xi] = col === 2 ? 2 : col ? 1 : 0;
          }
        };

        return {
          __class: 'EPD_1in54_V2',
          props: { width: EPAPER_WIDTH, height: EPAPER_HEIGHT, cs: csPin, dc: dcPin },
          methods: {
            init: () => {
              this.ensurePin(csPin).mode = 'OUT';
              this.ensurePin(dcPin).mode = 'OUT';
              this.ensurePin(rstPin).mode = 'OUT';
              this.ensurePin(busyPin).mode = 'IN';
              this.state.epaperActive = true;
              this.emitState();
              return null;
            },
            Clear: (col: unknown = 0) => {
              const c = Number(col) === 0xff || Number(col) === 0 ? 0 : Number(col) === 2 ? 2 : 1;
              working.fill(c);
              this.state.epaperBuffer = [...working];
              this.state.epaperActive = true;
              this.state.epaperRevision += 1;
              this.emitState();
              return null;
            },
            fill: (col: unknown = 0) => {
              const c = Number(col) === 2 ? 2 : isTruthy(col) ? 1 : 0;
              working.fill(c);
              return null;
            },
            pixel: (x: unknown, y: unknown, col: unknown = 1) => {
              setEpdPixel(Number(x), Number(y), Number(col));
              return null;
            },
            hline: (x: unknown, y: unknown, w: unknown, col: unknown = 1) => {
              const x0 = Number(x);
              const y0 = Number(y);
              const ww = Number(w);
              const c = Number(col);
              for (let dx = 0; dx < ww; dx++) {
                setEpdPixel(x0 + dx, y0, c);
                setEpdPixel(x0 + dx, y0 + 1, c);
              }
              return null;
            },
            vline: (x: unknown, y: unknown, h: unknown, col: unknown = 1) => {
              const x0 = Number(x);
              const y0 = Number(y);
              const hh = Number(h);
              const c = Number(col);
              for (let dy = 0; dy < hh; dy++) {
                setEpdPixel(x0, y0 + dy, c);
                setEpdPixel(x0 + 1, y0 + dy, c);
              }
              return null;
            },
            rect: (x: unknown, y: unknown, w: unknown, h: unknown, col: unknown = 1) => {
              const x0 = Number(x);
              const y0 = Number(y);
              const ww = Number(w);
              const hh = Number(h);
              const c = Number(col);
              for (let dx = 0; dx < ww; dx++) {
                setEpdPixel(x0 + dx, y0, c);
                setEpdPixel(x0 + dx, y0 + hh - 1, c);
              }
              for (let dy = 0; dy < hh; dy++) {
                setEpdPixel(x0, y0 + dy, c);
                setEpdPixel(x0 + ww - 1, y0 + dy, c);
              }
              return null;
            },
            fill_rect: (x: unknown, y: unknown, w: unknown, h: unknown, col: unknown = 1) => {
              const x0 = Number(x);
              const y0 = Number(y);
              const ww = Number(w);
              const hh = Number(h);
              const c = Number(col);
              for (let dy = 0; dy < hh; dy++) {
                for (let dx = 0; dx < ww; dx++) setEpdPixel(x0 + dx, y0 + dy, c);
              }
              return null;
            },
            text: (txt: unknown, x: unknown, y: unknown, col: unknown = 1) => {
              const str = String(txt);
              let cx = Number(x);
              const cy = Number(y);
              const c = Number(col);
              // Render crisp 2x scaled 5x7 glyphs so e-paper text is vivid on 200x200 screen
              for (const ch of str) {
                const glyph = FONT_5X7[ch] ?? FONT_5X7[' '];
                for (let colIdx = 0; colIdx < 5; colIdx++) {
                  const bits = glyph[colIdx];
                  for (let rowIdx = 0; rowIdx < 7; rowIdx++) {
                    if ((bits >> rowIdx) & 1) {
                      setEpdPixel(cx + colIdx * 2, cy + rowIdx * 2, c);
                      setEpdPixel(cx + colIdx * 2 + 1, cy + rowIdx * 2, c);
                      setEpdPixel(cx + colIdx * 2, cy + rowIdx * 2 + 1, c);
                      setEpdPixel(cx + colIdx * 2 + 1, cy + rowIdx * 2 + 1, c);
                    }
                  }
                }
                cx += 12;
              }
              return null;
            },
            display: () => {
              this.state.epaperActive = true;
              this.state.epaperBuffer = [...working];
              this.state.epaperRevision += 1;
              this.emitState();
              return null;
            },
            sleep: () => null,
          },
        };
      };
      return { EPD_1in54_V2: EpdCtor, EPD: EpdCtor };
    }

    if (name === 'bme280') {
      const BME280Ctor = (...args: unknown[]): PyObjectInstance => {
        const { kwargs } = unpackArgs(args);
        const addr = Number(kwargs.address ?? 0x76);
        this.ensurePin(this.boardSpec.i2cScl).mode = 'I2C';
        this.ensurePin(this.boardSpec.i2cSda).mode = 'I2C';

        const sample = () => {
          const inputs = this.getInputs();
          const reading = {
            temp: inputs.dhtTemp,
            humidity: inputs.dhtHumidity,
            pressure: inputs.pressureHpa,
          };
          this.state.lastBmeRead = reading;
          this.emitState();
          return reading;
        };

        return {
          __class: 'BME280',
          props: { address: addr },
          methods: {
            read_compensated_data: () => {
              const r = sample();
              return makeTuple([r.temp, r.pressure, r.humidity]);
            },
            temperature: () => sample().temp,
            humidity: () => sample().humidity,
            pressure: () => sample().pressure,
            values: () => {
              const r = sample();
              return makeTuple([
                `${r.temp.toFixed(2)}C`,
                `${r.pressure.toFixed(2)}hPa`,
                `${r.humidity.toFixed(2)}%`,
              ]);
            },
          },
        };
      };
      return { BME280: BME280Ctor };
    }

    if (name === 'waveshare') {
      const RelayCtor = (...args: unknown[]): PyObjectInstance => {
        const { positional } = unpackArgs(args);
        const pinObj = positional[0];
        const pinNum = isPyObject(pinObj) ? Number(pinObj.props.id) : Number(pinObj ?? 16);
        const pinState = this.ensurePin(pinNum);
        pinState.mode = 'OUT';
        this.emitState();
        return {
          __class: 'WaveshareRelay',
          props: { pin: pinNum },
          methods: {
            on: () => {
              pinState.value = 1;
              this.state.relayOn = true;
              this.emitState();
              return null;
            },
            off: () => {
              pinState.value = 0;
              this.state.relayOn = false;
              this.emitState();
              return null;
            },
            toggle: () => {
              const next = pinState.value ? 0 : 1;
              pinState.value = next;
              this.state.relayOn = Boolean(next);
              this.emitState();
              return null;
            },
            value: (v?: unknown) => {
              if (v === undefined) return pinState.value;
              pinState.value = isTruthy(v) ? 1 : 0;
              this.state.relayOn = Boolean(pinState.value);
              this.emitState();
              return null;
            },
          },
        };
      };

      const ServoCtor = (...args: unknown[]): PyObjectInstance => {
        const { positional } = unpackArgs(args);
        const pinObj = positional[0];
        const pinNum = isPyObject(pinObj) ? Number(pinObj.props.id) : Number(pinObj ?? 17);
        const pinState = this.ensurePin(pinNum);
        pinState.mode = 'PWM';
        pinState.pwmFreq = 50;
        this.emitState();
        return {
          __class: 'WaveshareServo',
          props: { pin: pinNum },
          methods: {
            angle: (deg?: unknown) => {
              if (deg === undefined) return this.state.servoAngle;
              const clamped = Math.max(0, Math.min(180, Math.round(Number(deg))));
              this.state.servoAngle = clamped;
              pinState.pwmDuty = Math.round(26 + (clamped / 180) * (128 - 26));
              pinState.value = pinState.pwmDuty / 1023;
              this.emitState();
              return clamped;
            },
            read: () => this.state.servoAngle,
            detach: () => {
              pinState.mode = 'UNSET';
              this.emitState();
              return null;
            },
          },
        };
      };

      const resolveLcdColor = (col: unknown, isRlcd: boolean): number => {
        if (isRlcd) {
          if (col === 0 || col === false) return 0xd4ded8; // Silver reflective paper
          if (col === 1 || col === true) return 0x11181c; // High-contrast reflective ink
          if (col === 2) return 0x0b4ea2;
        }
        if (Array.isArray(col)) {
          const r = Math.max(0, Math.min(255, Number(col[0] ?? 0)));
          const g = Math.max(0, Math.min(255, Number(col[1] ?? 0)));
          const b = Math.max(0, Math.min(255, Number(col[2] ?? 0)));
          return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
        }
        if (isTuple(col)) {
          const r = Math.max(0, Math.min(255, Number(col.items[0] ?? 0)));
          const g = Math.max(0, Math.min(255, Number(col.items[1] ?? 0)));
          const b = Math.max(0, Math.min(255, Number(col.items[2] ?? 0)));
          return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
        }
        if (typeof col === 'string') {
          const cleaned = col.trim().replace(/^#/, '');
          const parsed = parseInt(cleaned, 16);
          if (!Number.isNaN(parsed)) return parsed & 0xffffff;
        }
        const n = Number(col);
        if (Number.isNaN(n)) return isRlcd ? 0x11181c : 0xffffff;
        return n & 0xffffff;
      };

      const createWaveshareLcdInstance = (
        target: 'rlcd' | 'spi' | 'qspi' | 'rgb' | 'mipi',
        initialProto: WaveshareDisplayProtocol
      ): PyObjectInstance => {
        const isRlcd = target === 'rlcd';
        const getSlice = (): WaveshareLcdState =>
          isRlcd ? this.state.rlcd : this.state.lcds[target];
        const setSlice = (next: WaveshareLcdState) => {
          if (isRlcd) {
            this.state.rlcd = next;
          } else {
            this.state.lcds[target] = next;
          }
        };

        const slice = getSlice();
        slice.protocol = initialProto;
        const working = [...slice.buffer];

        const setPx = (x: number, y: number, rgb: number) => {
          const xi = Math.round(x);
          const yi = Math.round(y);
          if (xi >= 0 && xi < LCD_WIDTH && yi >= 0 && yi < LCD_HEIGHT) {
            working[yi * LCD_WIDTH + xi] = rgb;
          }
        };

        const drawLine = (x0: number, y0: number, x1: number, y1: number, rgb: number) => {
          let ix0 = Math.round(x0);
          let iy0 = Math.round(y0);
          const ix1 = Math.round(x1);
          const iy1 = Math.round(y1);
          const dx = Math.abs(ix1 - ix0);
          const sx = ix0 < ix1 ? 1 : -1;
          const dy = -Math.abs(iy1 - iy0);
          const sy = iy0 < iy1 ? 1 : -1;
          let err = dx + dy;
          while (true) {
            setPx(ix0, iy0, rgb);
            if (ix0 === ix1 && iy0 === iy1) break;
            const e2 = 2 * err;
            if (e2 >= dy) {
              err += dy;
              ix0 += sx;
            }
            if (e2 <= dx) {
              err += dx;
              iy0 += sy;
            }
          }
        };

        const flushFrame = () => {
          const cur = getSlice();
          setSlice({
            ...cur,
            active: true,
            revision: cur.revision + 1,
            buffer: [...working],
          });
          this.emitState();
          return null;
        };

        const registerProtocolPins = (proto: WaveshareDisplayProtocol) => {
          if (isRlcd || proto === 'SPI') {
            this.ensurePin(18).mode = 'OUT';
            this.ensurePin(23).mode = 'OUT';
            this.ensurePin(isRlcd ? 10 : 5).mode = 'OUT';
          } else if (proto === 'QSPI') {
            for (const p of [9, 10, 11, 12, 13, 14]) {
              this.ensurePin(p).mode = 'OUT';
            }
          } else if (proto === 'RGB') {
            for (const p of [3, 5, 7, 46]) {
              this.ensurePin(p).mode = 'OUT';
            }
          }
        };

        const methods: Record<string, (...mArgs: unknown[]) => unknown> = {
          init: () => {
            const cur = getSlice();
            registerProtocolPins(cur.protocol);
            setSlice({ ...cur, active: true });
            this.emitState();
            return null;
          },
          clear: (col: unknown = 0) => {
            const rgb = resolveLcdColor(col, isRlcd);
            working.fill(rgb);
            return flushFrame();
          },
          Clear: (col: unknown = 0) => {
            const rgb = resolveLcdColor(col, isRlcd);
            working.fill(rgb);
            return flushFrame();
          },
          fill: (col: unknown = 0) => {
            const rgb = resolveLcdColor(col, isRlcd);
            working.fill(rgb);
            return null;
          },
          pixel: (x: unknown, y: unknown, col: unknown = 0xffffff) => {
            setPx(Number(x), Number(y), resolveLcdColor(col, isRlcd));
            return null;
          },
          hline: (x: unknown, y: unknown, w: unknown, col: unknown = 0xffffff) => {
            const x0 = Number(x);
            const y0 = Number(y);
            const ww = Number(w);
            const rgb = resolveLcdColor(col, isRlcd);
            for (let dx = 0; dx < ww; dx++) setPx(x0 + dx, y0, rgb);
            return null;
          },
          vline: (x: unknown, y: unknown, h: unknown, col: unknown = 0xffffff) => {
            const x0 = Number(x);
            const y0 = Number(y);
            const hh = Number(h);
            const rgb = resolveLcdColor(col, isRlcd);
            for (let dy = 0; dy < hh; dy++) setPx(x0, y0 + dy, rgb);
            return null;
          },
          line: (x0: unknown, y0: unknown, x1: unknown, y1: unknown, col: unknown = 0xffffff) => {
            drawLine(Number(x0), Number(y0), Number(x1), Number(y1), resolveLcdColor(col, isRlcd));
            return null;
          },
          rect: (x: unknown, y: unknown, w: unknown, h: unknown, col: unknown = 0xffffff) => {
            const x0 = Number(x);
            const y0 = Number(y);
            const ww = Number(w);
            const hh = Number(h);
            const rgb = resolveLcdColor(col, isRlcd);
            for (let dx = 0; dx < ww; dx++) {
              setPx(x0 + dx, y0, rgb);
              setPx(x0 + dx, y0 + hh - 1, rgb);
            }
            for (let dy = 0; dy < hh; dy++) {
              setPx(x0, y0 + dy, rgb);
              setPx(x0 + ww - 1, y0 + dy, rgb);
            }
            return null;
          },
          fill_rect: (x: unknown, y: unknown, w: unknown, h: unknown, col: unknown = 0xffffff) => {
            const x0 = Number(x);
            const y0 = Number(y);
            const ww = Number(w);
            const hh = Number(h);
            const rgb = resolveLcdColor(col, isRlcd);
            for (let dy = 0; dy < hh; dy++) {
              for (let dx = 0; dx < ww; dx++) setPx(x0 + dx, y0 + dy, rgb);
            }
            return null;
          },
          circle: (cx: unknown, cy: unknown, r: unknown, col: unknown = 0xffffff) => {
            const x0 = Math.round(Number(cx));
            const y0 = Math.round(Number(cy));
            const rr = Math.max(1, Math.round(Number(r)));
            const rgb = resolveLcdColor(col, isRlcd);
            for (let a = 0; a < 360; a += 2) {
              const rad = (a * Math.PI) / 180;
              setPx(x0 + Math.round(Math.cos(rad) * rr), y0 + Math.round(Math.sin(rad) * rr), rgb);
            }
            return null;
          },
          fill_circle: (cx: unknown, cy: unknown, r: unknown, col: unknown = 0xffffff) => {
            const x0 = Math.round(Number(cx));
            const y0 = Math.round(Number(cy));
            const rr = Math.max(1, Math.round(Number(r)));
            const rgb = resolveLcdColor(col, isRlcd);
            for (let dy = -rr; dy <= rr; dy++) {
              for (let dx = -rr; dx <= rr; dx++) {
                if (dx * dx + dy * dy <= rr * rr) setPx(x0 + dx, y0 + dy, rgb);
              }
            }
            return null;
          },
          text: (txt: unknown, x: unknown, y: unknown, col: unknown = 0xffffff, scaleArg: unknown = 1) => {
            const str = String(txt);
            let cx = Number(x);
            const cy = Number(y);
            const scale = Math.max(1, Math.min(3, Math.round(Number(scaleArg) || 1)));
            const rgb = resolveLcdColor(col, isRlcd);
            for (const ch of str) {
              const glyph = FONT_5X7[ch] ?? FONT_5X7[' '];
              for (let colIdx = 0; colIdx < 5; colIdx++) {
                const bits = glyph[colIdx];
                for (let rowIdx = 0; rowIdx < 7; rowIdx++) {
                  if ((bits >> rowIdx) & 1) {
                    for (let sy = 0; sy < scale; sy++) {
                      for (let sx = 0; sx < scale; sx++) {
                        setPx(cx + colIdx * scale + sx, cy + rowIdx * scale + sy, rgb);
                      }
                    }
                  }
                }
              }
              cx += 6 * scale;
            }
            return null;
          },
          backlight: (on: unknown = true) => {
            const cur = getSlice();
            setSlice({ ...cur, backlight: isTruthy(on) });
            this.emitState();
            return null;
          },
          frontlight: (on: unknown = true) => {
            const cur = getSlice();
            setSlice({ ...cur, backlight: isTruthy(on) });
            this.emitState();
            return null;
          },
          set_protocol: (proto: unknown) => {
            const upper = String(proto ?? 'SPI').toUpperCase();
            if (upper === 'SPI' || upper === 'QSPI' || upper === 'RGB' || upper === 'MIPI') {
              const cur = getSlice();
              setSlice({ ...cur, protocol: upper });
              this.emitState();
            }
            return null;
          },
          rotation: (deg: unknown) => {
            const cur = getSlice();
            setSlice({ ...cur, rotation: Number(deg) || 0 });
            this.emitState();
            return null;
          },
          show: flushFrame,
          display: flushFrame,
          flush: flushFrame,
          touch: () => {
            const t = this.getInputs().touch;
            return makeTuple([t.pressed, t.x, t.y]);
          },
          get_touch: () => {
            const t = this.getInputs().touch;
            return t.pressed ? makeTuple([t.x, t.y]) : null;
          },
          sleep: () => null,
        };

        return {
          __class: isRlcd ? 'WaveshareRLCD' : `WaveshareLCD_${initialProto}`,
          props: { width: LCD_WIDTH, height: LCD_HEIGHT, protocol: initialProto },
          methods,
        };
      };

      const RlcdCtor = (...args: unknown[]): PyObjectInstance => {
        const { kwargs, positional } = unpackArgs(args);
        const rawProto = String(kwargs.protocol ?? positional[0] ?? 'SPI').toUpperCase();
        const proto: WaveshareDisplayProtocol = rawProto === 'QSPI' ? 'QSPI' : 'SPI';
        return createWaveshareLcdInstance('rlcd', proto);
      };
      const SpiLcdCtor = (): PyObjectInstance => createWaveshareLcdInstance('spi', 'SPI');
      const QspiLcdCtor = (): PyObjectInstance => createWaveshareLcdInstance('qspi', 'QSPI');
      const RgbLcdCtor = (): PyObjectInstance => createWaveshareLcdInstance('rgb', 'RGB');
      const MipiLcdCtor = (): PyObjectInstance => createWaveshareLcdInstance('mipi', 'MIPI');
      const GenericLcdCtor = (...args: unknown[]): PyObjectInstance => {
        const { kwargs, positional } = unpackArgs(args);
        const raw = String(kwargs.protocol ?? positional[0] ?? 'SPI').toUpperCase();
        if (raw === 'QSPI') return QspiLcdCtor();
        if (raw === 'RGB') return RgbLcdCtor();
        if (raw === 'MIPI' || raw === 'MIPI-DSI' || raw === 'DSI') return MipiLcdCtor();
        return SpiLcdCtor();
      };

      const BuzzerCtor = (...args: unknown[]): PyObjectInstance => {
        const { positional } = unpackArgs(args);
        const pinObj = positional[0];
        const pinNum = isPyObject(pinObj) ? Number(pinObj.props.id) : Number(pinObj ?? 18);
        const pinState = this.ensurePin(pinNum);
        pinState.mode = 'PWM';
        pinState.pwmFreq = 0;
        pinState.pwmDuty = 0;
        return {
          __class: 'WaveshareBuzzer',
          props: { pin: pinNum },
          methods: {
            tone: async (freqArg: unknown, msArg?: unknown) => {
              const f = Math.max(0, Math.round(Number(freqArg) || 0));
              pinState.mode = 'PWM';
              pinState.pwmFreq = f;
              pinState.pwmDuty = f > 0 ? 512 : 0;
              pinState.value = f > 0 ? 0.5 : 0;
              this.syncPeripheralFromPin(pinNum, pinState);
              this.emitState();
              if (msArg !== undefined) {
                await this.sleepInterruptible(Math.max(10, Math.min(5000, Number(msArg))));
                pinState.pwmDuty = 0;
                pinState.value = 0;
                this.syncPeripheralFromPin(pinNum, pinState);
                this.emitState();
              }
              return null;
            },
            off: () => {
              pinState.pwmDuty = 0;
              pinState.value = 0;
              this.syncPeripheralFromPin(pinNum, pinState);
              this.emitState();
              return null;
            },
          },
        };
      };

      const TouchCtor = (): PyObjectInstance => ({
        __class: 'GT911Touch',
        props: { address: 0x5d },
        methods: {
          read: () => {
            const t = this.getInputs().touch;
            return t.pressed ? [makeTuple([t.x, t.y])] : [];
          },
          is_pressed: () => this.getInputs().touch.pressed,
          xy: () => {
            const t = this.getInputs().touch;
            return makeTuple([t.x, t.y]);
          },
        },
      });

      const ImuCtor = (): PyObjectInstance => {
        this.ensurePin(this.boardSpec.i2cScl).mode = 'I2C';
        this.ensurePin(this.boardSpec.i2cSda).mode = 'I2C';
        const computeImu = () => {
          const { pitch, roll, yaw } = this.getInputs().imu;
          const pr = (pitch * Math.PI) / 180;
          const rr = (roll * Math.PI) / 180;
          const ax = Number((-Math.sin(pr)).toFixed(3));
          const ay = Number((Math.sin(rr) * Math.cos(pr)).toFixed(3));
          const az = Number((Math.cos(rr) * Math.cos(pr)).toFixed(3));
          const reading = {
            ax,
            ay,
            az,
            gx: Number((pitch * 1.4).toFixed(1)),
            gy: Number((roll * 1.4).toFixed(1)),
            gz: Number((yaw * 0.5).toFixed(1)),
            pitch,
            roll,
          };
          this.state.lastImuRead = reading;
          this.emitState();
          return reading;
        };
        return {
          __class: 'MPU6050',
          props: { address: 0x68 },
          methods: {
            accel: () => {
              const r = computeImu();
              return makeTuple([r.ax, r.ay, r.az]);
            },
            gyro: () => {
              const r = computeImu();
              return makeTuple([r.gx, r.gy, r.gz]);
            },
            pitch_roll: () => {
              const r = computeImu();
              return makeTuple([r.pitch, r.roll]);
            },
            temperature: () => Number((this.getInputs().dhtTemp + 4.2).toFixed(1)),
          },
        };
      };

      const DistanceCtor = (): PyObjectInstance => {
        const readCm = () => {
          const d = Number(this.getInputs().distanceCm.toFixed(1));
          this.state.lastDistanceCm = d;
          this.emitState();
          return d;
        };
        return {
          __class: 'DistanceSensor',
          props: { max_cm: 400 },
          methods: {
            distance_cm: readCm,
            distance_mm: () => Math.round(readCm() * 10),
            read: () => Math.round(readCm() * 10),
          },
        };
      };

      const EncoderCtor = (): PyObjectInstance => ({
        __class: 'RotaryEncoder',
        props: {},
        methods: {
          value: () => this.getInputs().encoder.position,
          button: () => (this.getInputs().encoder.buttonPressed ? 0 : 1),
          is_pressed: () => this.getInputs().encoder.buttonPressed,
        },
      });

      const KeypadCtor = (): PyObjectInstance => ({
        __class: 'Keypad4x4',
        props: { rows: 4, cols: 4 },
        methods: {
          scan: () => this.getInputs().keypadKey,
          get_key: () => this.getInputs().keypadKey,
        },
      });

      const rgbColorHelper = (r: unknown, g: unknown, b: unknown) =>
        ((Math.max(0, Math.min(255, Number(r))) & 0xff) << 16) |
        ((Math.max(0, Math.min(255, Number(g))) & 0xff) << 8) |
        (Math.max(0, Math.min(255, Number(b))) & 0xff);

      return {
        Relay: RelayCtor,
        Servo: ServoCtor,
        EPD_1in54_V2: this.getModule('waveshare_epd').EPD_1in54_V2,
        BME280: this.getModule('bme280').BME280,
        RLCD: RlcdCtor,
        SPI_LCD: SpiLcdCtor,
        QSPI_LCD: QspiLcdCtor,
        RGB_LCD: RgbLcdCtor,
        MIPI_LCD: MipiLcdCtor,
        LCD: GenericLcdCtor,
        Buzzer: BuzzerCtor,
        Touch: TouchCtor,
        IMU: ImuCtor,
        Distance: DistanceCtor,
        Encoder: EncoderCtor,
        Keypad: KeypadCtor,
        RGB565: rgbColorHelper,
        color: rgbColorHelper,
      };
    }

    if (name === 'waveshare_lcd') {
      const ws = this.getModule('waveshare');
      return {
        RLCD: ws.RLCD,
        SPI_LCD: ws.SPI_LCD,
        QSPI_LCD: ws.QSPI_LCD,
        RGB_LCD: ws.RGB_LCD,
        MIPI_LCD: ws.MIPI_LCD,
        LCD: ws.LCD,
        RGB565: ws.RGB565,
        color: ws.color,
        BLACK: 0x000000,
        WHITE: 0xffffff,
        RED: 0xef4444,
        GREEN: 0x22c55e,
        BLUE: 0x3b82f6,
        CYAN: 0x06b6d4,
        YELLOW: 0xfacc15,
        MAGENTA: 0xd946ef,
        WAVESHARE_BLUE: 0x0b4ea2,
      };
    }

    if (name === 'rlcd') {
      const ws = this.getModule('waveshare');
      return { RLCD: ws.RLCD, RLCD_4in2: ws.RLCD };
    }

    if (name === 'st7789') {
      const ws = this.getModule('waveshare');
      return { ST7789: ws.SPI_LCD, SPI_LCD: ws.SPI_LCD };
    }

    if (name === 'qspi_lcd') {
      const ws = this.getModule('waveshare');
      return { QSPI_LCD: ws.QSPI_LCD, ST77916: ws.QSPI_LCD };
    }

    if (name === 'rgb_lcd') {
      const ws = this.getModule('waveshare');
      return { RGB_LCD: ws.RGB_LCD, RGB565Panel: ws.RGB_LCD };
    }

    if (name === 'mipi_dsi') {
      const ws = this.getModule('waveshare');
      return { MIPI_LCD: ws.MIPI_LCD, DSI_Panel: ws.MIPI_LCD };
    }

    if (name === 'gt911' || name === 'touch') {
      const ws = this.getModule('waveshare');
      return { GT911: ws.Touch, Touch: ws.Touch };
    }

    if (name === 'mpu6050') {
      const ws = this.getModule('waveshare');
      return { MPU6050: ws.IMU };
    }

    if (name === 'hcsr04') {
      const ws = this.getModule('waveshare');
      return { HCSR04: ws.Distance };
    }

    if (name === 'vl53l0x') {
      const ws = this.getModule('waveshare');
      return { VL53L0X: ws.Distance };
    }

    if (name === 'rotary') {
      const ws = this.getModule('waveshare');
      return { RotaryIRQ: ws.Encoder, Encoder: ws.Encoder };
    }

    if (name === 'keypad') {
      const ws = this.getModule('waveshare');
      return { Keypad4x4: ws.Keypad };
    }

    if (name === 'json' || name === 'ujson') {
      return {
        dumps: (obj: unknown) => JSON.stringify(obj),
        loads: (s: unknown) => JSON.parse(String(s)),
      };
    }

    if (name === 'os' || name === 'uos') {
      const getFiles = () => this.getVfsFiles?.() ?? this.localVfsMem;
      return {
        listdir: (dirArg: unknown = '/flash') => {
          const dir = String(dirArg).replace(/\/+$/, '');
          const prefix = dir === '' || dir === '/' ? '/flash/' : `${dir}/`;
          return getFiles()
            .filter((f) => f.path.startsWith(prefix))
            .map((f) => f.path.slice(prefix.length));
        },
        remove: (pathArg: unknown) => {
          const p = normalizeVfsPath(String(pathArg));
          this.localVfsMem = deleteVfsFile(this.localVfsMem, p);
          this.onVfsDelete?.(p);
          return null;
        },
        stat: (pathArg: unknown) => {
          const f = readVfsFile(getFiles(), String(pathArg));
          if (!f) throw new PyRuntimeError(`OSError: [Errno 2] ENOENT: ${String(pathArg)}`);
          return makeTuple([0, 0, 0, 0, 0, 0, f.content.length, 0, 0, 0]);
        },
        mkdir: () => null,
      };
    }

    if (name === 'urequests' || name === 'requests') {
      const performRequest = (
        method: 'GET' | 'POST' | 'PUT' | 'DELETE',
        urlArg: unknown,
        payload?: unknown
      ): PyObjectInstance => {
        const url = String(urlArg);
        const inputs = this.getInputs();
        let bodyObj: unknown;
        if (url.includes('weather') || url.includes('meteo') || url.includes('sensor')) {
          bodyObj = {
            temperature_c: Number(inputs.dhtTemp.toFixed(1)),
            humidity_pct: Math.round(inputs.dhtHumidity),
            pressure_hpa: Number(inputs.pressureHpa.toFixed(1)),
            distance_cm: Number(inputs.distanceCm.toFixed(1)),
            board: this.boardSpec.id,
          };
        } else if (method === 'POST') {
          bodyObj = {
            status: 'ok',
            method: 'POST',
            received: payload ?? null,
            device_ip: this.state.wifi.ip || '192.168.4.1',
          };
        } else {
          bodyObj = {
            ok: true,
            url,
            board: this.boardSpec.name,
            uptime_ms: Date.now() - this.bootTime,
          };
        }
        const textBody = JSON.stringify(bodyObj);
        this.state.httpLog = [
          ...this.state.httpLog.slice(-19),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            method,
            url,
            status: 200,
            responsePreview: textBody.slice(0, 120),
            timestamp: new Date().toTimeString().slice(0, 8),
          },
        ];
        this.emitState();
        return {
          __class: 'Response',
          props: { status_code: 200, text: textBody },
          methods: {
            json: () => JSON.parse(textBody),
            close: () => null,
          },
        };
      };

      return {
        get: (url: unknown) => performRequest('GET', url),
        post: (...args: unknown[]) => {
          const { positional, kwargs } = unpackArgs(args);
          return performRequest('POST', positional[0], kwargs.json ?? kwargs.data ?? positional[1]);
        },
        put: (url: unknown, data?: unknown) => performRequest('PUT', url, data),
        delete: (url: unknown) => performRequest('DELETE', url),
      };
    }

    if (name === 'umqtt.simple' || name === 'umqtt') {
      const MQTTClientCtor = (...args: unknown[]): PyObjectInstance => {
        const { positional } = unpackArgs(args);
        const clientId = String(positional[0] ?? 'esp32-client');
        const server = String(positional[1] ?? 'broker.emqx.io');
        let callbackFn: ((...a: unknown[]) => unknown) | null = null;
        return {
          __class: 'MQTTClient',
          props: { client_id: clientId, server },
          methods: {
            set_callback: (fn: unknown) => {
              if (typeof fn === 'function') {
                callbackFn = fn as (...a: unknown[]) => unknown;
              }
              return null;
            },
            connect: () => {
              this.state.mqttLog = [
                ...this.state.mqttLog.slice(-24),
                {
                  id: `${Date.now()}-c`,
                  direction: 'sys',
                  topic: server,
                  payload: `Connected as ${clientId}`,
                  timestamp: new Date().toTimeString().slice(0, 8),
                },
              ];
              this.emitState();
              return 0;
            },
            publish: (topic: unknown, msg: unknown) => {
              const t = String(topic);
              const p = String(msg);
              this.state.mqttLog = [
                ...this.state.mqttLog.slice(-24),
                {
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  direction: 'pub',
                  topic: t,
                  payload: p,
                  timestamp: new Date().toTimeString().slice(0, 8),
                },
              ];
              this.emitState();
              return null;
            },
            subscribe: (topic: unknown) => {
              const t = String(topic);
              if (!this.state.mqttSubscribed.includes(t)) {
                this.state.mqttSubscribed = [...this.state.mqttSubscribed, t];
              }
              this.state.mqttLog = [
                ...this.state.mqttLog.slice(-24),
                {
                  id: `${Date.now()}-s`,
                  direction: 'sys',
                  topic: t,
                  payload: `Subscribed to ${t}`,
                  timestamp: new Date().toTimeString().slice(0, 8),
                },
              ];
              this.emitState();
              return null;
            },
            check_msg: async () => {
              const inbox = this.consumeMqttInbox?.() ?? [];
              for (const msg of inbox) {
                if (
                  this.state.mqttSubscribed.length === 0 ||
                  this.state.mqttSubscribed.includes(msg.topic) ||
                  this.state.mqttSubscribed.includes('#')
                ) {
                  this.state.mqttLog = [
                    ...this.state.mqttLog.slice(-24),
                    {
                      id: `${Date.now()}-r`,
                      direction: 'sub',
                      topic: msg.topic,
                      payload: msg.payload,
                      timestamp: new Date().toTimeString().slice(0, 8),
                    },
                  ];
                  this.emitState();
                  if (callbackFn) {
                    await callbackFn(msg.topic, msg.payload);
                  }
                }
              }
              return null;
            },
            disconnect: () => null,
          },
        };
      };
      return name === 'umqtt'
        ? { simple: { MQTTClient: MQTTClientCtor }, MQTTClient: MQTTClientCtor }
        : { MQTTClient: MQTTClientCtor };
    }

    throw new PyRuntimeError(`ImportError: no module named '${name}'`);
  }

  private async resolveModule(name: string): Promise<Record<string, unknown>> {
    if (this.moduleCache[name]) {
      return this.moduleCache[name];
    }
    try {
      const mod = this.getModule(name);
      this.moduleCache[name] = mod;
      return mod;
    } catch (err) {
      const files = this.getVfsFiles?.() ?? this.localVfsMem;
      const customFile = findPythonModuleFile(files, name);
      if (!customFile) throw err;
      const modEnv: Record<string, unknown> = {};
      const parsed = preprocessLines(customFile.content);
      await this.execBlock(parsed, 0, parsed.length, modEnv);
      this.moduleCache[name] = modEnv;
      return modEnv;
    }
  }

  private initBuiltins() {
    this.globals = {
      True: true,
      False: false,
      None: null,
      print: (...args: unknown[]) => {
        const { positional, kwargs } = unpackArgs(args);
        const sep = kwargs.sep !== undefined ? String(kwargs.sep) : ' ';
        const text = positional.map((a) => formatPyValue(a, false)).join(sep);
        this.onPrint(text);
        return null;
      },
      range: (...args: unknown[]) => {
        const { positional } = unpackArgs(args);
        let start = 0;
        let stop = 0;
        let step = 1;
        if (positional.length === 1) {
          stop = Number(positional[0]);
        } else if (positional.length === 2) {
          start = Number(positional[0]);
          stop = Number(positional[1]);
        } else if (positional.length >= 3) {
          start = Number(positional[0]);
          stop = Number(positional[1]);
          step = Number(positional[2]);
        }
        if (step === 0) throw new PyRuntimeError('ValueError: range() arg 3 must not be zero');
        const arr: number[] = [];
        if (step > 0) {
          for (let i = start; i < stop; i += step) arr.push(i);
        } else {
          for (let i = start; i > stop; i += step) arr.push(i);
        }
        return arr;
      },
      len: (x: unknown) => {
        if (typeof x === 'string' || Array.isArray(x)) return x.length;
        if (isTuple(x)) return x.items.length;
        if (typeof x === 'object' && x !== null) return Object.keys(x).length;
        throw new PyRuntimeError(`TypeError: object has no len()`);
      },
      int: (x: unknown, base?: unknown) => {
        if (typeof x === 'boolean') return x ? 1 : 0;
        if (base !== undefined) return parseInt(String(x), Number(base));
        return Math.trunc(Number(x));
      },
      float: (x: unknown) => Number(x),
      str: (x: unknown) => formatPyValue(x, false),
      bool: (x: unknown) => isTruthy(x),
      list: (x?: unknown) => {
        if (x === undefined) return [];
        if (Array.isArray(x)) return [...x];
        if (isTuple(x)) return [...x.items];
        if (typeof x === 'string') return x.split('');
        return [];
      },
      tuple: (x?: unknown) => {
        if (x === undefined) return makeTuple([]);
        if (Array.isArray(x)) return makeTuple([...x]);
        if (isTuple(x)) return x;
        if (typeof x === 'string') return makeTuple(x.split(''));
        return makeTuple([]);
      },
      abs: (x: unknown) => Math.abs(Number(x)),
      round: (x: unknown, ndigits = 0) => {
        const factor = Math.pow(10, Number(ndigits));
        return Math.round(Number(x) * factor) / factor;
      },
      min: (...args: unknown[]) => {
        const { positional } = unpackArgs(args);
        const flat = positional.length === 1 && Array.isArray(positional[0]) ? positional[0] : positional;
        return Math.min(...flat.map(Number));
      },
      max: (...args: unknown[]) => {
        const { positional } = unpackArgs(args);
        const flat = positional.length === 1 && Array.isArray(positional[0]) ? positional[0] : positional;
        return Math.max(...flat.map(Number));
      },
      sum: (x: unknown) => {
        const arr = Array.isArray(x) ? x : isTuple(x) ? x.items : [];
        return arr.reduce((acc: number, v) => acc + Number(v), 0);
      },
      enumerate: (x: unknown, start = 0) => {
        const arr = Array.isArray(x) ? x : isTuple(x) ? x.items : [];
        return arr.map((item, idx) => makeTuple([Number(start) + idx, item]));
      },
      zip: (...args: unknown[]) => {
        const { positional } = unpackArgs(args);
        const arrays = positional.map((a) => (Array.isArray(a) ? a : isTuple(a) ? a.items : []));
        const minLen = Math.min(...arrays.map((a) => a.length));
        const res: PyTuple[] = [];
        for (let i = 0; i < minLen; i++) {
          res.push(makeTuple(arrays.map((a) => a[i])));
        }
        return res;
      },
      sorted: (x: unknown) => {
        const arr = Array.isArray(x) ? [...x] : isTuple(x) ? [...x.items] : [];
        return arr.sort((a, b) => (Number(a) < Number(b) ? -1 : Number(a) > Number(b) ? 1 : 0));
      },
      hex: (x: unknown) => '0x' + Math.trunc(Number(x)).toString(16),
      bin: (x: unknown) => '0b' + Math.trunc(Number(x)).toString(2),
      ord: (x: unknown) => String(x).charCodeAt(0),
      chr: (x: unknown) => String.fromCharCode(Number(x)),
      type: (x: unknown) => {
        if (x === null) return "<class 'NoneType'>";
        if (typeof x === 'boolean') return "<class 'bool'>";
        if (typeof x === 'number') return Number.isInteger(x) ? "<class 'int'>" : "<class 'float'>";
        if (typeof x === 'string') return "<class 'str'>";
        if (Array.isArray(x)) return "<class 'list'>";
        if (isTuple(x)) return "<class 'tuple'>";
        if (isPyObject(x)) return `<class '${x.__class}'>`;
        return "<class 'dict'>";
      },
      open: (pathArg: unknown, modeArg: unknown = 'r') => {
        const vfsPath = normalizeVfsPath(String(pathArg));
        const mode = String(modeArg);
        const isWrite = mode.includes('w');
        const isAppend = mode.includes('a');
        const getFiles = () => this.getVfsFiles?.() ?? this.localVfsMem;
        const existing = readVfsFile(getFiles(), vfsPath);
        if (!isWrite && !isAppend && !existing) {
          throw new PyRuntimeError(`OSError: [Errno 2] ENOENT: '${vfsPath}'`);
        }
        let buffer = isWrite ? '' : existing?.content ?? '';
        let cursor = 0;
        const flushWrite = () => {
          if (isWrite || isAppend) {
            this.onVfsWrite?.(vfsPath, buffer, false);
          }
        };
        if (isWrite) {
          flushWrite();
        }
        return {
          __class: 'FileIO',
          props: { path: vfsPath, mode },
          methods: {
            read: () => {
              const out = buffer.slice(cursor);
              cursor = buffer.length;
              return out;
            },
            readline: () => {
              if (cursor >= buffer.length) return '';
              const nextNl = buffer.indexOf('\n', cursor);
              if (nextNl === -1) {
                const out = buffer.slice(cursor);
                cursor = buffer.length;
                return out;
              }
              const out = buffer.slice(cursor, nextNl + 1);
              cursor = nextNl + 1;
              return out;
            },
            write: (data: unknown) => {
              const s = String(data);
              buffer += s;
              flushWrite();
              return s.length;
            },
            close: () => {
              flushWrite();
              return null;
            },
          },
        };
      },
      // Pre-inject common classes if user uses them in REPL directly after running a script
      Pin: this.getModule('machine').Pin,
      PWM: this.getModule('machine').PWM,
      ADC: this.getModule('machine').ADC,
      I2C: this.getModule('machine').I2C,
    };
  }

  private async sleepInterruptible(ms: number): Promise<void> {
    const step = 40;
    let elapsed = 0;
    while (elapsed < ms) {
      if (this.shouldStop()) {
        throw new PyRuntimeError('KeyboardInterrupt: Execution stopped by user');
      }
      const chunk = Math.min(step, ms - elapsed);
      await new Promise((r) => setTimeout(r, chunk));
      elapsed += chunk;
    }
  }

  private async yieldIfNeeded(): Promise<void> {
    if (this.shouldStop()) {
      throw new PyRuntimeError('KeyboardInterrupt: Execution stopped by user');
    }
    this.loopTickCounter++;
    if (this.loopTickCounter % 45 === 0) {
      await new Promise((r) => setTimeout(r, 12));
    }
  }

  public async runScript(code: string): Promise<void> {
    this.callStack = ['<module>'];
    const lines = preprocessLines(code);
    await this.execBlock(lines, 0, lines.length, this.globals);
  }

  private describeDebugValue(val: unknown): { value: string; type: string } {
    if (val === null || val === undefined) return { value: 'None', type: 'NoneType' };
    if (typeof val === 'boolean') return { value: val ? 'True' : 'False', type: 'bool' };
    if (typeof val === 'number') {
      return {
        value: Number.isInteger(val) ? String(val) : Number(val.toFixed(4)).toString(),
        type: Number.isInteger(val) ? 'int' : 'float',
      };
    }
    if (typeof val === 'string') return { value: `'${val}'`, type: 'str' };
    if (Array.isArray(val)) return { value: formatPyValue(val, true), type: `list[${val.length}]` };
    if (isTuple(val)) return { value: formatPyValue(val, true), type: `tuple[${val.items.length}]` };
    if (isPyObject(val)) {
      if (val.__class === 'Pin') {
        const pinNum = Number(val.props.id);
        const st = this.state.pins[pinNum];
        const info = st ? `${st.mode} val=${st.value}` : 'UNSET';
        return { value: `<Pin(${pinNum}) ${info}>`, type: 'Pin' };
      }
      if (val.__class === 'PWM') {
        const pinNum = Number(val.props.pin);
        const st = this.state.pins[pinNum];
        return {
          value: `<PWM(${pinNum}) freq=${st?.pwmFreq ?? 0} duty=${st?.pwmDuty ?? 0}>`,
          type: 'PWM',
        };
      }
      if (val.__class === 'ADC') {
        return { value: `<ADC(Pin ${String(val.props.pin)})>`, type: 'ADC' };
      }
      if (val.__class === 'DHT22') {
        const last = this.state.lastDhtRead;
        return {
          value: last ? `<DHT22 T=${last.temp}°C H=${last.humidity}%>` : `<DHT22(Pin ${String(val.props.pin)})>`,
          type: 'DHT22',
        };
      }
      return { value: `<${val.__class}>`, type: val.__class };
    }
    if (typeof val === 'function') return { value: '<function>', type: 'function' };
    if (typeof val === 'object') {
      const keys = Object.keys(val as Record<string, unknown>);
      if (keys.some((k) => ['Pin', 'sleep_ms', 'DHT22', 'SSD1306_I2C', 'WLAN', 'mem_free'].includes(k))) {
        return { value: `<module (${keys.slice(0, 3).join(', ')})>`, type: 'module' };
      }
      return { value: formatPyValue(val, true), type: 'dict' };
    }
    return { value: String(val), type: typeof val };
  }

  private collectDebugVariables(env: Record<string, unknown>): DebugVariableSnapshot[] {
    const vars: DebugVariableSnapshot[] = [];
    const seen = new Set<string>();

    if (env !== this.globals) {
      for (const key of Object.keys(env)) {
        seen.add(key);
        const desc = this.describeDebugValue(env[key]);
        vars.push({ name: key, value: desc.value, type: desc.type, scope: 'local' });
      }
    }

    for (const key of Object.keys(this.globals)) {
      if (BUILTIN_GLOBAL_KEYS.has(key) || seen.has(key)) continue;
      const desc = this.describeDebugValue(this.globals[key]);
      vars.push({ name: key, value: desc.value, type: desc.type, scope: 'global' });
    }

    return vars;
  }

  private async maybePauseForDebugger(
    lineNumber: number,
    statementText: string,
    env: Record<string, unknown>
  ): Promise<void> {
    if (!this.onDebugPause) return;
    const hasBreakpoint = this.getBreakpoints?.().has(lineNumber) ?? false;
    if (!this.debugStepPending && !hasBreakpoint) return;

    this.debugStepPending = false;
    const snapshot: DebugPauseState = {
      lineNumber,
      statementText,
      variables: this.collectDebugVariables(env),
      callStack: [...this.callStack],
    };

    const action = await this.onDebugPause(snapshot);
    this.onDebugResume?.();

    if (action === 'stop') {
      throw new PyRuntimeError('KeyboardInterrupt: Debugger stopped execution');
    }
    if (action === 'step') {
      this.debugStepPending = true;
    }
  }

  public async evalReplLine(line: string): Promise<string | null> {
    const clean = stripCommentsAndTrailing(line).trim();
    if (!clean) return null;

    const lines = preprocessLines(clean);
    if (lines.length === 0) return null;

    // Check if it's a statement vs expression
    const first = lines[0].text;
    const isStatement =
      /^(import |from |def |for |while |if |elif |else:|try:|except|return |break|continue|pass)/.test(first) ||
      this.hasTopLevelAssign(first);

    if (isStatement) {
      await this.execBlock(lines, 0, lines.length, this.globals);
      return null;
    }

    const val = await this.evalExprString(first, this.globals);
    if (val === null || val === undefined) return null;
    return formatPyValue(val, true);
  }

  private hasTopLevelAssign(text: string): boolean {
    const tokens = tokenizeExpr(text);
    let depth = 0;
    for (const t of tokens) {
      if (t.type === 'punc' && '([{'.includes(t.value)) depth++;
      if (t.type === 'punc' && ')]}'.includes(t.value)) depth--;
      if (
        depth === 0 &&
        t.type === 'op' &&
        ['=', '+=', '-=', '*=', '/=', '%='].includes(t.value)
      ) {
        return true;
      }
    }
    return false;
  }

  private lookupVar(name: string, env: Record<string, unknown>): unknown {
    if (name in env) return env[name];
    if (name in this.globals) return this.globals[name];
    throw new PyRuntimeError(`NameError: name '${name}' is not defined`);
  }

  private async execBlock(
    lines: ParsedLine[],
    start: number,
    end: number,
    env: Record<string, unknown>
  ): Promise<void> {
    let i = start;
    while (i < end) {
      await this.yieldIfNeeded();
      const line = lines[i];
      const text = line.text;
      await this.maybePauseForDebugger(line.lineNumber, text, env);

      try {
        // import X / import X as Y / import pkg.sub
        if (text.startsWith('import ')) {
          const parts = text.slice(7).split(',').map((s) => s.trim());
          for (const part of parts) {
            const [modName, , alias] = part.split(/\s+/);
            const mod = await this.resolveModule(modName);
            if (alias) {
              env[alias] = mod;
            } else if (modName.includes('.')) {
              const [rootPkg, subMod] = modName.split('.');
              env[rootPkg] = {
                ...(typeof env[rootPkg] === 'object' && env[rootPkg] !== null
                  ? (env[rootPkg] as Record<string, unknown>)
                  : {}),
                [subMod]: mod,
              };
            } else {
              env[modName] = mod;
            }
          }
          i++;
          continue;
        }

        // from X import Y, Z
        if (text.startsWith('from ')) {
          const match = text.match(/^from\s+([a-zA-Z0-9_.]+)\s+import\s+(.+)$/);
          if (!match) throw new PyRuntimeError(`SyntaxError: invalid import '${text}'`, line.lineNumber);
          const mod = await this.resolveModule(match[1]);
          const items = match[2].split(',').map((s) => s.trim());
          for (const item of items) {
            const [sym, , alias] = item.split(/\s+/);
            const target = alias || sym;
            if (!(sym in mod)) {
              throw new PyRuntimeError(`ImportError: cannot import name '${sym}' from '${match[1]}'`, line.lineNumber);
            }
            env[target] = mod[sym];
          }
          i++;
          continue;
        }

        // with EXPR as VAR:
        if (text.startsWith('with ') && text.endsWith(':')) {
          const wm = text.match(/^with\s+(.+?)\s+as\s+([a-zA-Z_][a-zA-Z0-9_]*):$/);
          const ctxExpr = wm ? wm[1] : text.slice(5, -1).trim();
          const ctxObj = await this.evalExprString(ctxExpr, env);
          if (wm) {
            env[wm[2]] = ctxObj;
          }
          const bStart = i + 1;
          const bEnd = this.findBlockEnd(lines, bStart, line.indent, end);
          try {
            await this.execBlock(lines, bStart, bEnd, env);
          } finally {
            if (isPyObject(ctxObj) && ctxObj.methods.close) {
              ctxObj.methods.close();
            }
          }
          i = bEnd;
          continue;
        }

        // pass
        if (text === 'pass') {
          i++;
          continue;
        }

        // break / continue / return
        if (text === 'break') throw new PySignal('break');
        if (text === 'continue') throw new PySignal('continue');
        if (text === 'return' || text.startsWith('return ')) {
          const expr = text.slice(6).trim();
          const val = expr ? await this.evalExprString(expr, env) : null;
          throw new PySignal('return', val);
        }

        // def func(params):
        if (text.startsWith('def ')) {
          const match = text.match(/^def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\((.*)\)\s*:$/);
          if (!match) throw new PyRuntimeError(`SyntaxError: invalid function definition`, line.lineNumber);
          const fnName = match[1];
          const paramsRaw = match[2].trim();
          const params = paramsRaw
            ? paramsRaw.split(',').map((p) => {
                const [name, defExpr] = p.split('=').map((s) => s.trim());
                return { name, defExpr };
              })
            : [];

          const bodyStart = i + 1;
          const bodyEnd = this.findBlockEnd(lines, bodyStart, line.indent, end);
          const fnLines = lines.slice(bodyStart, bodyEnd);

          const fn = async (...callArgs: unknown[]) => {
            const { positional, kwargs } = unpackArgs(callArgs);
            const localEnv: Record<string, unknown> = Object.create(env);
            for (let pIdx = 0; pIdx < params.length; pIdx++) {
              const p = params[pIdx];
              if (p.name in kwargs) {
                localEnv[p.name] = kwargs[p.name];
              } else if (pIdx < positional.length) {
                localEnv[p.name] = positional[pIdx];
              } else if (p.defExpr !== undefined) {
                localEnv[p.name] = await this.evalExprString(p.defExpr, env);
              } else {
                throw new PyRuntimeError(`TypeError: ${fnName}() missing argument '${p.name}'`);
              }
            }
            this.callStack.push(`${fnName}()`);
            try {
              await this.execBlock(fnLines, 0, fnLines.length, localEnv);
              return null;
            } catch (sig) {
              if (sig instanceof PySignal && sig.kind === 'return') return sig.value ?? null;
              throw sig;
            } finally {
              this.callStack.pop();
            }
          };

          env[fnName] = fn;
          i = bodyEnd;
          continue;
        }

        // if / elif / else chain
        if (text.startsWith('if ') && text.endsWith(':')) {
          const branches: Array<{ cond: string | null; start: number; end: number }> = [];
          let cursor = i;
          while (cursor < end) {
            const curLine = lines[cursor];
            if (curLine.indent !== line.indent) break;
            if (cursor === i && curLine.text.startsWith('if ') && curLine.text.endsWith(':')) {
              const bStart = cursor + 1;
              const bEnd = this.findBlockEnd(lines, bStart, line.indent, end);
              branches.push({ cond: curLine.text.slice(3, -1).trim(), start: bStart, end: bEnd });
              cursor = bEnd;
            } else if (curLine.text.startsWith('elif ') && curLine.text.endsWith(':')) {
              const bStart = cursor + 1;
              const bEnd = this.findBlockEnd(lines, bStart, line.indent, end);
              branches.push({ cond: curLine.text.slice(5, -1).trim(), start: bStart, end: bEnd });
              cursor = bEnd;
            } else if (curLine.text === 'else:') {
              const bStart = cursor + 1;
              const bEnd = this.findBlockEnd(lines, bStart, line.indent, end);
              branches.push({ cond: null, start: bStart, end: bEnd });
              cursor = bEnd;
              break;
            } else {
              break;
            }
          }

          for (const br of branches) {
            if (br.cond === null || isTruthy(await this.evalExprString(br.cond, env))) {
              await this.execBlock(lines, br.start, br.end, env);
              break;
            }
          }
          i = cursor;
          continue;
        }

        // while cond:
        if (text.startsWith('while ') && text.endsWith(':')) {
          const condExpr = text.slice(6, -1).trim();
          const bStart = i + 1;
          const bEnd = this.findBlockEnd(lines, bStart, line.indent, end);
          while (isTruthy(await this.evalExprString(condExpr, env))) {
            await this.yieldIfNeeded();
            try {
              await this.execBlock(lines, bStart, bEnd, env);
            } catch (sig) {
              if (sig instanceof PySignal && sig.kind === 'break') break;
              if (sig instanceof PySignal && sig.kind === 'continue') continue;
              throw sig;
            }
          }
          i = bEnd;
          continue;
        }

        // for var in iterable:
        if (text.startsWith('for ') && text.endsWith(':')) {
          const match = text.match(/^for\s+(.+?)\s+in\s+(.+):$/);
          if (!match) throw new PyRuntimeError(`SyntaxError: invalid for loop`, line.lineNumber);
          const targetStr = match[1].trim();
          const iterExpr = match[2].trim();
          const bStart = i + 1;
          const bEnd = this.findBlockEnd(lines, bStart, line.indent, end);

          const rawIter = await this.evalExprString(iterExpr, env);
          const items: unknown[] = Array.isArray(rawIter)
            ? rawIter
            : isTuple(rawIter)
              ? rawIter.items
              : typeof rawIter === 'string'
                ? rawIter.split('')
                : [];

          const targets = targetStr.split(',').map((s) => s.trim());

          for (const item of items) {
            await this.yieldIfNeeded();
            if (targets.length === 1) {
              env[targets[0]] = item;
            } else {
              const vals = isTuple(item) ? item.items : Array.isArray(item) ? item : [item];
              targets.forEach((t, idx) => {
                env[t] = vals[idx];
              });
            }
            try {
              await this.execBlock(lines, bStart, bEnd, env);
            } catch (sig) {
              if (sig instanceof PySignal && sig.kind === 'break') break;
              if (sig instanceof PySignal && sig.kind === 'continue') continue;
              throw sig;
            }
          }
          i = bEnd;
          continue;
        }

        // try / except
        if (text === 'try:') {
          const tryStart = i + 1;
          const tryEnd = this.findBlockEnd(lines, tryStart, line.indent, end);
          let cursor = tryEnd;
          let exStart = -1;
          let exEnd = -1;
          if (cursor < end && lines[cursor].indent === line.indent && lines[cursor].text.startsWith('except')) {
            exStart = cursor + 1;
            exEnd = this.findBlockEnd(lines, exStart, line.indent, end);
            cursor = exEnd;
          }
          try {
            await this.execBlock(lines, tryStart, tryEnd, env);
          } catch (err) {
            if (err instanceof PySignal) throw err;
            if (err instanceof PyRuntimeError && err.message.includes('KeyboardInterrupt')) throw err;
            if (exStart !== -1) {
              await this.execBlock(lines, exStart, exEnd, env);
            }
          }
          i = cursor;
          continue;
        }

        // Assignment or expression statement
        await this.execSimpleStatement(text, env);
        i++;
      } catch (err) {
        if (err instanceof PySignal) throw err;
        if (err instanceof PyRuntimeError) {
          if (!err.lineNumber) throw new PyRuntimeError(err.message, line.lineNumber);
          throw err;
        }
        throw new PyRuntimeError(err instanceof Error ? err.message : String(err), line.lineNumber);
      }
    }
  }

  private findBlockEnd(lines: ParsedLine[], start: number, parentIndent: number, maxEnd: number): number {
    let idx = start;
    while (idx < maxEnd && lines[idx].indent > parentIndent) {
      idx++;
    }
    return idx;
  }

  private async execSimpleStatement(text: string, env: Record<string, unknown>): Promise<void> {
    const tokens = tokenizeExpr(text);
    let depth = 0;
    let assignIdx = -1;
    let assignOp = '';
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type === 'punc' && '([{'.includes(t.value)) depth++;
      if (t.type === 'punc' && ')]}'.includes(t.value)) depth--;
      if (depth === 0 && t.type === 'op' && ['=', '+=', '-=', '*=', '/=', '%='].includes(t.value)) {
        assignIdx = i;
        assignOp = t.value;
        break;
      }
    }

    if (assignIdx === -1) {
      await this.evalExprTokens(tokens, env);
      return;
    }

    const lhsTokens = tokens.slice(0, assignIdx);
    const rhsTokens = tokens.slice(assignIdx + 1);
    const rhsVal = await this.evalExprTokens(rhsTokens, env);

    // Track slight simulated heap usage
    this.state.memFree = Math.max(48000, this.state.memFree - 32);

    if (assignOp !== '=') {
      const currentVal = await this.evalExprTokens(lhsTokens, env);
      let nextVal: unknown;
      if (assignOp === '+=') {
        nextVal =
          typeof currentVal === 'string' && typeof rhsVal === 'string'
            ? currentVal + rhsVal
            : Array.isArray(currentVal) && Array.isArray(rhsVal)
              ? [...currentVal, ...rhsVal]
              : Number(currentVal) + Number(rhsVal);
      } else if (assignOp === '-=') nextVal = Number(currentVal) - Number(rhsVal);
      else if (assignOp === '*=') nextVal = Number(currentVal) * Number(rhsVal);
      else if (assignOp === '/=') nextVal = Number(currentVal) / Number(rhsVal);
      else nextVal = Number(currentVal) % Number(rhsVal);
      await this.assignTarget(lhsTokens, nextVal, env);
    } else {
      await this.assignTarget(lhsTokens, rhsVal, env);
    }
  }

  private async assignTarget(lhs: Token[], value: unknown, env: Record<string, unknown>): Promise<void> {
    // Check tuple unpacking: a, b = ...
    let depth = 0;
    const commaPositions: number[] = [];
    for (let i = 0; i < lhs.length; i++) {
      const t = lhs[i];
      if (t.type === 'punc' && '([{'.includes(t.value)) depth++;
      if (t.type === 'punc' && ')]}'.includes(t.value)) depth--;
      if (depth === 0 && t.type === 'punc' && t.value === ',') commaPositions.push(i);
    }
    if (commaPositions.length > 0) {
      const slices: Token[][] = [];
      let prev = 0;
      for (const pos of commaPositions) {
        slices.push(lhs.slice(prev, pos));
        prev = pos + 1;
      }
      slices.push(lhs.slice(prev));
      const vals = isTuple(value) ? value.items : Array.isArray(value) ? value : [value];
      for (let i = 0; i < slices.length; i++) {
        await this.assignTarget(slices[i], vals[i], env);
      }
      return;
    }

    // Simple variable: x = val
    if (lhs.length === 1 && lhs[0].type === 'id') {
      env[lhs[0].value] = value;
      return;
    }

    // Subscript assignment: obj[idx] = val
    if (lhs[lhs.length - 1]?.type === 'punc' && lhs[lhs.length - 1].value === ']') {
      let d = 0;
      let openIdx = -1;
      for (let i = lhs.length - 1; i >= 0; i--) {
        if (lhs[i].type === 'punc' && lhs[i].value === ']') d++;
        if (lhs[i].type === 'punc' && lhs[i].value === '[') {
          d--;
          if (d === 0) {
            openIdx = i;
            break;
          }
        }
      }
      if (openIdx > 0) {
        const targetObj = await this.evalExprTokens(lhs.slice(0, openIdx), env);
        const indexVal = await this.evalExprTokens(lhs.slice(openIdx + 1, lhs.length - 1), env);
        if (Array.isArray(targetObj)) {
          const idxNum = Number(indexVal);
          const resolved = idxNum < 0 ? targetObj.length + idxNum : idxNum;
          targetObj[resolved] = value;
          return;
        }
        if (isPyObject(targetObj) && targetObj.setItem) {
          targetObj.setItem(indexVal, value);
          return;
        }
        if (typeof targetObj === 'object' && targetObj !== null) {
          (targetObj as Record<string, unknown>)[String(indexVal)] = value;
          return;
        }
      }
    }

    // Attribute assignment: obj.prop = val
    if (lhs.length >= 3 && lhs[lhs.length - 2].value === '.' && lhs[lhs.length - 1].type === 'id') {
      const targetObj = await this.evalExprTokens(lhs.slice(0, lhs.length - 2), env);
      const attr = lhs[lhs.length - 1].value;
      if (isPyObject(targetObj)) {
        targetObj.props[attr] = value;
        return;
      }
      if (typeof targetObj === 'object' && targetObj !== null) {
        (targetObj as Record<string, unknown>)[attr] = value;
        return;
      }
    }

    throw new PyRuntimeError('SyntaxError: cannot assign to target');
  }

  private async evalExprString(src: string, env: Record<string, unknown>): Promise<unknown> {
    const tokens = tokenizeExpr(src);
    return this.evalExprTokens(tokens, env);
  }

  private async evalExprTokens(tokens: Token[], env: Record<string, unknown>): Promise<unknown> {
    if (tokens.length === 0) return null;
    let pos = 0;

    const peek = (offset = 0) => tokens[pos + offset];
    const consume = () => tokens[pos++];

    const parseTernary = async (): Promise<unknown> => {
      const val = await parseOr();
      if (peek()?.type === 'id' && peek()?.value === 'if') {
        consume();
        const cond = await parseOr();
        if (peek()?.type === 'id' && peek()?.value === 'else') {
          consume();
          const alt = await parseTernary();
          return isTruthy(cond) ? val : alt;
        }
      }
      return val;
    };

    const parseOr = async (): Promise<unknown> => {
      let left = await parseAnd();
      while (peek()?.type === 'op' && peek()?.value === 'or') {
        consume();
        const right = await parseAnd();
        left = isTruthy(left) ? left : right;
      }
      return left;
    };

    const parseAnd = async (): Promise<unknown> => {
      let left = await parseNot();
      while (peek()?.type === 'op' && peek()?.value === 'and') {
        consume();
        const right = await parseNot();
        left = isTruthy(left) ? right : left;
      }
      return left;
    };

    const parseNot = async (): Promise<unknown> => {
      if (peek()?.type === 'op' && peek()?.value === 'not') {
        consume();
        return !isTruthy(await parseNot());
      }
      return parseComparison();
    };

    const parseComparison = async (): Promise<unknown> => {
      let left = await parseBitOr();
      const cmpOps = new Set(['==', '!=', '<', '<=', '>', '>=', 'in', 'is']);
      while (
        peek()?.type === 'op' &&
        (cmpOps.has(peek()!.value) || (peek()!.value === 'not' && peek(1)?.value === 'in'))
      ) {
        let op = consume().value;
        if (op === 'not' && peek()?.value === 'in') {
          consume();
          op = 'not in';
        }
        const right = await parseBitOr();
        if (op === '==') left = pyEquals(left, right);
        else if (op === '!=') left = !pyEquals(left, right);
        else if (op === '<') left = Number(left) < Number(right);
        else if (op === '<=') left = Number(left) <= Number(right);
        else if (op === '>') left = Number(left) > Number(right);
        else if (op === '>=') left = Number(left) >= Number(right);
        else if (op === 'is') left = left === right;
        else if (op === 'in' || op === 'not in') {
          let found = false;
          if (typeof right === 'string') found = right.includes(String(left));
          else if (Array.isArray(right)) found = right.some((item) => pyEquals(item, left));
          else if (isTuple(right)) found = right.items.some((item) => pyEquals(item, left));
          else if (typeof right === 'object' && right !== null) found = String(left) in right;
          left = op === 'in' ? found : !found;
        }
      }
      return left;
    };

    const parseBitOr = async (): Promise<unknown> => {
      let left = await parseBitXor();
      while (peek()?.type === 'op' && peek()?.value === '|') {
        consume();
        left = Number(left) | Number(await parseBitXor());
      }
      return left;
    };

    const parseBitXor = async (): Promise<unknown> => {
      let left = await parseBitAnd();
      while (peek()?.type === 'op' && peek()?.value === '^') {
        consume();
        left = Number(left) ^ Number(await parseBitAnd());
      }
      return left;
    };

    const parseBitAnd = async (): Promise<unknown> => {
      let left = await parseShift();
      while (peek()?.type === 'op' && peek()?.value === '&') {
        consume();
        left = Number(left) & Number(await parseShift());
      }
      return left;
    };

    const parseShift = async (): Promise<unknown> => {
      let left = await parseAdd();
      while (peek()?.type === 'op' && (peek()?.value === '<<' || peek()?.value === '>>')) {
        const op = consume().value;
        const right = Number(await parseAdd());
        left = op === '<<' ? Number(left) << right : Number(left) >> right;
      }
      return left;
    };

    const parseAdd = async (): Promise<unknown> => {
      let left = await parseMul();
      while (peek()?.type === 'op' && (peek()?.value === '+' || peek()?.value === '-')) {
        const op = consume().value;
        const right = await parseMul();
        if (op === '+') {
          if (typeof left === 'string' || typeof right === 'string') {
            left = String(left) + String(right);
          } else if (Array.isArray(left) && Array.isArray(right)) {
            left = [...left, ...right];
          } else {
            left = Number(left) + Number(right);
          }
        } else {
          left = Number(left) - Number(right);
        }
      }
      return left;
    };

    const parseMul = async (): Promise<unknown> => {
      let left = await parseUnary();
      while (peek()?.type === 'op' && ['*', '/', '//', '%'].includes(peek()!.value)) {
        const op = consume().value;
        const right = await parseUnary();
        if (op === '*') {
          if (typeof left === 'string' && typeof right === 'number') left = left.repeat(right);
          else if (Array.isArray(left) && typeof right === 'number') {
            const out: unknown[] = [];
            for (let k = 0; k < right; k++) out.push(...left);
            left = out;
          } else left = Number(left) * Number(right);
        } else if (op === '/') {
          if (Number(right) === 0) throw new PyRuntimeError('ZeroDivisionError: division by zero');
          left = Number(left) / Number(right);
        } else if (op === '//') {
          if (Number(right) === 0) throw new PyRuntimeError('ZeroDivisionError: integer division by zero');
          left = Math.floor(Number(left) / Number(right));
        } else {
          left = Number(left) % Number(right);
        }
      }
      return left;
    };

    const parseUnary = async (): Promise<unknown> => {
      if (peek()?.type === 'op' && ['-', '+', '~'].includes(peek()!.value)) {
        const op = consume().value;
        const v = await parseUnary();
        if (op === '-') return -Number(v);
        if (op === '+') return +Number(v);
        return ~Number(v);
      }
      return parsePow();
    };

    const parsePow = async (): Promise<unknown> => {
      const base = await parsePostfix();
      if (peek()?.type === 'op' && peek()?.value === '**') {
        consume();
        const exp = await parseUnary();
        return Math.pow(Number(base), Number(exp));
      }
      return base;
    };

    const parsePostfix = async (): Promise<unknown> => {
      let obj = await parsePrimary();
      while (pos < tokens.length) {
        const next = peek();
        if (next?.type === 'punc' && next.value === '.') {
          consume();
          const attrTok = consume();
          if (!attrTok || attrTok.type !== 'id') throw new PyRuntimeError('SyntaxError: expected attribute name');
          obj = this.resolveAttribute(obj, attrTok.value);
        } else if (next?.type === 'punc' && next.value === '(') {
          consume();
          const callArgs: unknown[] = [];
          while (peek() && !(peek()!.type === 'punc' && peek()!.value === ')')) {
            // Check kwarg: id = expr
            if (peek()?.type === 'id' && peek(1)?.type === 'op' && peek(1)?.value === '=') {
              const kwName = consume().value;
              consume(); // '='
              const kwVal = await parseTernary();
              callArgs.push({ __kwargs: true, values: { [kwName]: kwVal } } as PyKwargs);
            } else {
              callArgs.push(await parseTernary());
            }
            if (peek()?.type === 'punc' && peek()?.value === ',') consume();
          }
          if (peek()?.value === ')') consume();
          if (typeof obj !== 'function') {
            throw new PyRuntimeError(`TypeError: '${typeof obj}' object is not callable`);
          }
          obj = await (obj as (...a: unknown[]) => unknown | Promise<unknown>)(...callArgs);
        } else if (next?.type === 'punc' && next.value === '[') {
          consume();
          // Support slicing [a:b] or indexing [i]
          let startVal: unknown = undefined;
          let stopVal: unknown = undefined;
          let isSlice = false;
          if (!(peek()?.type === 'punc' && peek()?.value === ':')) {
            startVal = await parseTernary();
          }
          if (peek()?.type === 'punc' && peek()?.value === ':') {
            isSlice = true;
            consume();
            if (!(peek()?.type === 'punc' && peek()?.value === ']')) {
              stopVal = await parseTernary();
            }
          }
          if (peek()?.value === ']') consume();

          if (isSlice) {
            const s = startVal === undefined ? 0 : Number(startVal);
            const e = stopVal === undefined ? undefined : Number(stopVal);
            if (typeof obj === 'string') obj = obj.slice(s, e);
            else if (Array.isArray(obj)) obj = obj.slice(s, e);
            else if (isTuple(obj)) obj = makeTuple(obj.items.slice(s, e));
          } else {
            obj = this.resolveIndex(obj, startVal);
          }
        } else {
          break;
        }
      }
      return obj;
    };

    const parsePrimary = async (): Promise<unknown> => {
      const tok = peek();
      if (!tok) throw new PyRuntimeError('SyntaxError: unexpected end of expression');

      if (tok.type === 'num') {
        consume();
        return tok.value.includes('.') ? parseFloat(tok.value) : Number(tok.value);
      }
      if (tok.type === 'str') {
        consume();
        return tok.value;
      }
      if (tok.type === 'fstr') {
        consume();
        return await this.evalFString(tok.value, env);
      }
      if (tok.type === 'id') {
        consume();
        return this.lookupVar(tok.value, env);
      }
      if (tok.type === 'punc' && tok.value === '(') {
        consume();
        if (peek()?.type === 'punc' && peek()?.value === ')') {
          consume();
          return makeTuple([]);
        }
        const first = await parseTernary();
        if (peek()?.type === 'punc' && peek()?.value === ',') {
          const items = [first];
          while (peek()?.type === 'punc' && peek()?.value === ',') {
            consume();
            if (peek()?.type === 'punc' && peek()?.value === ')') break;
            items.push(await parseTernary());
          }
          if (peek()?.value === ')') consume();
          return makeTuple(items);
        }
        if (peek()?.value === ')') consume();
        return first;
      }
      if (tok.type === 'punc' && tok.value === '[') {
        consume();
        const items: unknown[] = [];
        if (peek()?.value !== ']') {
          const first = await parseTernary();
          // List comprehension: [expr for x in iter]
          if (peek()?.type === 'id' && peek()?.value === 'for') {
            consume();
            const varName = consume().value;
            if (peek()?.value === 'in') consume();
            const iterVal = await parseOr();
            let condTokens: Token[] | null = null;
            if (peek()?.type === 'id' && peek()?.value === 'if') {
              consume();
              const startPos = pos;
              let d = 0;
              while (pos < tokens.length && !(d === 0 && peek()?.value === ']')) {
                if (peek()?.value === '[') d++;
                if (peek()?.value === ']') d--;
                pos++;
              }
              condTokens = tokens.slice(startPos, pos);
            }
            if (peek()?.value === ']') consume();
            // Re-evaluate first expression for each element
            const firstStart = tokens.indexOf(tok) + 1;
            const forPos = tokens.findIndex((t, idx) => idx >= firstStart && t.type === 'id' && t.value === 'for');
            const bodyTokens = tokens.slice(firstStart, forPos);
            const arr = Array.isArray(iterVal) ? iterVal : isTuple(iterVal) ? iterVal.items : [];
            const out: unknown[] = [];
            for (const elem of arr) {
              const compEnv = Object.create(env);
              compEnv[varName] = elem;
              if (!condTokens || isTruthy(await this.evalExprTokens(condTokens, compEnv))) {
                out.push(await this.evalExprTokens(bodyTokens, compEnv));
              }
            }
            return out;
          }
          items.push(first);
          while (peek()?.type === 'punc' && peek()?.value === ',') {
            consume();
            if (peek()?.value === ']') break;
            items.push(await parseTernary());
          }
        }
        if (peek()?.value === ']') consume();
        return items;
      }
      if (tok.type === 'punc' && tok.value === '{') {
        consume();
        const dict: Record<string, unknown> = {};
        while (peek() && peek()?.value !== '}') {
          const k = await parseTernary();
          if (peek()?.value === ':') consume();
          const v = await parseTernary();
          dict[String(k)] = v;
          if (peek()?.value === ',') consume();
        }
        if (peek()?.value === '}') consume();
        return dict;
      }

      throw new PyRuntimeError(`SyntaxError: unexpected token '${tok.value}'`);
    };

    const result = await parseTernary();
    if (peek()?.type === 'punc' && peek()?.value === ',') {
      const tupleItems = [result];
      while (peek()?.type === 'punc' && peek()?.value === ',') {
        consume();
        if (pos >= tokens.length) break;
        tupleItems.push(await parseTernary());
      }
      return makeTuple(tupleItems);
    }
    return result;
  }

  private async evalFString(template: string, env: Record<string, unknown>): Promise<string> {
    let out = '';
    let i = 0;
    while (i < template.length) {
      if (template[i] === '{') {
        if (template[i + 1] === '{') {
          out += '{';
          i += 2;
          continue;
        }
        const close = template.indexOf('}', i + 1);
        if (close === -1) {
          out += template.slice(i);
          break;
        }
        const inside = template.slice(i + 1, close);
        // Support format spec like {val:.2f} or {val:02d}
        const colonIdx = inside.indexOf(':');
        const exprPart = colonIdx !== -1 ? inside.slice(0, colonIdx).trim() : inside.trim();
        const fmtPart = colonIdx !== -1 ? inside.slice(colonIdx + 1).trim() : '';
        const val = await this.evalExprString(exprPart, env);
        if (fmtPart) {
          const fMatch = fmtPart.match(/^\.(\d+)f$/);
          const dMatch = fmtPart.match(/^0(\d+)d$/);
          const wMatch = fmtPart.match(/^(\d+)d?$/);
          if (fMatch) {
            out += Number(val).toFixed(Number(fMatch[1]));
          } else if (dMatch) {
            out += String(Math.trunc(Number(val))).padStart(Number(dMatch[1]), '0');
          } else if (wMatch) {
            const width = Number(wMatch[1]);
            const s = formatPyValue(val, false);
            out += typeof val === 'number' ? s.padStart(width, ' ') : s.padEnd(width, ' ');
          } else {
            out += formatPyValue(val, false);
          }
        } else {
          out += formatPyValue(val, false);
        }
        i = close + 1;
      } else {
        out += template[i++];
      }
    }
    return out;
  }

  private resolveAttribute(obj: unknown, attr: string): unknown {
    if (isPyObject(obj)) {
      if (attr in obj.methods) return obj.methods[attr];
      if (attr in obj.props) return obj.props[attr];
    }
    if (typeof obj === 'string') {
      if (attr === 'upper') return () => obj.toUpperCase();
      if (attr === 'lower') return () => obj.toLowerCase();
      if (attr === 'strip') return () => obj.trim();
      if (attr === 'split') return (sep?: unknown) => (sep === undefined ? obj.trim().split(/\s+/) : obj.split(String(sep)));
      if (attr === 'join') return (seq: unknown) => (Array.isArray(seq) ? seq.map(String).join(obj) : '');
      if (attr === 'replace') return (a: unknown, b: unknown) => obj.split(String(a)).join(String(b));
      if (attr === 'startswith') return (a: unknown) => obj.startsWith(String(a));
      if (attr === 'endswith') return (a: unknown) => obj.endsWith(String(a));
      if (attr === 'format') {
        return (...args: unknown[]) => {
          const { positional } = unpackArgs(args);
          let idx = 0;
          return obj.replace(/\{(?::\.(\d+)f)?\}/g, (_m, dec) => {
            const v = positional[idx++];
            return dec !== undefined ? Number(v).toFixed(Number(dec)) : formatPyValue(v, false);
          });
        };
      }
    }
    if (Array.isArray(obj)) {
      if (attr === 'append') return (x: unknown) => { obj.push(x); return null; };
      if (attr === 'pop') return (idx?: unknown) => (idx === undefined ? obj.pop() : obj.splice(Number(idx), 1)[0]);
      if (attr === 'clear') return () => { obj.length = 0; return null; };
      if (attr === 'insert') return (idx: unknown, val: unknown) => { obj.splice(Number(idx), 0, val); return null; };
      if (attr === 'extend') return (other: unknown) => { if (Array.isArray(other)) obj.push(...other); return null; };
    }
    if (typeof obj === 'object' && obj !== null && !isTuple(obj)) {
      const rec = obj as Record<string, unknown>;
      if (attr in rec) return rec[attr];
      if (attr === 'get') return (k: unknown, def: unknown = null) => (String(k) in rec ? rec[String(k)] : def);
      if (attr === 'keys') return () => Object.keys(rec);
      if (attr === 'values') return () => Object.values(rec);
      if (attr === 'items') return () => Object.entries(rec).map(([k, v]) => makeTuple([k, v]));
    }
    throw new PyRuntimeError(`AttributeError: object has no attribute '${attr}'`);
  }

  private resolveIndex(obj: unknown, idx: unknown): unknown {
    if (isPyObject(obj) && obj.getItem) {
      return obj.getItem(idx);
    }
    if (typeof obj === 'string' || Array.isArray(obj)) {
      const i = Number(idx);
      const resolved = i < 0 ? obj.length + i : i;
      if (resolved < 0 || resolved >= obj.length) throw new PyRuntimeError('IndexError: index out of range');
      return obj[resolved];
    }
    if (isTuple(obj)) {
      const i = Number(idx);
      const resolved = i < 0 ? obj.items.length + i : i;
      if (resolved < 0 || resolved >= obj.items.length) throw new PyRuntimeError('IndexError: tuple index out of range');
      return obj.items[resolved];
    }
    if (typeof obj === 'object' && obj !== null) {
      const key = String(idx);
      if (!(key in obj)) throw new PyRuntimeError(`KeyError: '${key}'`);
      return (obj as Record<string, unknown>)[key];
    }
    throw new PyRuntimeError('TypeError: object is not subscriptable');
  }
}
