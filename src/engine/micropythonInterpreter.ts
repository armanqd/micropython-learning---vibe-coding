import type {
  DebugPauseState,
  DebugVariableSnapshot,
  Esp32BoardSpec,
  Esp32State,
  HardwareInputs,
  PinMode,
  PinPull,
  PinState,
} from '../types/micropython';
import { getBoardById } from '../data/esp32Boards';

export const OLED_WIDTH = 128;
export const OLED_HEIGHT = 64;

export function createInitialEsp32State(): Esp32State {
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
          this.emitState();
          return null;
        },
        on: () => {
          pinState.value = 1;
          this.emitState();
          return null;
        },
        off: () => {
          pinState.value = 0;
          this.emitState();
          return null;
        },
        toggle: () => {
          pinState.value = pinState.value ? 0 : 1;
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
        this.emitState();

        return {
          __class: 'PWM',
          props: { pin: pinNum },
          methods: {
            freq: (...a: unknown[]) => {
              const { positional: p } = unpackArgs(a);
              if (p.length === 0) return pinState.pwmFreq;
              pinState.pwmFreq = Number(p[0]);
              this.emitState();
              return null;
            },
            duty: (...a: unknown[]) => {
              const { positional: p } = unpackArgs(a);
              if (p.length === 0) return pinState.pwmDuty;
              pinState.pwmDuty = Math.max(0, Math.min(1023, Math.round(Number(p[0]))));
              pinState.value = pinState.pwmDuty / 1023;
              this.emitState();
              return null;
            },
            duty_u16: (...a: unknown[]) => {
              const { positional: p } = unpackArgs(a);
              if (p.length === 0) return Math.round((pinState.pwmDuty / 1023) * 65535);
              const u16 = Math.max(0, Math.min(65535, Number(p[0])));
              pinState.pwmDuty = Math.round((u16 / 65535) * 1023);
              pinState.value = u16 / 65535;
              this.emitState();
              return null;
            },
            deinit: () => {
              pinState.mode = 'UNSET';
              pinState.pwmDuty = 0;
              pinState.value = 0;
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
            scan: () => [0x3c], // SSD1306 OLED address 60
            writeto: () => 1,
            readfrom: (_addr: unknown, n: unknown) => new Array(Number(n) || 1).fill(0),
          },
        };
      };

      const SoftI2CCtor = (...args: unknown[]) => I2CCtor(0, ...args);

      return {
        Pin: PinCtor,
        PWM: PWMCtor,
        ADC: ADCCtor,
        I2C: I2CCtor,
        SoftI2C: SoftI2CCtor,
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

    throw new PyRuntimeError(`ImportError: no module named '${name}'`);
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
        // import X / import X as Y
        if (text.startsWith('import ')) {
          const parts = text.slice(7).split(',').map((s) => s.trim());
          for (const part of parts) {
            const [modName, , alias] = part.split(/\s+/);
            const target = alias || modName;
            env[target] = this.getModule(modName);
          }
          i++;
          continue;
        }

        // from X import Y, Z
        if (text.startsWith('from ')) {
          const match = text.match(/^from\s+([a-zA-Z0-9_]+)\s+import\s+(.+)$/);
          if (!match) throw new PyRuntimeError(`SyntaxError: invalid import '${text}'`, line.lineNumber);
          const mod = this.getModule(match[1]);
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
