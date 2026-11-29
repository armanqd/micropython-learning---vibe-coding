import type { Esp32BoardId, Esp32BoardSpec } from '../types/micropython';

export type ProjectCategory =
  | 'Lighting & PWM'
  | 'Sensors & Telemetry'
  | 'Displays & UI'
  | 'Smart Home'
  | 'Wireless & IoT';

export type ProjectDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface ProjectWiringPin {
  component: string;
  boardPin: string;
  notes: string;
}

export interface MicroPythonProject {
  id: string;
  title: string;
  category: ProjectCategory;
  difficulty: ProjectDifficulty;
  duration: string;
  summary: string;
  components: string[];
  recommendedBoards: Esp32BoardId[];
  steps: string[];
  getWiring: (board: Esp32BoardSpec) => ProjectWiringPin[];
  getCode: (board: Esp32BoardSpec) => string;
}

export const PROJECT_LIBRARY: MicroPythonProject[] = [
  {
    id: 'proj-smart-nightlight',
    title: 'Adaptive PWM Nightlight Dimmer',
    category: 'Lighting & PWM',
    difficulty: 'Beginner',
    duration: '15 min',
    summary:
      'Samples a 12-bit analog voltage divider on the ADC pin and smoothly scales LED brightness with 5 kHz PWM.',
    components: ['ESP32 DevKit', 'LED + 220Ω Resistor', '10kΩ Potentiometer'],
    recommendedBoards: ['esp32', 'esp32-s3', 'esp32-c3', 'esp32-c6', 'esp32-s2'],
    steps: [
      'Wire the potentiometer outer pins to 3V3 and GND, and the center wiper to the ADC pin.',
      'Connect the LED anode (+) through a 220Ω resistor to the PWM pin and cathode (-) to GND.',
      'Run the script and turn the potentiometer slider to sweep PWM duty cycle from 0% to 100%.',
    ],
    getWiring: (board) => [
      { component: 'Potentiometer Wiper', boardPin: `GPIO ${board.adcPin}`, notes: '12-bit ADC input (0–3.3V)' },
      { component: 'LED Anode (+ 220Ω)', boardPin: `GPIO ${board.pwmPin}`, notes: '5 kHz PWM output' },
      { component: 'Common Ground', boardPin: 'GND', notes: 'Shared ground rail' },
    ],
    getCode: (board) => `from machine import Pin, ADC, PWM
from time import sleep_ms

pot = ADC(Pin(${board.adcPin}))
pot.atten(ADC.ATTN_11DB)
led = PWM(Pin(${board.pwmPin}), freq=5000)

print("Nightlight dimmer ready on ${board.name}")

for sample in range(12):
    raw = pot.read()
    duty = int(raw * 1023 / 4095)
    led.duty(duty)
    pct = round(duty * 100 / 1023)
    print(f"[{sample + 1:02d}] ADC={raw} -> Brightness={pct}%")
    sleep_ms(220)`,
  },
  {
    id: 'proj-oled-weather',
    title: 'OLED Environmental Weather Station',
    category: 'Sensors & Telemetry',
    difficulty: 'Intermediate',
    duration: '25 min',
    summary:
      'Reads DHT22 temperature and relative humidity, computes comfort status, and renders crisp graphics on an SSD1306 I2C OLED.',
    components: ['ESP32 DevKit', 'DHT22 Sensor', 'SSD1306 128×64 OLED', '10kΩ Pull-up'],
    recommendedBoards: ['esp32', 'esp32-s3', 'esp32-c6', 'esp32-c5', 'esp32-p4'],
    steps: [
      'Connect OLED VCC/GND to 3V3/GND and wire SCL and SDA to the board hardware I2C pins.',
      'Connect DHT22 VCC to 3V3, GND to GND, and DATA to the sensor GPIO pin.',
      'Adjust temperature and humidity sliders in the Virtual Board stage while the live loop refreshes.',
    ],
    getWiring: (board) => [
      { component: 'DHT22 DATA', boardPin: `GPIO ${board.dhtPin}`, notes: 'Single-wire digital sensor' },
      { component: 'OLED SCL', boardPin: `GPIO ${board.i2cScl}`, notes: 'I2C clock line' },
      { component: 'OLED SDA', boardPin: `GPIO ${board.i2cSda}`, notes: 'I2C data line' },
      { component: 'Power Rails', boardPin: '3V3 / GND', notes: 'Shared 3.3V logic power' },
    ],
    getCode: (board) => `from machine import Pin, I2C
import dht, ssd1306
from time import sleep_ms

sensor = dht.DHT22(Pin(${board.dhtPin}))
i2c = I2C(0, scl=Pin(${board.i2cScl}), sda=Pin(${board.i2cSda}))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)

while True:
    sensor.measure()
    t = sensor.temperature()
    h = sensor.humidity()
    status = "HOT" if t > 30 else "COOL" if t < 18 else "COMFORT"

    oled.fill(0)
    oled.rect(0, 0, 128, 64, 1)
    oled.text("${board.name}", 6, 6)
    oled.hline(4, 17, 120, 1)
    oled.text(f"Temp: {t:.1f} C", 8, 24)
    oled.text(f"Hum : {h:.1f} %", 8, 36)
    oled.text(f"Mode: {status}", 8, 49)
    oled.show()
    print(f"Temp={t:.1f}C Hum={h:.1f}% ({status})")
    sleep_ms(400)`,
  },
  {
    id: 'proj-beacon-button',
    title: 'Tactile Beacon & Alert Controller',
    category: 'Lighting & PWM',
    difficulty: 'Beginner',
    duration: '15 min',
    summary:
      'Uses an active-low pushbutton with internal pull-up to switch between calm green standby and red NeoPixel alert flashes.',
    components: ['ESP32 DevKit', 'Tactile Pushbutton', 'WS2812B 8-LED Strip'],
    recommendedBoards: ['esp32', 'esp32-c3', 'esp32-c6', 'esp32-h2', 'esp32-s3'],
    steps: [
      'Wire the tactile pushbutton between the button GPIO and GND (no external resistor needed).',
      'Connect the NeoPixel DIN line to the NeoPixel GPIO and power from 5V and GND.',
      'Hold the Pushbutton switch on the Virtual ESP32 stage to trigger the red strobe alert.',
    ],
    getWiring: (board) => [
      { component: 'Pushbutton', boardPin: `GPIO ${board.buttonPin}`, notes: 'Pin.IN + Pin.PULL_UP' },
      { component: 'NeoPixel DIN', boardPin: `GPIO ${board.neoPixelPin}`, notes: '8x WS2812B data bus' },
      { component: 'Status LED', boardPin: `GPIO ${board.ledPin}`, notes: 'Onboard indicator LED' },
    ],
    getCode: (board) => `from machine import Pin
import neopixel
from time import sleep_ms

btn = Pin(${board.buttonPin}, Pin.IN, Pin.PULL_UP)
led = Pin(${board.ledPin}, Pin.OUT)
np = neopixel.NeoPixel(Pin(${board.neoPixelPin}), 8)

print("Hold button on GPIO ${board.buttonPin} to trigger alert mode.")

while True:
    pressed = btn.value() == 0
    led.value(1 if pressed else 0)
    color = (230, 35, 45) if pressed else (0, 155, 110)
    np.fill(color)
    np.write()
    sleep_ms(140)`,
  },
  {
    id: 'proj-neopixel-vu',
    title: 'Analog NeoPixel Level Meter',
    category: 'Displays & UI',
    difficulty: 'Intermediate',
    duration: '20 min',
    summary:
      'Maps potentiometer voltage across an 8-LED WS2812B bar with classic green, amber, and red peak segments.',
    components: ['ESP32 DevKit', '10kΩ Potentiometer', '8x WS2812B NeoPixel Bar'],
    recommendedBoards: ['esp32', 'esp32-s3', 'esp32-c6', 'esp32-h2', 'esp32-e22'],
    steps: [
      'Wire the potentiometer to 3V3, GND, and the ADC pin.',
      'Connect NeoPixel VCC to 5V, GND to GND, and DIN to the NeoPixel data pin.',
      'Drag the Potentiometer slider to watch pixels light proportionally with threshold colors.',
    ],
    getWiring: (board) => [
      { component: 'Potentiometer Wiper', boardPin: `GPIO ${board.adcPin}`, notes: '0..4095 analog level' },
      { component: 'NeoPixel DIN', boardPin: `GPIO ${board.neoPixelPin}`, notes: 'Addressable RGB stream' },
      { component: 'Supply Rails', boardPin: '5V / 3V3 / GND', notes: '3V3 for pot, 5V for LEDs' },
    ],
    getCode: (board) => `from machine import Pin, ADC
import neopixel
from time import sleep_ms

pot = ADC(Pin(${board.adcPin}))
pot.atten(ADC.ATTN_11DB)
np = neopixel.NeoPixel(Pin(${board.neoPixelPin}), 8)

while True:
    lit = round(pot.read() / 4095 * 8)
    for i in range(8):
        if i < lit:
            np[i] = (220, 38, 38) if i >= 6 else (245, 158, 11) if i >= 4 else (16, 185, 129)
        else:
            np[i] = (0, 0, 0)
    np.write()
    sleep_ms(120)`,
  },
  {
    id: 'proj-wifi-auditor',
    title: 'Wi-Fi Channel Scanner & RSSI Logger',
    category: 'Wireless & IoT',
    difficulty: 'Intermediate',
    duration: '20 min',
    summary:
      'Activates the station radio interface, scans nearby access points (including 5/6 GHz on Wi-Fi 6/6E boards), and logs connection telemetry.',
    components: ['Wi-Fi Enabled ESP32 Board', 'USB Serial Cable'],
    recommendedBoards: ['esp32', 'esp32-s3', 'esp32-c3', 'esp32-c5', 'esp32-c6', 'esp32-c61', 'esp32-s31', 'esp32-e22'],
    steps: [
      'Select a Wi-Fi capable ESP32 board (such as ESP32, ESP32-C5, ESP32-C6, or ESP32-S3).',
      'Open the Serial Monitor overlay to inspect channel, RSSI signal dBm, and heap memory logs.',
      'Verify that the onboard LED turns ON once the STA_IF interface gets an IP address.',
    ],
    getWiring: (board) => [
      { component: 'Onboard RF Antenna', boardPin: 'Integrated PCB/u.FL', notes: board.wifi ?? 'No Wi-Fi on this chip' },
      { component: 'Status Indicator', boardPin: `GPIO ${board.ledPin}`, notes: 'Lit when Wi-Fi connected' },
      { component: 'Host Telemetry', boardPin: board.usb, notes: 'Serial REPL output' },
    ],
    getCode: (board) =>
      board.wifi
        ? `import network, gc
from machine import Pin

led = Pin(${board.ledPin}, Pin.OUT)
sta = network.WLAN(network.STA_IF)
sta.active(True)

print("Scanning RF bands on ${board.name} (${board.wifi})...")
for ssid, bssid, ch, rssi, auth, hidden in sta.scan():
    bars = "#" * max(1, min(8, (rssi + 95) // 6))
    print(f"{ssid:20} ch={ch:02d} {rssi:4d} dBm [{bars}]")

sta.connect("Workshop_WiFi", "micropython")
if sta.isconnected():
    led.on()
    print("Connected IP:", sta.ifconfig()[0])
    print("Free heap:", gc.mem_free(), "bytes")`
        : `import machine, sys, gc

# Note: ${board.name} has no integrated Wi-Fi radio (${board.ieee802154 ? '802.15.4 Zigbee/Thread + BLE' : 'Wired high-performance MCU'}).
print("Board:", "${board.name}")
print("CPU Clock:", machine.freq() // 1000000, "MHz")
print("Runtime:", sys.implementation)
print("Free RAM:", gc.mem_free(), "bytes")`,
  },
  {
    id: 'proj-thermal-alarm',
    title: 'Smart Thermal Guard & OLED Alert',
    category: 'Smart Home',
    difficulty: 'Intermediate',
    duration: '25 min',
    summary:
      'Monitors ambient temperature from a DHT22 sensor, triggers an audible/visual LED alarm above 30°C, and shows live thresholds on OLED.',
    components: ['ESP32 DevKit', 'DHT22 Sensor', 'SSD1306 OLED', 'NeoPixel Bar'],
    recommendedBoards: ['esp32', 'esp32-s3', 'esp32-c6', 'esp32-c5', 'esp32-s31'],
    steps: [
      'Wire the DHT22 sensor, I2C OLED display, and NeoPixel indicator strip to the board.',
      'Run the project and raise the DHT22 Temperature slider above 30°C to trip the thermal alert.',
      'Observe the OLED alert banner, NeoPixels turning red, and Serial Monitor warnings.',
    ],
    getWiring: (board) => [
      { component: 'DHT22 DATA', boardPin: `GPIO ${board.dhtPin}`, notes: 'Ambient temp & humidity' },
      { component: 'OLED I2C', boardPin: `SCL ${board.i2cScl} / SDA ${board.i2cSda}`, notes: 'Alert readout display' },
      { component: 'NeoPixel Alarm', boardPin: `GPIO ${board.neoPixelPin}`, notes: 'Green nominal / Red trip' },
      { component: 'Onboard LED', boardPin: `GPIO ${board.ledPin}`, notes: 'Mirror alarm state' },
    ],
    getCode: (board) => `from machine import Pin, I2C
import dht, ssd1306, neopixel
from time import sleep_ms

sensor = dht.DHT22(Pin(${board.dhtPin}))
i2c = I2C(0, scl=Pin(${board.i2cScl}), sda=Pin(${board.i2cSda}))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)
np = neopixel.NeoPixel(Pin(${board.neoPixelPin}), 8)
alarm_led = Pin(${board.ledPin}, Pin.OUT)

THRESHOLD = 30.0

while True:
    sensor.measure()
    t = sensor.temperature()
    over = t >= THRESHOLD
    alarm_led.value(1 if over else 0)
    np.fill((220, 38, 38) if over else (16, 185, 129))
    np.write()

    oled.fill(0)
    oled.rect(0, 0, 128, 64, 1)
    oled.text("THERMAL GUARD", 10, 6)
    oled.text(f"Temp: {t:.1f} C", 8, 26)
    oled.text("ALERT: OVERHEAT!" if over else "STATUS: NOMINAL", 8, 44)
    oled.show()
    if over:
        print(f"WARNING: {t:.1f}C exceeds {THRESHOLD}C limit!")
    sleep_ms(350)`,
  },
  {
    id: 'proj-fan-controller',
    title: 'Closed-Loop PWM Fan & Setpoint Controller',
    category: 'Smart Home',
    difficulty: 'Advanced',
    duration: '30 min',
    summary:
      'Combines a potentiometer target setpoint with live DHT22 readings to drive proportional PWM fan speed and OLED diagnostics.',
    components: ['ESP32 DevKit', 'DHT22 Sensor', '10kΩ Potentiometer', 'PWM Fan/LED', 'SSD1306 OLED'],
    recommendedBoards: ['esp32', 'esp32-s3', 'esp32-p4', 'esp32-c6', 'esp32-s31'],
    steps: [
      'Connect the potentiometer (target temperature 15–40°C) and DHT22 (measured temperature).',
      'Connect the PWM output pin to a MOSFET gate + fan or indicator LED.',
      'Adjust both sliders in the lab to watch proportional PWM duty track the temperature delta.',
    ],
    getWiring: (board) => [
      { component: 'Setpoint Pot', boardPin: `GPIO ${board.adcPin}`, notes: '15°C to 40°C target' },
      { component: 'DHT22 Sensor', boardPin: `GPIO ${board.dhtPin}`, notes: 'Measured room temp' },
      { component: 'PWM Fan Drive', boardPin: `GPIO ${board.pwmPin}`, notes: 'Proportional speed output' },
      { component: 'OLED Display', boardPin: `SCL ${board.i2cScl} / SDA ${board.i2cSda}`, notes: 'Setpoint vs actual' },
    ],
    getCode: (board) => `from machine import Pin, ADC, PWM, I2C
import dht, ssd1306
from time import sleep_ms

pot = ADC(Pin(${board.adcPin}))
pot.atten(ADC.ATTN_11DB)
fan = PWM(Pin(${board.pwmPin}), freq=25000)
sensor = dht.DHT22(Pin(${board.dhtPin}))
i2c = I2C(0, scl=Pin(${board.i2cScl}), sda=Pin(${board.i2cSda}))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)

while True:
    target = 15 + (pot.read() / 4095) * 25
    sensor.measure()
    temp = sensor.temperature()
    delta = max(0.0, temp - target)
    duty = min(1023, int(delta * 120))
    fan.duty(duty)
    pct = round(duty * 100 / 1023)

    oled.fill(0)
    oled.rect(0, 0, 128, 64, 1)
    oled.text(f"Set : {target:.1f} C", 8, 10)
    oled.text(f"Temp: {temp:.1f} C", 8, 26)
    oled.text(f"Fan : {pct}% PWM", 8, 44)
    oled.show()
    sleep_ms(320)`,
  },
  {
    id: 'proj-board-diagnostics',
    title: 'Board Silicon & Peripheral Self-Test',
    category: 'Displays & UI',
    difficulty: 'Beginner',
    duration: '10 min',
    summary:
      'Runs an automated bring-up suite for any ESP32 board: reports CPU clock, RAM, sweeps PWM, samples ADC, and draws an OLED badge.',
    components: ['Any ESP32 Family Board', 'SSD1306 OLED (Optional)'],
    recommendedBoards: ['esp32', 'esp32-s2', 'esp32-s3', 'esp32-c2', 'esp32-c3', 'esp32-c5', 'esp32-c6', 'esp32-c61', 'esp32-h2', 'esp32-h4', 'esp32-h21', 'esp32-p4', 'esp32-s31', 'esp32-e22'],
    steps: [
      'Pick any of the 14 ESP32 family boards from the selector.',
      'Open Serial Monitor or run directly in the ESP32 Lab to test each peripheral rail.',
      'Verify silicon clock frequency, ADC voltage, PWM sweep, and OLED initialization.',
    ],
    getWiring: (board) => [
      { component: 'Onboard LED', boardPin: `GPIO ${board.ledPin}`, notes: 'Digital blink test' },
      { component: 'PWM Channel', boardPin: `GPIO ${board.pwmPin}`, notes: '5 kHz ramp test' },
      { component: 'ADC Channel', boardPin: `GPIO ${board.adcPin}`, notes: '3.3V reference sample' },
      { component: 'I2C OLED', boardPin: `SCL ${board.i2cScl} / SDA ${board.i2cSda}`, notes: 'Bring-up splash screen' },
    ],
    getCode: (board) => `import machine, sys, gc
from machine import Pin, PWM, ADC, I2C
import ssd1306
from time import sleep_ms

print("=== ${board.name} Bring-Up Self-Test ===")
print("CPU MHz :", machine.freq() // 1000000)
print("Platform:", sys.implementation)
print("Free RAM:", gc.mem_free(), "bytes")

led = Pin(${board.ledPin}, Pin.OUT)
led.on()

pwm = PWM(Pin(${board.pwmPin}), freq=5000)
for d in [256, 512, 768, 1023]:
    pwm.duty(d)
    sleep_ms(100)

adc = ADC(Pin(${board.adcPin}))
adc.atten(ADC.ATTN_11DB)
print(f"ADC GPIO ${board.adcPin}: {adc.read()} raw")

i2c = I2C(0, scl=Pin(${board.i2cScl}), sda=Pin(${board.i2cSda}))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)
oled.fill(0)
oled.rect(0, 0, 128, 64, 1)
oled.text("${board.name}", 8, 14)
oled.text("SELF-TEST PASS", 8, 36)
oled.show()
print("Self-test completed successfully.")`,
  },
];
