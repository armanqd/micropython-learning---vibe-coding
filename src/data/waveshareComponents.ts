import type {
  Esp32BoardSpec,
  WaveshareComponentId,
  WaveshareDisplayProtocol,
} from '../types/micropython';

export interface WaveshareComponentSpec {
  id: WaveshareComponentId;
  brand: 'Waveshare';
  sku: string;
  name: string;
  shortName: string;
  category: 'display-eink' | 'display-rlcd' | 'display-lcd' | 'sensor' | 'actuator';
  protocol?: WaveshareDisplayProtocol;
  interfaceLabel: string;
  pinSummary: (board: Esp32BoardSpec) => string;
  voltage: string;
  summary: string;
  accentHex: string;
  sampleCode: (board: Esp32BoardSpec) => string;
}

export const DEFAULT_MOUNTED_WAVESHARE: WaveshareComponentId[] = [
  'ws-epaper',
  'ws-bme280',
  'ws-relay',
  'ws-servo',
  'ws-rlcd',
  'ws-lcd-spi',
  'ws-lcd-qspi',
  'ws-lcd-rgb',
  'ws-lcd-mipi',
];

export const WAVESHARE_COMPONENTS: WaveshareComponentSpec[] = [
  {
    id: 'ws-epaper',
    brand: 'Waveshare',
    sku: '1.54inch e-Paper Module (V2)',
    name: 'Waveshare 1.54" e-Paper (200×200)',
    shortName: '1.54" e-Paper',
    category: 'display-eink',
    protocol: 'SPI',
    interfaceLabel: 'SPI · 200×200',
    pinSummary: () => 'CS 15 · DC 27 · RST 26 · BUSY 25',
    voltage: '3.3V SPI',
    summary:
      'Ultra-low-power 200×200 electronic ink display on Waveshare blue PCB with SPI bus and persistent image retention.',
    accentHex: '#0B4EA2',
    sampleCode: (board) => `from machine import Pin, SPI
import waveshare_epd

# Waveshare 1.54inch e-Paper Module (V2) on ${board.name}
epd = waveshare_epd.EPD_1in54_V2()
epd.init()
epd.Clear(0)

epd.rect(6, 6, 188, 188, 1)
epd.fill_rect(14, 14, 172, 34, 1)
epd.text("WAVESHARE", 34, 24, 0)
epd.text("1.54 e-Paper", 24, 68, 1)
epd.text("${board.name}", 24, 96, 1)
epd.hline(20, 120, 160, 2)
epd.text("Zero Power Hold", 20, 138, 2)
epd.display()
print("Waveshare 1.54 e-Paper updated!")`,
  },
  {
    id: 'ws-rlcd',
    brand: 'Waveshare',
    sku: 'ESP32-S3-RLCD-4.2 (Reflective LCD)',
    name: 'Waveshare 4.2" RLCD (SPI / QSPI)',
    shortName: '4.2" RLCD',
    category: 'display-rlcd',
    protocol: 'SPI',
    interfaceLabel: 'SPI/QSPI · Reflective',
    pinSummary: () => 'SCK 12 · MOSI 11 · CS 10 · DC 9 · BL 46',
    voltage: '3.3V · Low-Power Reflective',
    summary:
      'Sunlight-readable 4.2" Waveshare Reflective LCD (RLCD) supporting SPI and QSPI fast refresh with switchable frontlight.',
    accentHex: '#0B4EA2',
    sampleCode: (board) => `import waveshare_lcd

# Waveshare 4.2" Reflective LCD (RLCD) — SPI / QSPI
rlcd = waveshare_lcd.RLCD(protocol="QSPI")
rlcd.init()
rlcd.frontlight(True)
rlcd.clear(0)

rlcd.rect(4, 4, 152, 112, 1)
rlcd.fill_rect(8, 8, 144, 22, 1)
rlcd.text("WAVESHARE RLCD", 14, 14, 0)
rlcd.text("4.2in Reflective", 12, 40, 1)
rlcd.text("Bus: QSPI Fast", 12, 56, 1)
rlcd.text("${board.name}", 12, 74, 1)
rlcd.hline(12, 92, 136, 1)
rlcd.text("SUNLIGHT READY", 14, 98, 1)
rlcd.show()
print("Waveshare 4.2 RLCD updated (QSPI + Frontlight ON)")`,
  },
  {
    id: 'ws-lcd-spi',
    brand: 'Waveshare',
    sku: '2.4inch IPS LCD Module (ST7789)',
    name: 'Waveshare 2.4" SPI LCD (ST7789)',
    shortName: 'SPI LCD',
    category: 'display-lcd',
    protocol: 'SPI',
    interfaceLabel: '4-Wire SPI · IPS',
    pinSummary: () => 'CLK 18 · MOSI 23 · CS 5 · DC 16 · RST 17',
    voltage: '3.3V / 5V · 4-Wire SPI',
    summary:
      'Waveshare 2.4" ST7789 full-color IPS TFT LCD over 4-wire hardware SPI with hardware backlight pin.',
    accentHex: '#0B4EA2',
    sampleCode: (board) => `import waveshare_lcd

# Waveshare 2.4" SPI LCD (ST7789 4-Wire SPI)
lcd = waveshare_lcd.SPI_LCD()
lcd.init()
lcd.fill(0x0B1526)
lcd.fill_rect(0, 0, 160, 22, 0x0B4EA2)
lcd.text("WS 2.4 SPI LCD", 10, 7, 0xFFFFFF)
lcd.rect(8, 30, 144, 82, 0x38BDF8)
lcd.text("Proto: 4W-SPI", 16, 40, 0x38BDF8)
lcd.text("MCU: ${board.name}", 16, 56, 0xF8FAFC)
lcd.fill_rect(16, 76, 36, 22, 0xEF4444)
lcd.fill_rect(60, 76, 36, 22, 0x22C55E)
lcd.fill_rect(104, 76, 36, 22, 0x3B82F6)
lcd.show()
print("Waveshare SPI LCD frame flushed")`,
  },
  {
    id: 'ws-lcd-qspi',
    brand: 'Waveshare',
    sku: '1.85inch QSPI IPS LCD (ST77916)',
    name: 'Waveshare 1.85" QSPI LCD (Quad-SPI)',
    shortName: 'QSPI LCD',
    category: 'display-lcd',
    protocol: 'QSPI',
    interfaceLabel: 'Quad-SPI · D0–D3',
    pinSummary: () => 'CLK 9 · CS 10 · D0..D3 IO11..14',
    voltage: '3.3V · 80 MHz Quad-SPI',
    summary:
      'High-speed 4-lane Quad-SPI (SIO0–SIO3) Waveshare IPS LCD for smooth DMA gauge and telemetry rendering.',
    accentHex: '#0B4EA2',
    sampleCode: (board) => `import waveshare_lcd

# Waveshare 1.85" QSPI LCD (4-Lane Quad-SPI DMA)
qspi = waveshare_lcd.QSPI_LCD()
qspi.init()
qspi.fill(0x090D16)
qspi.rect(4, 4, 152, 112, 0x06B6D4)
qspi.fill_rect(4, 4, 152, 20, 0x0E7490)
qspi.text("WS QSPI 4-LANE", 12, 10, 0xFFFFFF)
qspi.circle(52, 70, 26, 0x22D3EE)
qspi.fill_circle(52, 70, 12, 0x10B981)
qspi.text("80MHz", 92, 48, 0xFDE047)
qspi.text("D0-D3", 92, 66, 0xE2E8F0)
qspi.text("${board.name}", 92, 84, 0x94A3B8)
qspi.show()
print("Waveshare QSPI LCD updated via D0-D3!")`,
  },
  {
    id: 'ws-lcd-rgb',
    brand: 'Waveshare',
    sku: '4.3inch RGB565 Touch LCD (ST7262)',
    name: 'Waveshare 4.3" RGB Parallel LCD',
    shortName: 'RGB LCD',
    category: 'display-lcd',
    protocol: 'RGB',
    interfaceLabel: '16-bit RGB565 · DE',
    pinSummary: () => 'PCLK 7 · HSYNC 46 · VSYNC 3 · DE 5 · RGB565',
    voltage: '5V BL · 40-Pin FPC',
    summary:
      '40-pin 16-bit parallel RGB565 Waveshare panel driven by continuous LCD_CAM sync clocks (HSYNC, VSYNC, DE, PCLK).',
    accentHex: '#0B4EA2',
    sampleCode: (board) => `import waveshare_lcd

# Waveshare 4.3" Parallel RGB565 LCD (HSYNC/VSYNC/DE/PCLK)
rgb = waveshare_lcd.RGB_LCD()
rgb.init()
rgb.fill(0x111827)
rgb.fill_rect(0, 0, 160, 22, 0x1D4ED8)
rgb.text("WS RGB565 PARALLEL", 6, 7, 0xFFFFFF)
for i in range(6):
    cols = [0xEF4444, 0xF97316, 0xEAB308, 0x22C55E, 0x06B6D4, 0x8B5CF6]
    rgb.fill_rect(8 + i * 24, 32, 22, 26, cols[i])
rgb.text("16-BIT PCLK/DE", 12, 68, 0xF8FAFC)
rgb.text("40-PIN FPC BUS", 12, 84, 0xFDE047)
rgb.text("${board.name}", 12, 100, 0x93C5FD)
rgb.show()
print("Waveshare RGB565 Parallel LCD active!")`,
  },
  {
    id: 'ws-lcd-mipi',
    brand: 'Waveshare',
    sku: '5inch MIPI-DSI IPS Display (EK79007)',
    name: 'Waveshare 5" MIPI-DSI LCD',
    shortName: 'MIPI LCD',
    category: 'display-lcd',
    protocol: 'MIPI',
    interfaceLabel: '2-Lane MIPI-DSI',
    pinSummary: () => 'DSI_CLK± · D0± · D1± · I2C Touch',
    voltage: '5V / 3.3V · FFC DSI',
    summary:
      'High-bandwidth 2-lane differential MIPI-DSI Waveshare IPS display over a 15-pin shielded FFC ribbon (ESP32-P4 class).',
    accentHex: '#0B4EA2',
    sampleCode: (board) => `import waveshare_lcd

# Waveshare 5" MIPI-DSI IPS LCD (2-Lane Differential DSI)
mipi = waveshare_lcd.MIPI_LCD()
mipi.init()
mipi.fill(0x090F1A)
mipi.fill_rect(0, 0, 160, 22, 0x6D28D9)
mipi.text("WS MIPI-DSI 2L", 10, 7, 0xFFFFFF)
mipi.rect(6, 28, 148, 84, 0xA855F7)
mipi.fill_circle(118, 70, 20, 0xEC4899)
mipi.circle(118, 70, 26, 0x38BDF8)
mipi.text("DSI CLK+D0+D1", 12, 42, 0xE9D5FF)
mipi.text("Diff HighSpeed", 12, 60, 0x38BDF8)
mipi.text("${board.name}", 12, 82, 0xF8FAFC)
mipi.show()
print("Waveshare 2-Lane MIPI-DSI frame active!")`,
  },
  {
    id: 'ws-bme280',
    brand: 'Waveshare',
    sku: 'BME280 Environmental Sensor',
    name: 'Waveshare BME280 Sensor (I2C 0x76)',
    shortName: 'BME280 Sensor',
    category: 'sensor',
    interfaceLabel: 'I2C · 0x76',
    pinSummary: (board) => `SCL ${board.i2cScl} · SDA ${board.i2cSda}`,
    voltage: '3.3V / 5V I2C',
    summary:
      'Precision Bosch BME280 breakout measuring temperature, relative humidity, and barometric pressure over I2C.',
    accentHex: '#0B4EA2',
    sampleCode: (board) => `from machine import Pin, I2C
import bme280

# Waveshare BME280 Sensor on ${board.name} I2C bus
i2c = I2C(0, scl=Pin(${board.i2cScl}), sda=Pin(${board.i2cSda}))
print("I2C devices:", [hex(a) for a in i2c.scan()])

sensor = bme280.BME280(i2c=i2c, address=0x76)
t = sensor.temperature()
h = sensor.humidity()
p = sensor.pressure()
print(f"Temp: {t:.1f} C | Hum: {h:.0f} % | Press: {p:.1f} hPa")`,
  },
  {
    id: 'ws-relay',
    brand: 'Waveshare',
    sku: 'RPi/ESP32 1-Ch Relay Board',
    name: 'Waveshare 1-Ch Opto Relay Module',
    shortName: '1-Ch Relay',
    category: 'actuator',
    interfaceLabel: 'GPIO 16 · NO/NC',
    pinSummary: () => 'IN1 GPIO 16',
    voltage: '3.3V Logic · 10A',
    summary:
      'Photo-coupled isolated power relay with screw terminals (NO/COM/NC) and live status LED on Waveshare blue PCB.',
    accentHex: '#0B4EA2',
    sampleCode: () => `from machine import Pin
from time import sleep_ms

# Waveshare 1-Ch Opto-Isolated Relay on GPIO 16
relay = Pin(16, Pin.OUT)

for i in range(3):
    relay.on()
    print("Relay IN1 HIGH -> NO/COM CLOSED")
    sleep_ms(350)
    relay.off()
    print("Relay IN1 LOW  -> NO/COM OPEN")
    sleep_ms(250)`,
  },
  {
    id: 'ws-servo',
    brand: 'Waveshare',
    sku: 'Servo Driver + SG90 Actuator',
    name: 'Waveshare PWM Servo Driver (0–180°)',
    shortName: 'Servo Driver',
    category: 'actuator',
    interfaceLabel: 'PWM 50Hz · IO17',
    pinSummary: () => 'SIG GPIO 17',
    voltage: '5V V+ · 3.3V PWM',
    summary:
      'Waveshare 50 Hz servo driver breakout driving an SG90 micro actuator across 0°–180° in real time.',
    accentHex: '#0B4EA2',
    sampleCode: () => `from machine import Pin
from time import sleep_ms
import waveshare

# Waveshare Servo Driver on GPIO 17
servo = waveshare.Servo(Pin(17))

for angle in [0, 45, 90, 135, 180, 90]:
    servo.angle(angle)
    print(f"Servo horn -> {angle} deg")
    sleep_ms(220)`,
  },
];

export function getWaveshareById(id: WaveshareComponentId): WaveshareComponentSpec {
  return WAVESHARE_COMPONENTS.find((c) => c.id === id) ?? WAVESHARE_COMPONENTS[0];
}
