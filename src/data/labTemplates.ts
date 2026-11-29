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
];
