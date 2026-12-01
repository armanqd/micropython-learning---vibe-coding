import type { Esp32BoardSpec } from '../types/micropython';

export type DiagnosticSeverity = 'error' | 'warning';

export interface SyntaxDiagnostic {
  line: number;
  severity: DiagnosticSeverity;
  code: string;
  message: string;
  suggestion?: string;
}

export interface AutocompleteItem {
  label: string;
  insertText: string;
  kind: 'module' | 'class' | 'method' | 'const' | 'func' | 'snippet';
  detail: string;
}

const KNOWN_MODULES = new Set([
  'machine',
  'time',
  'utime',
  'dht',
  'neopixel',
  'ssd1306',
  'network',
  'esp32',
  'gc',
  'sys',
  'math',
  'random',
  'waveshare_epd',
  'epd1in54',
  'bme280',
  'waveshare',
  'waveshare_lcd',
  'rlcd',
  'st7789',
  'qspi_lcd',
  'rgb_lcd',
  'mipi_dsi',
  'gt911',
  'touch',
  'mpu6050',
  'hcsr04',
  'vl53l0x',
  'rotary',
  'keypad',
  'json',
  'ujson',
  'os',
  'uos',
  'urequests',
  'requests',
  'umqtt',
  'umqtt.simple',
  'ui_helpers',
]);

const MODULE_EXPORTS: Record<string, string[]> = {
  machine: ['Pin', 'PWM', 'ADC', 'I2C', 'SoftI2C', 'SPI', 'UART', 'Timer', 'RTC', 'freq', 'reset', 'unique_id', 'soft_reset', 'deepsleep'],
  time: ['sleep', 'sleep_ms', 'sleep_us', 'ticks_ms', 'ticks_us', 'ticks_diff', 'ticks_add', 'time'],
  utime: ['sleep', 'sleep_ms', 'sleep_us', 'ticks_ms', 'ticks_us', 'ticks_diff', 'ticks_add', 'time'],
  dht: ['DHT22', 'DHT11'],
  neopixel: ['NeoPixel'],
  ssd1306: ['SSD1306_I2C'],
  network: ['WLAN', 'STA_IF', 'AP_IF'],
  esp32: ['hall_sensor', 'raw_temperature'],
  gc: ['mem_free', 'mem_alloc', 'collect'],
  sys: ['platform', 'version', 'implementation'],
  math: ['pi', 'e', 'sin', 'cos', 'tan', 'sqrt', 'pow', 'floor', 'ceil', 'fabs'],
  random: ['randint', 'random', 'choice'],
  waveshare_epd: ['EPD_1in54_V2', 'EPD'],
  epd1in54: ['EPD_1in54_V2', 'EPD'],
  bme280: ['BME280'],
  waveshare: ['Relay', 'Servo', 'EPD_1in54_V2', 'BME280', 'RLCD', 'SPI_LCD', 'QSPI_LCD', 'RGB_LCD', 'MIPI_LCD', 'LCD', 'Buzzer', 'Touch', 'IMU', 'Distance', 'Encoder', 'Keypad', 'RGB565', 'color'],
  waveshare_lcd: ['RLCD', 'SPI_LCD', 'QSPI_LCD', 'RGB_LCD', 'MIPI_LCD', 'LCD', 'RGB565', 'color', 'BLACK', 'WHITE', 'RED', 'GREEN', 'BLUE', 'CYAN', 'YELLOW', 'MAGENTA', 'WAVESHARE_BLUE'],
  rlcd: ['RLCD', 'RLCD_4in2'],
  st7789: ['ST7789', 'SPI_LCD'],
  qspi_lcd: ['QSPI_LCD', 'ST77916'],
  rgb_lcd: ['RGB_LCD', 'RGB565Panel'],
  mipi_dsi: ['MIPI_LCD', 'DSI_Panel'],
  gt911: ['GT911', 'Touch'],
  touch: ['GT911', 'Touch'],
  mpu6050: ['MPU6050'],
  hcsr04: ['HCSR04'],
  vl53l0x: ['VL53L0X'],
  rotary: ['RotaryIRQ', 'Encoder'],
  keypad: ['Keypad4x4'],
  json: ['dumps', 'loads'],
  ujson: ['dumps', 'loads'],
  os: ['listdir', 'remove', 'stat', 'mkdir'],
  uos: ['listdir', 'remove', 'stat', 'mkdir'],
  urequests: ['get', 'post', 'put', 'delete'],
  requests: ['get', 'post', 'put', 'delete'],
  umqtt: ['simple', 'MQTTClient'],
  'umqtt.simple': ['MQTTClient'],
  ui_helpers: ['draw_banner', 'draw_gauge'],
};

const MEMBER_COMPLETIONS: Record<string, AutocompleteItem[]> = {
  machine: [
    { label: 'Pin', insertText: 'Pin(', kind: 'class', detail: 'GPIO digital input/output controller' },
    { label: 'PWM', insertText: 'PWM(Pin(', kind: 'class', detail: 'Hardware PWM generator' },
    { label: 'ADC', insertText: 'ADC(Pin(', kind: 'class', detail: '12-bit analog-to-digital converter' },
    { label: 'I2C', insertText: 'I2C(0, scl=Pin(22), sda=Pin(21))', kind: 'class', detail: 'Two-wire I2C bus master' },
    { label: 'freq()', insertText: 'freq()', kind: 'func', detail: 'Get or set CPU frequency in Hz' },
    { label: 'unique_id()', insertText: 'unique_id()', kind: 'func', detail: '6-byte hardware chip MAC/ID' },
    { label: 'reset()', insertText: 'reset()', kind: 'func', detail: 'Hard reset the ESP32 SoC' },
  ],
  Pin: [
    { label: 'OUT', insertText: 'OUT', kind: 'const', detail: 'Push-pull output mode' },
    { label: 'IN', insertText: 'IN', kind: 'const', detail: 'High-impedance digital input mode' },
    { label: 'PULL_UP', insertText: 'PULL_UP', kind: 'const', detail: 'Enable ~45kΩ internal pull-up' },
    { label: 'PULL_DOWN', insertText: 'PULL_DOWN', kind: 'const', detail: 'Enable internal pull-down' },
    { label: 'OPEN_DRAIN', insertText: 'OPEN_DRAIN', kind: 'const', detail: 'Open-drain output mode' },
  ],
  ADC: [
    { label: 'ATTN_11DB', insertText: 'ATTN_11DB', kind: 'const', detail: 'Full 0–3.3V input range' },
    { label: 'ATTN_6DB', insertText: 'ATTN_6DB', kind: 'const', detail: '0–2.0V attenuation range' },
    { label: 'ATTN_2_5DB', insertText: 'ATTN_2_5DB', kind: 'const', detail: '0–1.5V attenuation range' },
    { label: 'ATTN_0DB', insertText: 'ATTN_0DB', kind: 'const', detail: '0–1.1V unattenuated range' },
    { label: 'WIDTH_12BIT', insertText: 'WIDTH_12BIT', kind: 'const', detail: '0..4095 12-bit resolution' },
  ],
  PWM: [
    { label: 'duty()', insertText: 'duty(', kind: 'method', detail: 'Set 10-bit duty cycle (0..1023)' },
    { label: 'duty_u16()', insertText: 'duty_u16(', kind: 'method', detail: 'Set 16-bit duty cycle (0..65535)' },
    { label: 'freq()', insertText: 'freq(', kind: 'method', detail: 'Get or set PWM carrier frequency (Hz)' },
    { label: 'deinit()', insertText: 'deinit()', kind: 'method', detail: 'Disable PWM output on pin' },
  ],
  time: [
    { label: 'sleep_ms()', insertText: 'sleep_ms(', kind: 'func', detail: 'Delay for milliseconds' },
    { label: 'sleep_us()', insertText: 'sleep_us(', kind: 'func', detail: 'Delay for microseconds' },
    { label: 'sleep()', insertText: 'sleep(', kind: 'func', detail: 'Delay for seconds' },
    { label: 'ticks_ms()', insertText: 'ticks_ms()', kind: 'func', detail: 'Millisecond uptime counter' },
    { label: 'ticks_diff()', insertText: 'ticks_diff(', kind: 'func', detail: 'Overflow-safe tick difference' },
  ],
  utime: [
    { label: 'sleep_ms()', insertText: 'sleep_ms(', kind: 'func', detail: 'Delay for milliseconds' },
    { label: 'ticks_ms()', insertText: 'ticks_ms()', kind: 'func', detail: 'Millisecond uptime counter' },
    { label: 'ticks_diff()', insertText: 'ticks_diff(', kind: 'func', detail: 'Overflow-safe tick difference' },
  ],
  network: [
    { label: 'WLAN()', insertText: 'WLAN(network.STA_IF)', kind: 'class', detail: 'Wi-Fi network interface controller' },
    { label: 'STA_IF', insertText: 'STA_IF', kind: 'const', detail: 'Wi-Fi Station (client) mode' },
    { label: 'AP_IF', insertText: 'AP_IF', kind: 'const', detail: 'Wi-Fi Access Point mode' },
  ],
  dht: [
    { label: 'DHT22()', insertText: 'DHT22(Pin(', kind: 'class', detail: 'DHT22 temperature & humidity sensor' },
    { label: 'DHT11()', insertText: 'DHT11(Pin(', kind: 'class', detail: 'DHT11 temperature & humidity sensor' },
  ],
  ssd1306: [
    { label: 'SSD1306_I2C()', insertText: 'SSD1306_I2C(128, 64, i2c)', kind: 'class', detail: '128x64 monochrome I2C OLED driver' },
  ],
  neopixel: [
    { label: 'NeoPixel()', insertText: 'NeoPixel(Pin(', kind: 'class', detail: 'WS2812B RGB LED strip driver' },
  ],
  esp32: [
    { label: 'hall_sensor()', insertText: 'hall_sensor()', kind: 'func', detail: 'Read internal Hall-effect sensor' },
    { label: 'raw_temperature()', insertText: 'raw_temperature()', kind: 'func', detail: 'Read internal chip temp (°F)' },
  ],
  gc: [
    { label: 'mem_free()', insertText: 'mem_free()', kind: 'func', detail: 'Available heap RAM in bytes' },
    { label: 'mem_alloc()', insertText: 'mem_alloc()', kind: 'func', detail: 'Allocated heap RAM in bytes' },
    { label: 'collect()', insertText: 'collect()', kind: 'func', detail: 'Run MicroPython garbage collector' },
  ],
  sys: [
    { label: 'implementation', insertText: 'implementation', kind: 'const', detail: 'MicroPython version & board info' },
    { label: 'platform', insertText: 'platform', kind: 'const', detail: 'Target port identifier (esp32)' },
    { label: 'version', insertText: 'version', kind: 'const', detail: 'Python language version string' },
  ],
  waveshare_epd: [
    { label: 'EPD_1in54_V2()', insertText: 'EPD_1in54_V2()', kind: 'class', detail: 'Waveshare 1.54" 200x200 e-Paper driver' },
  ],
  bme280: [
    { label: 'BME280()', insertText: 'BME280(i2c=i2c, address=0x76)', kind: 'class', detail: 'Waveshare BME280 temp/humidity/pressure' },
  ],
  waveshare: [
    { label: 'RLCD()', insertText: 'RLCD(protocol="QSPI")', kind: 'class', detail: 'Waveshare 4.2" Reflective LCD (SPI/QSPI)' },
    { label: 'SPI_LCD()', insertText: 'SPI_LCD()', kind: 'class', detail: 'Waveshare 2.4" 4-Wire SPI IPS LCD' },
    { label: 'QSPI_LCD()', insertText: 'QSPI_LCD()', kind: 'class', detail: 'Waveshare 1.85" Quad-SPI D0-D3 LCD' },
    { label: 'RGB_LCD()', insertText: 'RGB_LCD()', kind: 'class', detail: 'Waveshare 4.3" 16-bit Parallel RGB565 LCD' },
    { label: 'MIPI_LCD()', insertText: 'MIPI_LCD()', kind: 'class', detail: 'Waveshare 5" 2-Lane MIPI-DSI LCD' },
    { label: 'Relay()', insertText: 'Relay(Pin(16))', kind: 'class', detail: 'Waveshare 1-Ch Opto Relay controller' },
    { label: 'Servo()', insertText: 'Servo(Pin(17))', kind: 'class', detail: 'Waveshare 50Hz Servo actuator controller' },
    { label: 'Buzzer()', insertText: 'Buzzer(Pin(18))', kind: 'class', detail: 'Piezo buzzer PWM tone driver' },
    { label: 'Touch()', insertText: 'Touch()', kind: 'class', detail: 'GT911 capacitive touch controller (0x5D)' },
    { label: 'IMU()', insertText: 'IMU()', kind: 'class', detail: 'MPU6050 6-axis accel + gyro IMU (0x68)' },
    { label: 'Distance()', insertText: 'Distance()', kind: 'class', detail: 'HC-SR04 / VL53L0X distance sensor' },
    { label: 'Encoder()', insertText: 'Encoder()', kind: 'class', detail: 'KY-040 rotary encoder' },
    { label: 'Keypad()', insertText: 'Keypad()', kind: 'class', detail: '4x4 matrix keypad scanner' },
    { label: 'EPD_1in54_V2()', insertText: 'EPD_1in54_V2()', kind: 'class', detail: 'Waveshare 1.54" e-Paper driver' },
    { label: 'BME280()', insertText: 'BME280(i2c=i2c)', kind: 'class', detail: 'Waveshare BME280 I2C sensor' },
  ],
  waveshare_lcd: [
    { label: 'RLCD()', insertText: 'RLCD(protocol="QSPI")', kind: 'class', detail: 'Waveshare 4.2" Reflective LCD (SPI/QSPI)' },
    { label: 'SPI_LCD()', insertText: 'SPI_LCD()', kind: 'class', detail: 'Waveshare 2.4" ST7789 SPI LCD' },
    { label: 'QSPI_LCD()', insertText: 'QSPI_LCD()', kind: 'class', detail: 'Waveshare 1.85" Quad-SPI LCD' },
    { label: 'RGB_LCD()', insertText: 'RGB_LCD()', kind: 'class', detail: 'Waveshare 4.3" RGB565 Parallel LCD' },
    { label: 'MIPI_LCD()', insertText: 'MIPI_LCD()', kind: 'class', detail: 'Waveshare 5" MIPI-DSI 2-Lane LCD' },
    { label: 'RGB565()', insertText: 'RGB565(255, 180, 0)', kind: 'func', detail: 'Pack RGB color integer' },
  ],
  urequests: [
    { label: 'get()', insertText: 'get("https://api.example.com/sensor")', kind: 'func', detail: 'Perform simulated HTTP GET request' },
    { label: 'post()', insertText: 'post("https://api.example.com/telemetry", json={"ok": True})', kind: 'func', detail: 'Perform simulated HTTP POST request' },
  ],
  requests: [
    { label: 'get()', insertText: 'get("https://api.example.com/sensor")', kind: 'func', detail: 'Perform simulated HTTP GET request' },
    { label: 'post()', insertText: 'post("https://api.example.com/telemetry", json={"ok": True})', kind: 'func', detail: 'Perform simulated HTTP POST request' },
  ],
  os: [
    { label: 'listdir()', insertText: 'listdir("/flash")', kind: 'func', detail: 'List files in /flash or /sd' },
    { label: 'stat()', insertText: 'stat("/sd/telemetry.csv")', kind: 'func', detail: 'Query file size and metadata' },
    { label: 'remove()', insertText: 'remove("/flash/temp.txt")', kind: 'func', detail: 'Delete file from virtual flash/SD' },
  ],
  uos: [
    { label: 'listdir()', insertText: 'listdir("/sd")', kind: 'func', detail: 'List files in /flash or /sd' },
    { label: 'stat()', insertText: 'stat("/sd/telemetry.csv")', kind: 'func', detail: 'Query file size and metadata' },
    { label: 'remove()', insertText: 'remove("/flash/temp.txt")', kind: 'func', detail: 'Delete file from virtual flash/SD' },
  ],
  json: [
    { label: 'dumps()', insertText: 'dumps({"temp": 24.5})', kind: 'func', detail: 'Serialize Python object to JSON string' },
    { label: 'loads()', insertText: 'loads(raw_text)', kind: 'func', detail: 'Parse JSON string into Python dict' },
  ],
  ujson: [
    { label: 'dumps()', insertText: 'dumps({"temp": 24.5})', kind: 'func', detail: 'Serialize Python object to JSON string' },
    { label: 'loads()', insertText: 'loads(raw_text)', kind: 'func', detail: 'Parse JSON string into Python dict' },
  ],
};

const INSTANCE_METHODS: Record<string, AutocompleteItem[]> = {
  PinInstance: [
    { label: 'on()', insertText: 'on()', kind: 'method', detail: 'Set pin output HIGH (3.3V)' },
    { label: 'off()', insertText: 'off()', kind: 'method', detail: 'Set pin output LOW (0V)' },
    { label: 'value()', insertText: 'value()', kind: 'method', detail: 'Read or write digital state (0 or 1)' },
    { label: 'toggle()', insertText: 'toggle()', kind: 'method', detail: 'Invert current output state' },
  ],
  PWMInstance: MEMBER_COMPLETIONS.PWM,
  ADCInstance: [
    { label: 'read()', insertText: 'read()', kind: 'method', detail: 'Read 12-bit sample (0..4095)' },
    { label: 'read_u16()', insertText: 'read_u16()', kind: 'method', detail: 'Read scaled 16-bit sample (0..65535)' },
    { label: 'atten()', insertText: 'atten(ADC.ATTN_11DB)', kind: 'method', detail: 'Set ADC input voltage range' },
  ],
  I2CInstance: [
    { label: 'scan()', insertText: 'scan()', kind: 'method', detail: 'Scan I2C bus and return 7-bit addresses' },
    { label: 'writeto()', insertText: 'writeto(', kind: 'method', detail: 'Write bytes to an I2C slave address' },
    { label: 'readfrom()', insertText: 'readfrom(', kind: 'method', detail: 'Read bytes from an I2C slave address' },
  ],
  OLEDInstance: [
    { label: 'fill()', insertText: 'fill(0)', kind: 'method', detail: 'Clear (0) or fill (1) framebuffer' },
    { label: 'text()', insertText: 'text("Hello", 0, 0)', kind: 'method', detail: 'Draw 8x8 ASCII text at (x, y)' },
    { label: 'rect()', insertText: 'rect(0, 0, 128, 64, 1)', kind: 'method', detail: 'Draw rectangle outline' },
    { label: 'fill_rect()', insertText: 'fill_rect(', kind: 'method', detail: 'Draw filled rectangle' },
    { label: 'hline()', insertText: 'hline(', kind: 'method', detail: 'Draw horizontal line' },
    { label: 'vline()', insertText: 'vline(', kind: 'method', detail: 'Draw vertical line' },
    { label: 'pixel()', insertText: 'pixel(', kind: 'method', detail: 'Set individual pixel at (x, y)' },
    { label: 'show()', insertText: 'show()', kind: 'method', detail: 'Flush framebuffer to OLED display' },
  ],
  DHTInstance: [
    { label: 'measure()', insertText: 'measure()', kind: 'method', detail: 'Trigger new DHT22/11 measurement' },
    { label: 'temperature()', insertText: 'temperature()', kind: 'method', detail: 'Last measured temperature (°C)' },
    { label: 'humidity()', insertText: 'humidity()', kind: 'method', detail: 'Last measured relative humidity (%)' },
  ],
  NeoPixelInstance: [
    { label: 'fill()', insertText: 'fill((0, 180, 110))', kind: 'method', detail: 'Set all pixels to (R, G, B)' },
    { label: 'write()', insertText: 'write()', kind: 'method', detail: 'Transmit pixel colors to LED strip' },
  ],
  WLANInstance: [
    { label: 'active()', insertText: 'active(True)', kind: 'method', detail: 'Power Wi-Fi radio ON or OFF' },
    { label: 'scan()', insertText: 'scan()', kind: 'method', detail: 'Scan nearby Wi-Fi access points' },
    { label: 'connect()', insertText: 'connect("SSID", "password")', kind: 'method', detail: 'Associate with a Wi-Fi AP' },
    { label: 'isconnected()', insertText: 'isconnected()', kind: 'method', detail: 'Return True if Wi-Fi has an IP' },
    { label: 'ifconfig()', insertText: 'ifconfig()', kind: 'method', detail: 'Return (ip, mask, gw, dns) tuple' },
    { label: 'disconnect()', insertText: 'disconnect()', kind: 'method', detail: 'Disconnect from current AP' },
  ],
  EPDInstance: [
    { label: 'init()', insertText: 'init()', kind: 'method', detail: 'Initialize Waveshare e-Paper SPI controller' },
    { label: 'Clear()', insertText: 'Clear(0)', kind: 'method', detail: 'Clear e-Paper to white (0) or black (1)' },
    { label: 'text()', insertText: 'text("WAVESHARE", 20, 20, 1)', kind: 'method', detail: 'Draw text on e-Paper buffer' },
    { label: 'rect()', insertText: 'rect(6, 6, 188, 188, 1)', kind: 'method', detail: 'Draw rectangle outline' },
    { label: 'fill_rect()', insertText: 'fill_rect(', kind: 'method', detail: 'Draw filled rectangle (color 1=black, 2=red)' },
    { label: 'display()', insertText: 'display()', kind: 'method', detail: 'Flush frame buffer to e-Paper panel' },
  ],
  BMEInstance: [
    { label: 'temperature()', insertText: 'temperature()', kind: 'method', detail: 'Read ambient temperature (°C)' },
    { label: 'humidity()', insertText: 'humidity()', kind: 'method', detail: 'Read relative humidity (%)' },
    { label: 'pressure()', insertText: 'pressure()', kind: 'method', detail: 'Read barometric pressure (hPa)' },
    { label: 'values()', insertText: 'values()', kind: 'method', detail: 'Return formatted (temp, pressure, hum) tuple' },
  ],
  ServoInstance: [
    { label: 'angle()', insertText: 'angle(90)', kind: 'method', detail: 'Rotate SG90 servo horn (0..180°)' },
    { label: 'read()', insertText: 'read()', kind: 'method', detail: 'Return current servo angle in degrees' },
  ],
  LcdInstance: [
    { label: 'init()', insertText: 'init()', kind: 'method', detail: 'Initialize Waveshare LCD / RLCD bus' },
    { label: 'fill()', insertText: 'fill(0x0B1526)', kind: 'method', detail: 'Fill working buffer with color' },
    { label: 'clear()', insertText: 'clear(0)', kind: 'method', detail: 'Clear and flush display' },
    { label: 'rect()', insertText: 'rect(6, 6, 148, 108, 0x38BDF8)', kind: 'method', detail: 'Draw rectangle outline' },
    { label: 'fill_rect()', insertText: 'fill_rect(8, 8, 144, 22, 0x0B4EA2)', kind: 'method', detail: 'Draw filled rectangle' },
    { label: 'circle()', insertText: 'circle(80, 60, 24, 0x22D3EE)', kind: 'method', detail: 'Draw circle outline' },
    { label: 'text()', insertText: 'text("WAVESHARE", 12, 12, 0xFFFFFF)', kind: 'method', detail: 'Render text at (x, y)' },
    { label: 'touch()', insertText: 'touch()', kind: 'method', detail: 'Return (pressed, x, y) capacitive touch state' },
    { label: 'get_touch()', insertText: 'get_touch()', kind: 'method', detail: 'Return (x, y) tuple if pressed or None' },
    { label: 'backlight()', insertText: 'backlight(True)', kind: 'method', detail: 'Toggle IPS LED backlight' },
    { label: 'frontlight()', insertText: 'frontlight(True)', kind: 'method', detail: 'Toggle RLCD frontlight' },
    { label: 'show()', insertText: 'show()', kind: 'method', detail: 'Flush frame buffer to panel' },
  ],
  TouchInstance: [
    { label: 'read()', insertText: 'read()', kind: 'method', detail: 'Return list of active (x, y) touch points' },
    { label: 'is_pressed()', insertText: 'is_pressed()', kind: 'method', detail: 'True when touch screen is pressed' },
    { label: 'xy()', insertText: 'xy()', kind: 'method', detail: 'Return current (x, y) tuple' },
  ],
  ImuInstance: [
    { label: 'accel()', insertText: 'accel()', kind: 'method', detail: 'Read (ax, ay, az) acceleration in g' },
    { label: 'gyro()', insertText: 'gyro()', kind: 'method', detail: 'Read (gx, gy, gz) angular velocity in deg/s' },
    { label: 'pitch_roll()', insertText: 'pitch_roll()', kind: 'method', detail: 'Read (pitch, roll) tilt angles in degrees' },
    { label: 'temperature()', insertText: 'temperature()', kind: 'method', detail: 'Read IMU die temperature (°C)' },
  ],
  DistanceInstance: [
    { label: 'distance_cm()', insertText: 'distance_cm()', kind: 'method', detail: 'Measure distance in centimeters' },
    { label: 'distance_mm()', insertText: 'distance_mm()', kind: 'method', detail: 'Measure distance in millimeters' },
  ],
  EncoderInstance: [
    { label: 'value()', insertText: 'value()', kind: 'method', detail: 'Read rotary encoder step position' },
    { label: 'is_pressed()', insertText: 'is_pressed()', kind: 'method', detail: 'True if encoder push switch is pressed' },
  ],
  KeypadInstance: [
    { label: 'scan()', insertText: 'scan()', kind: 'method', detail: 'Return active key label or None' },
    { label: 'get_key()', insertText: 'get_key()', kind: 'method', detail: 'Alias for scan()' },
  ],
  BuzzerInstance: [
    { label: 'tone()', insertText: 'tone(880, 200)', kind: 'method', detail: 'Play piezo frequency in Hz for optional ms' },
    { label: 'off()', insertText: 'off()', kind: 'method', detail: 'Silence PWM buzzer output' },
  ],
  MqttInstance: [
    { label: 'connect()', insertText: 'connect()', kind: 'method', detail: 'Connect to simulated MQTT broker' },
    { label: 'subscribe()', insertText: 'subscribe("esp32/cmd")', kind: 'method', detail: 'Subscribe to MQTT topic' },
    { label: 'publish()', insertText: 'publish("esp32/telemetry", "24.5")', kind: 'method', detail: 'Publish payload to MQTT topic' },
    { label: 'set_callback()', insertText: 'set_callback(on_msg)', kind: 'method', detail: 'Register incoming message callback' },
    { label: 'check_msg()', insertText: 'check_msg()', kind: 'method', detail: 'Poll simulated broker inbox' },
  ],
};

function stripInlineComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const prev = i > 0 ? line[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) return line.slice(0, i);
  }
  return line;
}

function collectImportedSymbols(rawLines: string[]): {
  modules: Set<string>;
  directSymbols: Set<string>;
} {
  const modules = new Set<string>();
  const directSymbols = new Set<string>();

  for (const raw of rawLines) {
    const clean = stripInlineComment(raw).trim();
    if (clean.startsWith('import ')) {
      const parts = clean.slice(7).split(',');
      for (const part of parts) {
        const mod = part.trim().split(/\s+/)[0]?.split('.')[0];
        if (mod) modules.add(mod);
      }
    } else if (clean.startsWith('from ')) {
      const m = clean.match(/^from\s+([a-zA-Z0-9_.]+)\s+import\s+(.+)$/);
      if (m) {
        const modName = m[1];
        const syms = m[2].split(',');
        for (const s of syms) {
          const sym = s.trim().split(/\s+/)[0];
          if (sym === '*') {
            for (const exp of MODULE_EXPORTS[modName] ?? []) {
              directSymbols.add(exp);
            }
          } else if (sym) {
            directSymbols.add(sym);
          }
        }
      }
    }
  }

  return { modules, directSymbols };
}

function maskStrings(line: string): string {
  let out = '';
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const prev = i > 0 ? line[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') {
      inSingle = !inSingle;
      out += "'";
    } else if (ch === '"' && !inSingle && prev !== '\\') {
      inDouble = !inDouble;
      out += '"';
    } else if (inSingle || inDouble) {
      out += ' ';
    } else {
      out += ch;
    }
  }
  return out;
}

export function lintMicroPythonCode(
  code: string,
  boardSpec?: Esp32BoardSpec,
  extraModules?: Set<string>
): SyntaxDiagnostic[] {
  const diagnostics: SyntaxDiagnostic[] = [];
  const rawLines = code.split('\n');
  const { modules: importedModules, directSymbols } = collectImportedSymbols(rawLines);
  const instanceTypes = inferInstanceTypes(code);
  const isKnownModule = (modName: string): boolean =>
    KNOWN_MODULES.has(modName) || Boolean(extraModules?.has(modName));

  let expectIndentAfterLine: number | null = null;
  let expectedParentIndent = 0;
  let inTripleQuote: '"""' | "'''" | null = null;
  let tripleStartLine = 1;
  const openBracketStack: Array<{ ch: string; line: number }> = [];
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const closers: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

  let hasWhileTrue = false;
  let whileTrueLine = 1;
  let hasSleepCall = false;
  let usesOled = false;
  let oledLine = 1;
  let callsOledShow = false;
  let usesNeoPixel = false;
  let neoPixelLine = 1;
  let callsNeoPixelWrite = false;
  let readsDhtValues = false;
  let dhtReadLine = 1;
  let callsDhtMeasure = false;

  for (let idx = 0; idx < rawLines.length; idx++) {
    const lineNum = idx + 1;
    const rawLine = rawLines[idx];

    if (rawLine.includes('\t')) {
      diagnostics.push({
        line: lineNum,
        severity: 'warning',
        code: 'INDENT_TAB',
        message: 'Tab character detected; MicroPython recommends 4 spaces per indent level.',
        suggestion: 'Replace tabs with 4 spaces.',
      });
    }

    // Handle multi-line triple-quoted docstrings/strings cleanly
    if (inTripleQuote) {
      const closeIdx = rawLine.indexOf(inTripleQuote);
      if (closeIdx !== -1) {
        inTripleQuote = null;
      }
      continue;
    }

    const noComment = stripInlineComment(rawLine);
    const trimmed = noComment.trim();
    if (!trimmed) continue;

    // Detect triple-quote start on this line
    const tqDouble = trimmed.indexOf('"""');
    const tqSingle = trimmed.indexOf("'''");
    const firstTq =
      tqDouble !== -1 && (tqSingle === -1 || tqDouble < tqSingle)
        ? '"""'
        : tqSingle !== -1
          ? "'''"
          : null;
    if (firstTq) {
      const startPos = trimmed.indexOf(firstTq);
      const closePos = trimmed.indexOf(firstTq, startPos + 3);
      if (closePos === -1) {
        inTripleQuote = firstTq;
        tripleStartLine = lineNum;
        continue;
      }
    }

    const indent = rawLine.length - rawLine.trimStart().length;
    const wasMultilineContinuation = openBracketStack.length > 0;

    if (expectIndentAfterLine !== null) {
      if (indent <= expectedParentIndent) {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          code: 'INDENT_EXPECTED',
          message: `IndentationError: expected an indented block after line ${expectIndentAfterLine}.`,
          suggestion: 'Indent this line by 4 spaces.',
        });
      }
      expectIndentAfterLine = null;
    } else if (!wasMultilineContinuation && indent > 0 && idx === 0) {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'UNEXPECTED_INDENT',
        message: 'IndentationError: unexpected indent at start of script.',
        suggestion: 'Remove leading spaces on line 1.',
      });
    }

    // Check quotes & brackets (supporting multi-line bracket expressions)
    let inSingle = false;
    let inDouble = false;
    for (let c = 0; c < noComment.length; c++) {
      const ch = noComment[c];
      const prev = c > 0 ? noComment[c - 1] : '';
      if (ch === "'" && !inDouble && prev !== '\\') {
        inSingle = !inSingle;
      } else if (ch === '"' && !inSingle && prev !== '\\') {
        inDouble = !inDouble;
      } else if (!inSingle && !inDouble) {
        if (ch in pairs) {
          openBracketStack.push({ ch, line: lineNum });
        } else if (ch in closers) {
          const top = openBracketStack.pop();
          if (!top || top.ch !== closers[ch]) {
            diagnostics.push({
              line: lineNum,
              severity: 'error',
              code: 'BRACKET_MISMATCH',
              message: `SyntaxError: unmatched '${ch}'.`,
              suggestion: `Check opening/closing brackets around line ${lineNum}.`,
            });
            break;
          }
        }
      }
    }

    if (inSingle || inDouble) {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'UNTERMINATED_STR',
        message: `SyntaxError: unterminated ${inSingle ? 'single' : 'double'}-quoted string literal.`,
        suggestion: `Add closing ${inSingle ? "'" : '"'} quote.`,
      });
    }

    const codeOnly = maskStrings(noComment);
    const trimmedCode = codeOnly.trim();

    // Check C/Arduino/JS habit mistakes outside string literals
    const boolTypos = trimmedCode.match(/\b(true|false|null)\b/);
    if (boolTypos) {
      const fixMap: Record<string, string> = {
        true: 'True',
        false: 'False',
        null: 'None',
      };
      const bad = boolTypos[1];
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'CASE_LITERAL',
        message: `NameError: '${bad}' is not defined in MicroPython.`,
        suggestion: `Use capitalized '${fixMap[bad]}' instead of '${bad}'.`,
      });
    }

    if (/&&|\|\|/.test(trimmedCode)) {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'C_LOGICAL_OP',
        message: "SyntaxError: Python uses 'and' / 'or' instead of '&&' / '||'.",
        suggestion: "Replace '&&' with 'and', or '||' with 'or'.",
      });
    }

    if (/\bPin\.(OUTPUT|INPUT)\b/.test(trimmedCode)) {
      const badConst = trimmedCode.includes('Pin.OUTPUT') ? 'Pin.OUTPUT' : 'Pin.INPUT';
      const rightConst = badConst === 'Pin.OUTPUT' ? 'Pin.OUT' : 'Pin.IN';
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'PIN_CONST_TYPO',
        message: `AttributeError: 'Pin' has no attribute '${badConst.split('.')[1]}'.`,
        suggestion: `Use '${rightConst}' in MicroPython.`,
      });
    }

    if (/^print\s+["'f]/.test(trimmed)) {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'PRINT_PARENS',
        message: "SyntaxError: Missing parentheses in call to 'print'.",
        suggestion: 'Wrap arguments in print(...).',
      });
    }

    if (trimmedCode.endsWith(';') && !trimmedCode.startsWith('import ')) {
      diagnostics.push({
        line: lineNum,
        severity: 'warning',
        code: 'TRAILING_SEMICOLON',
        message: 'Unnecessary semicolon at end of Python statement.',
        suggestion: "Remove trailing ';'.",
      });
    }

    // Check C-style brace blocks like `if (x > 1) {` or `while True {`
    if (/^(?:if|elif|else|for|while|def)\b.*\{\s*$/.test(trimmedCode)) {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'C_STYLE_BRACE',
        message: "SyntaxError: Python uses ':' and indentation instead of '{ }'.",
        suggestion: "Replace '{' with ':' and indent the block body.",
      });
    }

    // Check else if typo
    if (/^else\s+if\b/.test(trimmed)) {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'ELSE_IF_SYNTAX',
        message: "SyntaxError: Python uses 'elif' instead of 'else if'.",
        suggestion: "Replace 'else if' with 'elif'.",
      });
    }

    // Check missing colon on control blocks
    const blockHeaderMatch = trimmed.match(/^(if|elif|else|for|while|def|try|except|finally|class|with)\b(.*)$/);
    if (blockHeaderMatch && !trimmed.endsWith(':') && !trimmedCode.endsWith('{') && openBracketStack.length === 0) {
      const isControlStart =
        trimmed === 'else' ||
        trimmed === 'try' ||
        trimmed === 'finally' ||
        /^(if|elif|while|def|class|with)\s+.+/.test(trimmed) ||
        /^for\s+.+\s+in\s+.+/.test(trimmed) ||
        /^except(\s+.+)?$/.test(trimmed);
      if (isControlStart) {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          code: 'EXPECTED_COLON',
          message: `SyntaxError: expected ':' at the end of '${blockHeaderMatch[1]}' statement.`,
          suggestion: `Add ':' at the end of line ${lineNum}.`,
        });
      }
    }

    // Check assignment inside condition: if x = 1:
    const condMatch = trimmedCode.match(/^(?:if|elif|while)\s+(.+):$/);
    if (condMatch && /(^|[^=!<>])=([^=]|$)/.test(condMatch[1])) {
      diagnostics.push({
        line: lineNum,
        severity: 'error',
        code: 'ASSIGN_IN_COND',
        message: "SyntaxError: invalid '=' inside condition; did you mean '=='?",
        suggestion: "Use '==' for equality comparison.",
      });
    }

    if (
      /^(if|elif|else|for|while|def|try|except|finally|class|with)\b/.test(trimmed) &&
      trimmed.endsWith(':')
    ) {
      expectIndentAfterLine = lineNum;
      expectedParentIndent = indent;
    }

    // Import validation
    if (trimmed.startsWith('import ')) {
      const mods = trimmed.slice(7).split(',').map((s) => s.trim().split(/\s+/)[0]);
      for (const m of mods) {
        const rootMod = m.split('.')[0];
        if (m && !isKnownModule(m) && !isKnownModule(rootMod)) {
          diagnostics.push({
            line: lineNum,
            severity: 'warning',
            code: 'UNKNOWN_MODULE',
            message: `ImportWarning: '${m}' is not in the virtual ESP32 MicroPython runtime.`,
          });
        }
      }
    } else if (trimmed.startsWith('from ')) {
      const fromMatch = trimmed.match(/^from\s+([a-zA-Z0-9_.]+)\s+import\s+(.+)$/);
      if (!fromMatch) {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          code: 'INVALID_FROM_IMPORT',
          message: "SyntaxError: expected 'from <module> import <symbol>'.",
        });
      } else {
        const modName = fromMatch[1];
        const rootMod = modName.split('.')[0];
        if (!isKnownModule(modName) && !isKnownModule(rootMod)) {
          diagnostics.push({
            line: lineNum,
            severity: 'warning',
            code: 'UNKNOWN_MODULE',
            message: `ImportWarning: module '${modName}' is not available in the virtual ESP32 runtime.`,
          });
        } else {
          const validSyms = MODULE_EXPORTS[modName] ?? [];
          const importedSyms = fromMatch[2].split(',').map((s) => s.trim().split(/\s+/)[0]);
          for (const sym of importedSyms) {
            if (sym && sym !== '*' && validSyms.length > 0 && !validSyms.includes(sym)) {
              diagnostics.push({
                line: lineNum,
                severity: 'warning',
                code: 'UNKNOWN_SYMBOL',
                message: `ImportWarning: '${sym}' is not a standard export of '${modName}'.`,
              });
            }
          }
        }
      }
    } else {
      // Missing import detection for common MicroPython APIs
      const directMachine = trimmedCode.match(/\b(Pin|PWM|ADC|I2C|SPI|UART)\s*\(/);
      if (
        directMachine &&
        !trimmedCode.includes(`machine.${directMachine[1]}`) &&
        !directSymbols.has(directMachine[1])
      ) {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          code: 'MISSING_IMPORT',
          message: `NameError: '${directMachine[1]}' is not imported.`,
          suggestion: `Add 'from machine import ${directMachine[1]}' at the top.`,
        });
      }

      const directTime = trimmedCode.match(/\b(sleep_ms|sleep_us|ticks_ms|ticks_diff)\s*\(/);
      if (
        directTime &&
        !trimmedCode.includes(`time.${directTime[1]}`) &&
        !trimmedCode.includes(`utime.${directTime[1]}`) &&
        !directSymbols.has(directTime[1])
      ) {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          code: 'MISSING_IMPORT',
          message: `NameError: '${directTime[1]}' is not imported.`,
          suggestion: `Add 'from time import ${directTime[1]}' at the top.`,
        });
      }

      const modDot = trimmedCode.match(/\b(machine|ssd1306|neopixel|dht|network|gc)\./);
      if (modDot && !importedModules.has(modDot[1])) {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          code: 'MISSING_IMPORT',
          message: `NameError: module '${modDot[1]}' is used before being imported.`,
          suggestion: `Add 'import ${modDot[1]}' at the top.`,
        });
      }
    }

    // Track loop / peripheral workflow patterns
    if (/^while\s+True\s*:/.test(trimmedCode)) {
      hasWhileTrue = true;
      whileTrueLine = lineNum;
    }
    if (/\bsleep(?:_ms|_us)?\s*\(/.test(trimmedCode)) {
      hasSleepCall = true;
    }
    if (/\bSSD1306_I2C\s*\(/.test(trimmedCode) || /\boled\.(?:text|fill|rect|pixel|hline|vline)\s*\(/.test(trimmedCode)) {
      usesOled = true;
      oledLine = lineNum;
    }
    if (/\.show\s*\(\s*\)/.test(trimmedCode)) callsOledShow = true;

    if (/\bNeoPixel\s*\(/.test(trimmedCode) || /\bnp\[/.test(trimmedCode) || /\bnp\.fill\s*\(/.test(trimmedCode)) {
      usesNeoPixel = true;
      neoPixelLine = lineNum;
    }
    if (/\.write\s*\(\s*\)/.test(trimmedCode)) callsNeoPixelWrite = true;

    if (/\.(?:temperature|humidity)\s*\(\s*\)/.test(trimmedCode)) {
      readsDhtValues = true;
      dhtReadLine = lineNum;
    }
    if (/\.measure\s*\(\s*\)/.test(trimmedCode)) callsDhtMeasure = true;

    // PWM duty cycle bounds check (10-bit 0..1023)
    const dutyCall = trimmedCode.match(/\.duty\(\s*(-?\d+)\s*\)/);
    if (dutyCall) {
      const val = Number(dutyCall[1]);
      if (val < 0 || val > 1023) {
        diagnostics.push({
          line: lineNum,
          severity: 'warning',
          code: 'PWM_DUTY_RANGE',
          message: `PWM duty(${val}) is outside 10-bit range (0..1023).`,
          suggestion: 'Clamp duty to 0..1023 or use duty_u16() for 0..65535.',
        });
      }
    }

    // Check Pin vs ADC method mix-ups on inferred instances
    const methodCall = trimmedCode.match(/\b([a-zA-Z_][a-zA-Z0-9_]*)\.(read|value)\s*\(/);
    if (methodCall) {
      const [, obj, meth] = methodCall;
      const objType = instanceTypes[obj];
      if (objType === 'PinInstance' && meth === 'read') {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          code: 'PIN_METHOD_ERR',
          message: `AttributeError: Pin '${obj}' has no '.read()' method.`,
          suggestion: `Use '${obj}.value()' for digital pins.`,
        });
      } else if (objType === 'ADCInstance' && meth === 'value') {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          code: 'ADC_METHOD_ERR',
          message: `AttributeError: ADC '${obj}' has no '.value()' method.`,
          suggestion: `Use '${obj}.read()' or '${obj}.read_u16()'.`,
        });
      }
    }

    // Board-aware hardware validation
    if (boardSpec) {
      if (!boardSpec.wifi && /network\.WLAN\s*\(/.test(trimmedCode)) {
        diagnostics.push({
          line: lineNum,
          severity: 'warning',
          code: 'NO_WIFI_RADIO',
          message: `${boardSpec.name} does not include an integrated Wi-Fi radio; network.WLAN will raise OSError.`,
        });
      }

      const pinMatches = trimmedCode.matchAll(/\bPin\(\s*(\d+)\b/g);
      for (const m of pinMatches) {
        const gpioNum = Number(m[1]);
        const pinMeta = boardSpec.pins.find((p) => p.gpio === gpioNum);
        if (!pinMeta) {
          diagnostics.push({
            line: lineNum,
            severity: 'warning',
            code: 'UNMAPPED_GPIO',
            message: `GPIO ${gpioNum} is not exposed on the ${boardSpec.name} header.`,
          });
        } else {
          if (pinMeta.flashPin) {
            diagnostics.push({
              line: lineNum,
              severity: 'warning',
              code: 'SPI_FLASH_PIN',
              message: `GPIO ${gpioNum} is tied to internal SPI Flash on ${boardSpec.name} — avoid using it for I/O.`,
            });
          }
          if (
            pinMeta.inputOnly &&
            (new RegExp(`Pin\\(\\s*${gpioNum}\\s*,\\s*Pin\\.OUT`).test(trimmedCode) ||
              new RegExp(`PWM\\(\\s*Pin\\(\\s*${gpioNum}\\b`).test(trimmedCode))
          ) {
            diagnostics.push({
              line: lineNum,
              severity: 'error',
              code: 'INPUT_ONLY_GPIO',
              message: `ValueError: GPIO ${gpioNum} is input-only on ${boardSpec.name} and cannot drive OUT or PWM.`,
              suggestion: `Use GPIO ${boardSpec.ledPin} or GPIO ${boardSpec.pwmPin} for output.`,
            });
          }
        }
      }

      const adcMatches = trimmedCode.matchAll(/\bADC\(\s*Pin\(\s*(\d+)\b/g);
      for (const m of adcMatches) {
        const gpioNum = Number(m[1]);
        const pinMeta = boardSpec.pins.find((p) => p.gpio === gpioNum);
        if (pinMeta && !pinMeta.adc) {
          diagnostics.push({
            line: lineNum,
            severity: 'warning',
            code: 'NON_ADC_PIN',
            message: `GPIO ${gpioNum} has no ADC channel on ${boardSpec.name} (try GPIO ${boardSpec.adcPin}).`,
          });
        }
      }
    }
  }

  // End-of-file structural checks
  if (inTripleQuote) {
    diagnostics.push({
      line: tripleStartLine,
      severity: 'error',
      code: 'UNTERMINATED_STR',
      message: `SyntaxError: unterminated ${inTripleQuote} multi-line string started on line ${tripleStartLine}.`,
    });
  }

  if (openBracketStack.length > 0) {
    const last = openBracketStack[openBracketStack.length - 1];
    diagnostics.push({
      line: last.line,
      severity: 'error',
      code: 'UNCLOSED_BRACKET',
      message: `SyntaxError: '${last.ch}' opened on line ${last.line} was never closed.`,
    });
  }

  if (expectIndentAfterLine !== null) {
    diagnostics.push({
      line: expectIndentAfterLine,
      severity: 'error',
      code: 'INDENT_EXPECTED',
      message: `IndentationError: expected an indented block after line ${expectIndentAfterLine}.`,
      suggestion: 'Add an indented statement below this line.',
    });
  }

  // Script-level MicroPython workflow checks
  if (hasWhileTrue && !hasSleepCall) {
    diagnostics.push({
      line: whileTrueLine,
      severity: 'warning',
      code: 'BUSY_LOOP',
      message: "'while True:' loop has no sleep/sleep_ms delay and may starve the REPL.",
      suggestion: 'Add time.sleep_ms(50) inside the loop.',
    });
  }

  if (usesOled && !callsOledShow) {
    diagnostics.push({
      line: oledLine,
      severity: 'warning',
      code: 'OLED_NO_SHOW',
      message: 'OLED framebuffer updated without calling .show() — display will stay blank.',
      suggestion: 'Call oled.show() after drawing.',
    });
  }

  if (usesNeoPixel && !callsNeoPixelWrite) {
    diagnostics.push({
      line: neoPixelLine,
      severity: 'warning',
      code: 'NEOPIXEL_NO_WRITE',
      message: 'NeoPixel colors set without calling .write() — LEDs will not update.',
      suggestion: 'Call np.write() to transmit pixel colors.',
    });
  }

  if (readsDhtValues && !callsDhtMeasure) {
    diagnostics.push({
      line: dhtReadLine,
      severity: 'warning',
      code: 'DHT_NO_MEASURE',
      message: 'DHT temperature/humidity read without calling .measure() first.',
      suggestion: 'Call sensor.measure() before reading values.',
    });
  }

  return diagnostics.sort((a, b) => a.line - b.line);
}

function inferInstanceTypes(code: string): Record<string, string> {
  const map: Record<string, string> = {};
  const lines = code.split('\n');
  for (const line of lines) {
    const clean = stripInlineComment(line).trim();
    const m = clean.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
    if (!m) continue;
    const [, varName, rhs] = m;
    if (/^(?:machine\.)?Pin\s*\(/.test(rhs)) map[varName] = 'PinInstance';
    else if (/^(?:machine\.)?PWM\s*\(/.test(rhs)) map[varName] = 'PWMInstance';
    else if (/^(?:machine\.)?ADC\s*\(/.test(rhs)) map[varName] = 'ADCInstance';
    else if (/^(?:machine\.)?I2C\s*\(/.test(rhs)) map[varName] = 'I2CInstance';
    else if (/^(?:ssd1306\.)?SSD1306_I2C\s*\(/.test(rhs)) map[varName] = 'OLEDInstance';
    else if (/^(?:dht\.)?DHT(?:22|11)\s*\(/.test(rhs)) map[varName] = 'DHTInstance';
    else if (/^(?:neopixel\.)?NeoPixel\s*\(/.test(rhs)) map[varName] = 'NeoPixelInstance';
    else if (/^(?:network\.)?WLAN\s*\(/.test(rhs)) map[varName] = 'WLANInstance';
    else if (/^(?:waveshare_epd\.|waveshare\.)?EPD(?:_1in54_V2)?\s*\(/.test(rhs)) map[varName] = 'EPDInstance';
    else if (/^(?:bme280\.|waveshare\.)?BME280\s*\(/.test(rhs)) map[varName] = 'BMEInstance';
    else if (/^(?:waveshare\.)?Servo\s*\(/.test(rhs)) map[varName] = 'ServoInstance';
    else if (/^(?:waveshare_lcd\.|waveshare\.|rlcd\.|st7789\.|qspi_lcd\.|rgb_lcd\.|mipi_dsi\.)?(?:RLCD(?:_4in2)?|SPI_LCD|QSPI_LCD|RGB_LCD|MIPI_LCD|LCD|ST7789|ST77916|RGB565Panel|DSI_Panel)\s*\(/.test(rhs)) map[varName] = 'LcdInstance';
    else if (/^(?:gt911\.|touch\.|waveshare\.)?(?:GT911|Touch)\s*\(/.test(rhs)) map[varName] = 'TouchInstance';
    else if (/^(?:mpu6050\.|waveshare\.)?(?:MPU6050|IMU)\s*\(/.test(rhs)) map[varName] = 'ImuInstance';
    else if (/^(?:hcsr04\.|vl53l0x\.|waveshare\.)?(?:HCSR04|VL53L0X|Distance)\s*\(/.test(rhs)) map[varName] = 'DistanceInstance';
    else if (/^(?:rotary\.|waveshare\.)?(?:RotaryIRQ|Encoder)\s*\(/.test(rhs)) map[varName] = 'EncoderInstance';
    else if (/^(?:keypad\.|waveshare\.)?(?:Keypad4x4|Keypad)\s*\(/.test(rhs)) map[varName] = 'KeypadInstance';
    else if (/^(?:waveshare\.)?Buzzer\s*\(/.test(rhs)) map[varName] = 'BuzzerInstance';
    else if (/^(?:umqtt(?:\.simple)?\.)?MQTTClient\s*\(/.test(rhs)) map[varName] = 'MqttInstance';
  }
  return map;
}

export function getMicroPythonCompletions(
  code: string,
  cursorPos: number,
  boardSpec?: Esp32BoardSpec,
  forceOpen = false
): { items: AutocompleteItem[]; replaceStart: number } {
  const beforeCursor = code.slice(0, cursorPos);
  const currentLine = beforeCursor.split('\n').pop() ?? '';

  // Dot-member completion: e.g. "Pin.", "machine.", "oled.te"
  const dotMatch = currentLine.match(/([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z0-9_]*)$/);
  if (dotMatch) {
    const [, objName, partial] = dotMatch;
    const partialLower = partial.toLowerCase();
    const replaceStart = cursorPos - partial.length;

    const varTypes = inferInstanceTypes(code);
    const inferredType = varTypes[objName];
    const pool =
      MEMBER_COMPLETIONS[objName] ??
      (inferredType ? INSTANCE_METHODS[inferredType] : undefined) ??
      [];

    const filtered = pool.filter((item) =>
      item.label.toLowerCase().startsWith(partialLower)
    );
    return { items: filtered.slice(0, 8), replaceStart };
  }

  // Word completion
  const wordMatch = currentLine.match(/([a-zA-Z_][a-zA-Z0-9_]*)$/);
  const partial = wordMatch ? wordMatch[1] : '';
  if (!forceOpen && partial.length < 2) {
    return { items: [], replaceStart: cursorPos };
  }

  const partialLower = partial.toLowerCase();
  const replaceStart = cursorPos - partial.length;

  const ledPin = boardSpec?.ledPin ?? 2;
  const pwmPin = boardSpec?.pwmPin ?? 5;
  const adcPin = boardSpec?.adcPin ?? 34;
  const sclPin = boardSpec?.i2cScl ?? 22;
  const sdaPin = boardSpec?.i2cSda ?? 21;

  const baseItems: AutocompleteItem[] = [
    { label: 'from machine import Pin', insertText: 'from machine import Pin, PWM, ADC, I2C', kind: 'snippet', detail: 'Import core ESP32 hardware drivers' },
    { label: 'Pin(..., Pin.OUT)', insertText: `Pin(${ledPin}, Pin.OUT)`, kind: 'class', detail: `Board LED pin (GPIO ${ledPin})` },
    { label: 'PWM(Pin(...))', insertText: `PWM(Pin(${pwmPin}), freq=5000)`, kind: 'class', detail: `PWM channel (GPIO ${pwmPin})` },
    { label: 'ADC(Pin(...))', insertText: `ADC(Pin(${adcPin}))`, kind: 'class', detail: `Analog input (GPIO ${adcPin})` },
    { label: 'I2C(0, scl=..., sda=...)', insertText: `I2C(0, scl=Pin(${sclPin}), sda=Pin(${sdaPin}))`, kind: 'class', detail: `Hardware I2C (${sclPin}/${sdaPin})` },
    { label: 'SSD1306_I2C', insertText: 'ssd1306.SSD1306_I2C(128, 64, i2c)', kind: 'class', detail: '128x64 I2C OLED display' },
    { label: 'DHT22', insertText: `dht.DHT22(Pin(${boardSpec?.dhtPin ?? 4}))`, kind: 'class', detail: 'Temperature & humidity sensor' },
    { label: 'NeoPixel', insertText: `neopixel.NeoPixel(Pin(${boardSpec?.neoPixelPin ?? 13}), 8)`, kind: 'class', detail: '8-LED WS2812B strip' },
    { label: 'sleep_ms()', insertText: 'sleep_ms(200)', kind: 'func', detail: 'Pause execution in milliseconds' },
    { label: 'print()', insertText: 'print(', kind: 'func', detail: 'Write line to Serial REPL output' },
    { label: 'while True:', insertText: 'while True:\n    ', kind: 'snippet', detail: 'Continuous microcontroller loop' },
    { label: 'for i in range():', insertText: 'for i in range(10):\n    ', kind: 'snippet', detail: 'Counted loop over range' },
    { label: 'import time', insertText: 'import time', kind: 'module', detail: 'Timing & sleep utilities' },
    { label: 'import network', insertText: 'import network', kind: 'module', detail: 'ESP32 Wi-Fi STA/AP control' },
    { label: 'import machine', insertText: 'import machine', kind: 'module', detail: 'Low-level GPIO, PWM, ADC, I2C' },
    { label: 'import dht', insertText: 'import dht', kind: 'module', detail: 'DHT11 / DHT22 climate sensors' },
    { label: 'import ssd1306', insertText: 'import ssd1306', kind: 'module', detail: 'OLED display graphics driver' },
    { label: 'import neopixel', insertText: 'import neopixel', kind: 'module', detail: 'WS2812B addressable RGB LEDs' },
    { label: 'import waveshare_epd', insertText: 'import waveshare_epd', kind: 'module', detail: 'Waveshare 1.54" e-Paper driver' },
    { label: 'import waveshare_lcd', insertText: 'import waveshare_lcd', kind: 'module', detail: 'Waveshare RLCD + SPI/QSPI/RGB/MIPI LCDs' },
    { label: 'import bme280', insertText: 'import bme280', kind: 'module', detail: 'Waveshare BME280 climate sensor' },
    { label: 'import waveshare', insertText: 'import waveshare', kind: 'module', detail: 'Waveshare Displays, Relay & Servo drivers' },
    { label: 'import gc', insertText: 'import gc', kind: 'module', detail: 'Garbage collector & mem_free()' },
  ];

  const matched = partial
    ? baseItems.filter((item) => item.label.toLowerCase().includes(partialLower))
    : baseItems;

  return { items: matched.slice(0, 8), replaceStart };
}
