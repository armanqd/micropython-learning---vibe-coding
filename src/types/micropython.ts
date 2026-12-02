export type AppTab = 'dashboard' | 'lessons' | 'syntax' | 'projects' | 'lab' | 'studio3d' | 'pinout';

export type ChatTaskProfile = 'fast' | 'general' | 'interactive' | 'deep';
export type ChatTutorRole = 'tutor' | 'debugger' | 'architect';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelLabel?: string;
  timestamp: string;
  error?: boolean;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type ThemePalette = 'emerald' | 'azure' | 'copper' | 'violet';

export type Esp32BoardId =
  | 'esp32'
  | 'esp32-s2'
  | 'esp32-s3'
  | 'esp32-c2'
  | 'esp32-c3'
  | 'esp32-c5'
  | 'esp32-c6'
  | 'esp32-c61'
  | 'esp32-h2'
  | 'esp32-h4'
  | 'esp32-h21'
  | 'esp32-p4'
  | 'esp32-s31'
  | 'esp32-e22';

export interface Esp32BoardSpec {
  id: Esp32BoardId;
  name: string;
  architecture: string;
  cores: string;
  maxFreqMhz: number;
  sramKb: number;
  wifi: string | null; // null if no Wi-Fi radio
  bluetooth: string | null;
  ieee802154: boolean; // Zigbee / Thread / Matter
  usb: string;
  gpioCount: number;
  ledPin: number;
  i2cScl: number;
  i2cSda: number;
  adcPin: number;
  pwmPin: number;
  buttonPin: number;
  dhtPin: number;
  neoPixelPin: number;
  highlights: string;
  pins: Esp32PinInfo[];
}

export interface CompletedModuleRecord {
  lessonId: string;
  completedAt: string; // ISO timestamp
}

export interface RecentLabSnippet {
  id: string;
  title: string;
  code: string;
  boardId: Esp32BoardId;
  updatedAt: string; // ISO timestamp
}

export type PinMode = 'UNSET' | 'IN' | 'OUT' | 'PWM' | 'ADC' | 'I2C';
export type PinPull = 'NONE' | 'PULL_UP' | 'PULL_DOWN';

export interface PinState {
  pin: number;
  mode: PinMode;
  pull: PinPull;
  value: number; // 0 or 1 for digital, or normalized 0..1
  pwmFreq: number;
  pwmDuty: number; // 0..1023
}

export interface WifiState {
  active: boolean;
  connected: boolean;
  ssid: string;
  ip: string;
  rssi: number;
}

export type WaveshareComponentId =
  | 'ws-epaper'
  | 'ws-bme280'
  | 'ws-relay'
  | 'ws-servo'
  | 'ws-rlcd'
  | 'ws-lcd-spi'
  | 'ws-lcd-qspi'
  | 'ws-lcd-rgb'
  | 'ws-lcd-mipi';

export type WaveshareDisplayProtocol = 'SPI' | 'QSPI' | 'RGB' | 'MIPI';

export interface WaveshareLcdState {
  active: boolean;
  protocol: WaveshareDisplayProtocol;
  backlight: boolean; // Frontlight for RLCD, LED backlight for IPS LCDs
  rotation: number;
  revision: number;
  buffer: number[]; // LCD_WIDTH * LCD_HEIGHT packed 0xRRGGBB colors
}

export interface VfsFile {
  path: string; // e.g. '/flash/main.py' or '/sd/telemetry.csv'
  storage: 'flash' | 'sd';
  content: string;
  updatedAt: string;
}

export interface HttpTrafficEntry {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  url: string;
  status: number;
  responsePreview: string;
  timestamp: string;
}

export interface MqttPacketEntry {
  id: string;
  direction: 'pub' | 'sub' | 'sys';
  topic: string;
  payload: string;
  timestamp: string;
}

export interface LogicSample {
  t: number; // ms timestamp relative to capture start
  pins: Record<number, { value: number; mode: PinMode; duty: number; freq: number }>;
  buzzerFreq: number;
  encoderPos: number;
}

export interface HardwareInputs {
  buttonPressed: boolean; // GPIO 14
  potentiometer: number; // GPIO 34 (0..4095)
  dhtTemp: number; // GPIO 4 (-10..50 C)
  dhtHumidity: number; // GPIO 4 (0..100 %)
  pressureHpa: number; // Waveshare BME280 I2C (950..1050 hPa)
  touch: { x: number; y: number; pressed: boolean }; // Capacitive/resistive touch (0..159, 0..119)
  imu: { pitch: number; roll: number; yaw: number }; // MPU6050 6-axis tilt (-90..90 deg)
  distanceCm: number; // HC-SR04 / VL53L0X (2..400 cm)
  encoder: { position: number; buttonPressed: boolean }; // Rotary KY-040
  keypadKey: string | null; // 4x4 Matrix Keypad active key
}

export interface Esp32State {
  pins: Record<number, PinState>;
  oledBuffer: number[]; // 128 * 64 monochrome pixels (0 or 1)
  oledActive: boolean;
  neopixels: [number, number, number][]; // 8 LEDs on GPIO 13
  wifi: WifiState;
  lastDhtRead: { temp: number; humidity: number } | null;
  epaperBuffer: number[]; // 200 * 200 pixels (0=paper, 1=black, 2=red)
  epaperActive: boolean;
  epaperRevision: number;
  relayOn: boolean; // Waveshare Relay IN1 (GPIO 16)
  servoAngle: number; // Waveshare Servo PWM (GPIO 17, 0..180 deg)
  lastBmeRead: { temp: number; humidity: number; pressure: number } | null;
  lastImuRead: {
    ax: number;
    ay: number;
    az: number;
    gx: number;
    gy: number;
    gz: number;
    pitch: number;
    roll: number;
  } | null;
  lastDistanceCm: number | null;
  buzzer: { active: boolean; pin: number; freq: number; duty: number };
  httpLog: HttpTrafficEntry[];
  mqttLog: MqttPacketEntry[];
  mqttSubscribed: string[];
  rlcd: WaveshareLcdState; // Waveshare 4.2" RLCD (SPI / QSPI reflective LCD)
  lcds: {
    spi: WaveshareLcdState;
    qspi: WaveshareLcdState;
    rgb: WaveshareLcdState;
    mipi: WaveshareLcdState;
  };
  memFree: number;
}

export interface SerialLine {
  id: string;
  type: 'stdout' | 'stderr' | 'repl-in' | 'repl-out' | 'system';
  text: string;
  timestamp: string;
}

export interface DebugVariableSnapshot {
  name: string;
  value: string;
  type: string;
  scope: 'local' | 'global';
}

export interface DebugPauseState {
  lineNumber: number;
  statementText: string;
  variables: DebugVariableSnapshot[];
  callStack: string[];
}

export interface LessonCheckResult {
  passed: boolean;
  feedback: string;
}

export interface Lesson {
  id: string;
  number: string;
  track:
    | 'First Steps'
    | 'MicroPython Syntax'
    | 'ESP32 Digital & Analog'
    | 'Sensors, Displays & Wi-Fi'
    | 'Waveshare Displays & Sensors';
  title: string;
  summary: string;
  duration: string;
  concepts: string[];
  instructions: string[];
  hint: string;
  starterCode: string;
  solutionCode: string;
  verify: (ctx: {
    code: string;
    outputs: string[];
    state: Esp32State;
  }) => LessonCheckResult;
}

export type SyntaxCategory =
  | 'Keywords & Flow'
  | 'Data Types & Operators'
  | 'Built-in Functions'
  | 'machine Module'
  | 'Timing & System'
  | 'Sensors & Displays'
  | 'Networking';

export type SyntaxPartOfSpeech =
  | 'Keyword'
  | 'Statement'
  | 'Operator'
  | 'Data Type'
  | 'Built-in Function'
  | 'Module'
  | 'Class / Driver';

export interface SyntaxParamDoc {
  name: string;
  meaning: string;
}

export interface SyntaxEntry {
  id: string;
  headword: string;
  partOfSpeech: SyntaxPartOfSpeech;
  category: SyntaxCategory;
  title: string;
  signature: string;
  summary: string;
  pythonDiff?: string;
  params?: SyntaxParamDoc[];
  returns?: string;
  code: string;
  runnable?: boolean;
  notes: string[];
  seeAlso?: string[];
}

export type PinCapabilityFilter =
  | 'all'
  | 'adc'
  | 'pwm'
  | 'touch'
  | 'i2c_spi'
  | 'input_only'
  | 'caution';

export interface Esp32PinInfo {
  gpio: number | null; // null for power/GND/EN
  label: string;
  side: 'left' | 'right';
  index: number; // 1..19 per side on 38-pin DevKitC
  role: string;
  adc?: string;
  touch?: string;
  pwm: boolean;
  rtc?: string;
  inputOnly?: boolean;
  flashPin?: boolean;
  strapping?: boolean;
  note: string;
}
