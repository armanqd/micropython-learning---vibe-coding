export interface LabTemplate {
  id: string;
  title: string;
  description: string;
  code: string;
}

export const LAB_TEMPLATES: LabTemplate[] = [
  {
    id: 'tpl-dashboard',
    title: 'Sensor + OLED Live Dashboard',
    description: 'Reads the GPIO 34 potentiometer and GPIO 4 DHT22 sensor, drives PWM LED on GPIO 5, and updates the SSD1306 OLED.',
    code: `from machine import Pin, PWM, ADC, I2C
import dht, ssd1306
from time import sleep_ms

pot = ADC(Pin(34))
pot.atten(ADC.ATTN_11DB)
led_pwm = PWM(Pin(5), freq=5000)
sensor = dht.DHT22(Pin(4))
i2c = I2C(0, scl=Pin(22), sda=Pin(21))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)

print("Live telemetry running. Adjust sliders or click Stop.")

while True:
    raw = pot.read()
    duty = int(raw * 1023 / 4095)
    led_pwm.duty(duty)

    sensor.measure()
    t = sensor.temperature()
    h = sensor.humidity()

    oled.fill(0)
    oled.rect(0, 0, 128, 64, 1)
    oled.text("ESP32 TELEMETRY", 4, 6)
    oled.hline(4, 17, 120, 1)
    oled.text(f"Temp: {t:.1f} C", 8, 24)
    oled.text(f"Hum : {h:.1f} %", 8, 36)
    oled.text(f"PWM : {round(duty/10.23)}%", 8, 48)
    oled.show()

    sleep_ms(300)`,
  },
  {
    id: 'tpl-button-neopixel',
    title: 'Button-Controlled NeoPixel Bar',
    description: 'Uses the GPIO 14 pushbutton to switch color modes and reflects the potentiometer level across 8 NeoPixels.',
    code: `from machine import Pin, ADC
import neopixel
from time import sleep_ms

btn = Pin(14, Pin.IN, Pin.PULL_UP)
pot = ADC(Pin(34))
pot.atten(ADC.ATTN_11DB)
np = neopixel.NeoPixel(Pin(13), 8)
status_led = Pin(2, Pin.OUT)

print("Turn Potentiometer (GPIO 34) & press Button (GPIO 14)!")

while True:
    raw = pot.read()
    lit = round(raw / 4095 * 8)
    pressed = btn.value() == 0
    status_led.value(1 if pressed else 0)

    color = (220, 38, 38) if pressed else (5, 150, 105)
    for i in range(8):
        np[i] = color if i < lit else (0, 0, 0)
    np.write()
    sleep_ms(120)`,
  },
  {
    id: 'tpl-breathing',
    title: 'Smooth PWM Breathing LED',
    description: 'Sweeps GPIO 5 PWM duty cycle smoothly up and down using a 5 kHz carrier.',
    code: `from machine import Pin, PWM
from time import sleep_ms

led = PWM(Pin(5), freq=5000)

for cycle in range(3):
    for d in range(0, 1024, 64):
        led.duty(d)
        sleep_ms(35)
    for d in range(1023, -1, -64):
        led.duty(d)
        sleep_ms(35)
    print(f"Breathing cycle {cycle + 1} complete")

led.duty(0)`,
  },
  {
    id: 'tpl-wifi-scan',
    title: 'Wi-Fi Radio Scan & Connect',
    description: 'Scans nearby 2.4 GHz networks, connects in STA_IF mode, and reports IP & free heap.',
    code: `import network, gc
from machine import Pin

led = Pin(2, Pin.OUT)
sta = network.WLAN(network.STA_IF)
sta.active(True)

print("Scanning 2.4 GHz Wi-Fi...")
for ssid, bssid, ch, rssi, auth, hidden in sta.scan():
    print(f"  {ssid:20} ch={ch:02d} rssi={rssi} dBm")

sta.connect("Workshop_WiFi_24G", "micropython")
if sta.isconnected():
    led.on()
    print("IP Config:", sta.ifconfig())
    print("Free RAM:", gc.mem_free(), "bytes")`,
  },
  {
    id: 'tpl-waveshare-station',
    title: 'Waveshare e-Paper + BME280',
    description: 'Reads Waveshare BME280 temp, humidity, and pressure over I2C and renders an electronic-ink badge on the Waveshare 1.54" e-Paper.',
    code: `from machine import Pin, I2C
import bme280, waveshare_epd

i2c = I2C(0, scl=Pin(22), sda=Pin(21))
bme = bme280.BME280(i2c=i2c, address=0x76)
epd = waveshare_epd.EPD_1in54_V2()

t = bme.temperature()
h = bme.humidity()
p = bme.pressure()

epd.init()
epd.Clear(0)
epd.rect(6, 6, 188, 188, 1)
epd.fill_rect(12, 12, 176, 32, 1)
epd.text("WAVESHARE", 34, 21, 0)
epd.text(f"T:{t:.1f} C", 20, 62, 1)
epd.text(f"H:{h:.0f} %", 20, 92, 1)
epd.text(f"P:{p:.0f}hPa", 20, 122, 2)
epd.hline(16, 152, 168, 2)
epd.text("BME280 + EPD", 22, 164, 1)
epd.display()

print(f"Waveshare Station -> {t:.1f}C | {h:.0f}% | {p:.1f}hPa")`,
  },
  {
    id: 'tpl-waveshare-actuators',
    title: 'Waveshare Relay + Servo',
    description: 'Drives the Waveshare 1-Ch Opto Relay (GPIO 16) and sweeps the Waveshare SG90 Servo Driver (GPIO 17) in sync.',
    code: `from machine import Pin
from time import sleep_ms
import waveshare

relay = waveshare.Relay(Pin(16))
servo = waveshare.Servo(Pin(17))

for angle in [0, 45, 90, 135, 180, 90]:
    servo.angle(angle)
    if angle >= 90:
        relay.on()
    else:
        relay.off()
    print(f"Servo={angle} deg | Relay={'ON' if angle >= 90 else 'OFF'}")
    sleep_ms(260)`,
  },
  {
    id: 'tpl-waveshare-rlcd-spi',
    title: 'Waveshare RLCD + SPI/QSPI',
    description: 'Drives the Waveshare 4.2" Reflective LCD (RLCD), 2.4" ST7789 SPI LCD, and 1.85" Quad-SPI (D0–D3) LCD side by side.',
    code: `import waveshare_lcd

rlcd = waveshare_lcd.RLCD(protocol="QSPI")
spi_lcd = waveshare_lcd.SPI_LCD()
qspi_lcd = waveshare_lcd.QSPI_LCD()

rlcd.init()
rlcd.frontlight(True)
rlcd.clear(0)
rlcd.fill_rect(6, 6, 148, 22, 1)
rlcd.text("4.2in RLCD", 20, 13, 0)
rlcd.text("Reflective QSPI", 14, 46, 1)
rlcd.text("Sunlight Mode", 14, 70, 1)
rlcd.show()

spi_lcd.init()
spi_lcd.fill(0x0B1526)
spi_lcd.fill_rect(0, 0, 160, 22, 0x0B4EA2)
spi_lcd.text("SPI LCD (ST7789)", 10, 7, 0xFFFFFF)
spi_lcd.fill_rect(14, 40, 132, 16, 0x38BDF8)
spi_lcd.fill_rect(14, 68, 96, 16, 0x22C55E)
spi_lcd.show()

qspi_lcd.init()
qspi_lcd.fill(0x090D16)
qspi_lcd.circle(80, 64, 34, 0x22D3EE)
qspi_lcd.fill_circle(80, 64, 14, 0x10B981)
qspi_lcd.text("QSPI 4-LANE", 34, 10, 0xFDE047)
qspi_lcd.show()
print("Updated Waveshare RLCD + SPI + QSPI displays!")`,
  },
  {
    id: 'tpl-waveshare-rgb-mipi',
    title: 'Waveshare RGB + MIPI LCD',
    description: 'Renders telemetry frames on the Waveshare 4.3" 16-bit RGB565 parallel panel and 5" 2-lane MIPI-DSI IPS display.',
    code: `import waveshare_lcd

rgb = waveshare_lcd.RGB_LCD()
mipi = waveshare_lcd.MIPI_LCD()

rgb.init()
rgb.fill(0x111827)
rgb.fill_rect(0, 0, 160, 22, 0x1D4ED8)
rgb.text("RGB565 16-BIT", 18, 7, 0xFFFFFF)
for i, col in enumerate([0xEF4444, 0xF97316, 0x22C55E, 0x3B82F6]):
    rgb.fill_rect(14 + i * 34, 38, 26, 38, col)
rgb.text("PCLK HSYNC VSYNC", 10, 92, 0xFDE047)
rgb.show()

mipi.init()
mipi.fill(0x090F1A)
mipi.fill_rect(0, 0, 160, 22, 0x6D28D9)
mipi.text("MIPI-DSI 2-LANE", 12, 7, 0xFFFFFF)
mipi.rect(6, 28, 148, 84, 0xA855F7)
mipi.fill_circle(116, 70, 22, 0xEC4899)
mipi.circle(116, 70, 28, 0x38BDF8)
mipi.text("DSI CLK+D0+D1", 12, 52, 0xE9D5FF)
mipi.show()
print("Updated Waveshare RGB565 + MIPI-DSI panels!")`,
  },
];
