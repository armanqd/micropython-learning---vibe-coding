import type { SyntaxEntry } from '../types/micropython';

export const SYNTAX_LIBRARY: SyntaxEntry[] = [
  {
    id: 'syn-fstrings',
    category: 'Core Syntax',
    title: 'f-Strings & Numeric Formatting',
    signature: 'f"{value:.2f}"  |  f"{index:02d}"',
    summary:
      'MicroPython 1.17+ supports Python 3.6 f-strings with precision and zero-padding specifiers, ideal for compact serial logs and 16-character OLED lines.',
    pythonDiff: 'Supported identically in MicroPython; avoid heavy regex or locale formatting to save RAM.',
    code: `temp = 24.678
adc = 1842
pin = 2
print(f"GPIO {pin:02d} | Temp: {temp:.1f} C | ADC: {adc}")`,
    notes: [
      'Use :.2f to round sensor floats without allocating intermediate format tuples.',
      'Use :02d to keep tabular serial output aligned across single and double digits.',
    ],
  },
  {
    id: 'syn-comprehensions',
    category: 'Core Syntax',
    title: 'List Comprehensions & Tuples',
    signature: '[expr for item in iterable if cond]',
    summary:
      'Transform sensor batches or I2C address lists concisely. Prefer tuples over lists for fixed pin tables because tuples use less heap memory.',
    pythonDiff: 'Identical syntax, though deeply nested comprehensions consume scarce ESP32 SRAM.',
    code: `pins = (2, 4, 5, 13, 14)
raw_samples = [1980, 2045, 2110, 2090]
volts = [round(r * 3.3 / 4095, 2) for r in raw_samples]
print("Pins:", pins)
print("Volts:", volts)`,
    notes: [
      'Tuples like (2, 4, 5) are immutable and allocate fewer heap blocks on ESP32.',
      'Use hex(addr) inside comprehensions to inspect i2c.scan() results cleanly.',
    ],
  },
  {
    id: 'syn-functions',
    category: 'Core Syntax',
    title: 'Functions, Default Args & Clamping',
    signature: 'def map_range(x, in_min, in_max, out_min, out_max):',
    summary:
      'Encapsulate hardware scaling math—such as mapping 12-bit ADC values (0–4095) into 10-bit PWM duty cycles (0–1023)—into reusable helpers.',
    code: `def adc_to_pwm(raw, max_duty=1023):
    scaled = int(raw * max_duty / 4095)
    return max(0, min(max_duty, scaled))

for sample in (0, 1024, 2048, 4095):
    print(f"ADC {sample:4d} -> PWM {adc_to_pwm(sample):4d}")`,
    notes: [
      'Always clamp hardware outputs before calling pwm.duty() so out-of-range inputs do not wrap or raise ValueError.',
    ],
  },
  {
    id: 'mod-pin',
    category: 'machine Module',
    title: 'machine.Pin (Digital I/O)',
    signature: 'Pin(id, mode=Pin.OUT|Pin.IN, pull=Pin.PULL_UP|Pin.PULL_DOWN)',
    summary:
      'Controls digital GPIO direction, internal pull resistors, and HIGH/LOW logic levels (3.3V CMOS on ESP32).',
    pythonDiff: 'ESP32-specific hardware class; GPIOs 34–39 are input-only and lack internal pull-up/pull-down resistors.',
    code: `from machine import Pin
from time import sleep_ms

led = Pin(2, Pin.OUT)
btn = Pin(14, Pin.IN, Pin.PULL_UP)

for _ in range(4):
    led.toggle()
    print("LED:", led.value(), "| Button:", btn.value())
    sleep_ms(150)`,
    notes: [
      'led.on() and led.value(1) both drive 3.3V on the pin.',
      'With Pin.PULL_UP, an unpressed button reads 1 and a pressed button wired to GND reads 0.',
    ],
  },
  {
    id: 'mod-pwm',
    category: 'machine Module',
    title: 'machine.PWM (Pulse Width Modulation)',
    signature: 'PWM(Pin(id), freq=5000, duty=512)',
    summary:
      'Generates square-wave signals for LED dimming, piezo buzzers, DC motor speed control, and 50 Hz hobby servos.',
    pythonDiff: 'ESP32 supports duty(0..1023) for 10-bit control as well as cross-port duty_u16(0..65535).',
    code: `from machine import Pin, PWM
from time import sleep_ms

led_pwm = PWM(Pin(5), freq=5000)
for d in (128, 384, 768, 1023):
    led_pwm.duty(d)
    print(f"PWM 5kHz duty={d} (u16={led_pwm.duty_u16()})")
    sleep_ms(180)`,
    notes: [
      'Use freq=5000 for flicker-free LEDs, or freq=50 with duty ~25..128 for standard 50 Hz servo pulses.',
    ],
  },
  {
    id: 'mod-adc',
    category: 'machine Module',
    title: 'machine.ADC (Analog-to-Digital)',
    signature: 'adc = ADC(Pin(34)); adc.atten(ADC.ATTN_11DB); adc.read()',
    summary:
      'Samples analog voltages on ADC1 pins (GPIO 32–39) at 12-bit resolution (0–4095).',
    pythonDiff: 'Default attenuation only measures up to ~1.1V; always set ADC.ATTN_11DB to measure 0–3.3V.',
    code: `from machine import Pin, ADC

pot = ADC(Pin(34))
pot.atten(ADC.ATTN_11DB)
raw = pot.read()
mv = pot.read_uv() // 1000
print(f"12-bit: {raw} | Voltage: {mv} mV")`,
    notes: [
      'Prefer ADC1 (GPIO 32–39) when using Wi-Fi; ADC2 pins cannot be read while the Wi-Fi radio is active.',
    ],
  },
  {
    id: 'mod-i2c',
    category: 'machine Module',
    title: 'machine.I2C (Two-Wire Bus)',
    signature: 'I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)',
    summary:
      'Communicates with I2C peripherals like SSD1306 OLEDs (0x3C), BME280 sensors (0x76), and RTC modules over two wires.',
    code: `from machine import Pin, I2C

i2c = I2C(0, scl=Pin(22), sda=Pin(21))
found = i2c.scan()
print("Found I2C addresses:", [hex(addr) for addr in found])`,
    notes: [
      'Default ESP32 hardware I2C0 pins are SCL=GPIO 22 and SDA=GPIO 21.',
      'Always call i2c.scan() first when wiring a new module to confirm address and pull-ups.',
    ],
  },
  {
    id: 'mod-spi',
    category: 'machine Module',
    title: 'machine.SPI (High-Speed Serial Bus)',
    signature: 'SPI(1, baudrate=10000000, sck=Pin(14), mosi=Pin(13), miso=Pin(12))',
    summary:
      'High-speed full-duplex synchronous bus for TFT/ST7789 displays, SD cards, LoRa transceivers, and flash chips.',
    pythonDiff: 'ESP32 hardware SPI hosts (SPI(1) / SPI(2)) support DMA transfers up to 40–80 MHz.',
    code: `from machine import Pin, SPI

spi = SPI(1, baudrate=10_000_000, polarity=0, phase=0,
          sck=Pin(14), mosi=Pin(13), miso=Pin(12))
cs = Pin(15, Pin.OUT, value=1)

cs.value(0)
rx = spi.read(4, 0x00)
cs.value(1)
print("SPI RX bytes:", rx)`,
    notes: [
      'Always manage Chip Select (CS) active-low manually around each transaction.',
      'Avoid GPIO 6–11 on classic ESP32 since those pins are wired to internal SPI flash.',
    ],
  },
  {
    id: 'mod-uart',
    category: 'machine Module',
    title: 'machine.UART (Serial Communication)',
    signature: 'UART(2, baudrate=9600, tx=Pin(17), rx=Pin(16))',
    summary:
      'Hardware asynchronous serial ports for GPS receivers, RS-485 industrial adapters, GSM modems, and sensor bridges.',
    pythonDiff: 'UART(0) is bound to the USB REPL; always use UART(1) or UART(2) for external peripherals.',
    code: `from machine import Pin, UART

uart = UART(2, baudrate=115200, tx=Pin(17), rx=Pin(16))
uart.write("AT+GMR\\r\\n")
if uart.any():
    print("UART data:", uart.read())`,
    notes: [
      'Use uart.readline() or check uart.any() before reading so your loop stays responsive.',
    ],
  },
  {
    id: 'mod-timer-irq',
    category: 'machine Module',
    title: 'machine.Timer & Pin.irq (Interrupts)',
    signature: 'tim = Timer(0); tim.init(period=500, mode=Timer.PERIODIC, callback=fn)',
    summary:
      'Triggers non-blocking periodic callbacks and hardware edge interrupts (RISING / FALLING) without polling.',
    pythonDiff: 'Keep ISR callbacks short and avoid allocating large objects; use micropython.schedule() for heavy work.',
    code: `from machine import Pin, Timer

led = Pin(2, Pin.OUT)
tim = Timer(0)

def heartbeat(t):
    led.toggle()

tim.init(period=500, mode=Timer.PERIODIC, callback=heartbeat)
print("Periodic hardware timer started at 500 ms")`,
    notes: [
      'ESP32 provides 4 hardware timers (Timer(0)..Timer(3)) plus Pin.irq() edge triggers on any GPIO.',
      'Call tim.deinit() when stopping background timers cleanly.',
    ],
  },
  {
    id: 'time-utime',
    category: 'Timing & System',
    title: 'utime / time & Wrap-Safe Ticks',
    signature: 'utime.ticks_ms()  |  utime.ticks_diff(now, start)',
    summary:
      'Provides millisecond/microsecond sleeps and monotonic tick counters that avoid 30-bit integer overflow bugs.',
    pythonDiff: 'Standard Python uses time.monotonic(); MicroPython uses ticks_ms() + ticks_diff() for zero-allocation timing.',
    code: `import utime

t0 = utime.ticks_ms()
utime.sleep_ms(150)
dt = utime.ticks_diff(utime.ticks_ms(), t0)
print(f"Elapsed non-blocking delta: {dt} ms")`,
    notes: [
      'Never subtract ticks_ms() values directly with (a - b); always use utime.ticks_diff(a, b) so wrap-around stays safe.',
    ],
  },
  {
    id: 'sys-gc',
    category: 'Timing & System',
    title: 'gc & esp32 Diagnostics',
    signature: 'gc.mem_free()  |  gc.collect()  |  esp32.hall_sensor()',
    summary:
      'Inspect ESP32 heap memory fragmentation, trigger garbage collection, and read on-die diagnostics.',
    pythonDiff: 'gc.mem_free() is a MicroPython-only extension not present in CPython.',
    code: `import gc, sys, esp32

print("Platform:", sys.platform)
print("Free heap before GC:", gc.mem_free(), "bytes")
gc.collect()
print("Free heap after GC:", gc.mem_free(), "bytes")
print("Internal Hall sensor:", esp32.hall_sensor())`,
    notes: [
      'Call gc.collect() periodically in long-running MQTT or HTTP loops to prevent MemoryError.',
    ],
  },
  {
    id: 'lib-dht',
    category: 'Sensors & Displays',
    title: 'dht.DHT22 (Temp & Humidity)',
    signature: 'd = dht.DHT22(Pin(4)); d.measure(); d.temperature()',
    summary:
      'Built-in MicroPython driver for single-wire DHT11 and DHT22 ambient temperature and relative humidity sensors.',
    code: `import dht
from machine import Pin

sensor = dht.DHT22(Pin(4))
sensor.measure()
print(f"Temp: {sensor.temperature():.1f} C")
print(f"Humidity: {sensor.humidity():.1f} %")`,
    notes: [
      'Wait at least 2 seconds between consecutive .measure() calls on physical DHT22 hardware.',
    ],
  },
  {
    id: 'lib-neopixel',
    category: 'Sensors & Displays',
    title: 'neopixel.NeoPixel (WS2812 RGB)',
    signature: 'np = NeoPixel(Pin(13), 8); np[i] = (r, g, b); np.write()',
    summary:
      'Drives addressable WS2812/SK6812 RGB LED strips using strict timing pulses on a single data pin.',
    code: `import neopixel
from machine import Pin

np = neopixel.NeoPixel(Pin(13), 8)
colors = [(220, 38, 38), (217, 119, 6), (5, 150, 105), (2, 132, 199)]
for i in range(8):
    np[i] = colors[i % len(colors)]
np.write()
print("Updated 8 NeoPixels on GPIO 13")`,
    notes: [
      'Pixel updates are staged in RAM until you call np.write().',
    ],
  },
  {
    id: 'lib-ssd1306',
    category: 'Sensors & Displays',
    title: 'ssd1306.SSD1306_I2C (128×64 OLED)',
    signature: 'oled = SSD1306_I2C(128, 64, i2c); oled.text(s, x, y); oled.show()',
    summary:
      'Inherits from MicroPython framebuf to draw crisp bitmap text, lines, rectangles, and pixels on 0.96" OLED screens.',
    code: `from machine import Pin, I2C
import ssd1306

i2c = I2C(0, scl=Pin(22), sda=Pin(21))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)
oled.fill(0)
oled.rect(0, 0, 128, 64, 1)
oled.text("MicroPython", 18, 18)
oled.text("ESP32 OLED", 22, 36)
oled.show()`,
    notes: [
      'The 128x64 monochrome framebuffer uses 1024 bytes of RAM and transfers over I2C on oled.show().',
    ],
  },
  {
    id: 'lib-network',
    category: 'Networking',
    title: 'network.WLAN (Wi-Fi Station & Scan)',
    signature: 'sta = network.WLAN(network.STA_IF); sta.active(True); sta.connect(ssid, pw)',
    summary:
      'Manages the ESP32 2.4 GHz Wi-Fi radio in Station (client) or Access Point mode.',
    pythonDiff: 'ESP32 Wi-Fi supports 2.4 GHz 802.11 b/g/n networks only (no 5 GHz).',
    code: `import network

sta = network.WLAN(network.STA_IF)
sta.active(True)
nets = sta.scan()
for n in nets:
    print(f"SSID: {n[0]} | Ch: {n[2]} | RSSI: {n[3]} dBm")`,
    notes: [
      'Always check sta.isconnected() in a timeout loop before opening sockets or HTTP requests.',
    ],
  },
];
