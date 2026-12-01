import { useEffect, useMemo, useState } from 'react';
import {
  Cable,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Play,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import type { Esp32BoardSpec, Esp32PinInfo, WaveshareComponentId } from '../types/micropython';
import { getWaveshareById } from '../data/waveshareComponents';

type ComponentId =
  | 'led'
  | 'button'
  | 'potentiometer'
  | 'dht22'
  | 'oled'
  | 'neopixel'
  | WaveshareComponentId;

interface WiringStep {
  id: string;
  title: string;
  fromLabel: string;
  toLabel: string;
  pinQuery: { gpio?: number; label?: string };
  wireColor: string;
  wireName: string;
  instruction: string;
}

interface WiringGuideSpec {
  id: ComponentId;
  name: string;
  subtitle: string;
  voltage: string;
  safetyNote: string;
  steps: WiringStep[];
  code: string;
}

interface WiringGuidePanelProps {
  board: Esp32BoardSpec;
  onTryInLab?: (code: string) => void;
}

function findHeaderLocation(
  board: Esp32BoardSpec,
  query: { gpio?: number; label?: string }
): { pinInfo: Esp32PinInfo | undefined; locationText: string; pinLabel: string } {
  const pinInfo = board.pins.find((p) =>
    query.gpio !== undefined ? p.gpio === query.gpio : p.label === query.label
  );
  if (!pinInfo) {
    const fallback = query.gpio !== undefined ? `GPIO ${query.gpio}` : query.label ?? 'Pin';
    return { pinInfo: undefined, locationText: fallback, pinLabel: fallback };
  }
  const sideName = pinInfo.side === 'left' ? 'Left' : 'Right';
  return {
    pinInfo,
    locationText: `${sideName} Pin ${pinInfo.index} (${pinInfo.label})`,
    pinLabel: pinInfo.label,
  };
}

function buildGuidesForBoard(board: Esp32BoardSpec): WiringGuideSpec[] {
  return [
    {
      id: 'led',
      name: 'LED + 220Ω Resistor',
      subtitle: 'Digital or PWM output circuit',
      voltage: '3.3V GPIO Output',
      safetyNote:
        'Always place a 220Ω–330Ω current-limiting resistor in series with the LED anode to keep GPIO current safely below 15 mA.',
      steps: [
        {
          id: 'led-sig',
          title: 'Connect Resistor & LED Anode',
          fromLabel: `GPIO ${board.pwmPin} (PWM)`,
          toLabel: '220Ω -> LED Anode (+)',
          pinQuery: { gpio: board.pwmPin },
          wireColor: '#10B981',
          wireName: 'Signal',
          instruction: `Wire GPIO ${board.pwmPin} through a 220Ω resistor to the longer leg (anode +) of the LED.`,
        },
        {
          id: 'led-gnd',
          title: 'Complete Ground Return',
          fromLabel: 'GND',
          toLabel: 'LED Cathode (-)',
          pinQuery: { label: 'GND' },
          wireColor: '#64748B',
          wireName: 'Ground',
          instruction: `Connect the shorter flat-edge leg (cathode -) of the LED to any GND pin on the ${board.name}.`,
        },
      ],
      code: `from machine import Pin, PWM
from time import sleep_ms

# Mapped to ${board.name} PWM LED pin
led = PWM(Pin(${board.pwmPin}), freq=5000)

for duty in range(0, 1024, 128):
    led.duty(duty)
    print(f"GPIO ${board.pwmPin} PWM duty: {duty}")
    sleep_ms(150)

led.duty(0)`,
    },
    {
      id: 'button',
      name: 'Tactile Pushbutton',
      subtitle: 'Active-low input with internal pull-up',
      voltage: '3.3V Internal Pull-Up',
      safetyNote:
        'Using Pin.PULL_UP lets you connect the button cleanly between the GPIO and GND without needing an external resistor.',
      steps: [
        {
          id: 'btn-sig',
          title: 'Connect Input Signal',
          fromLabel: `GPIO ${board.buttonPin}`,
          toLabel: 'Button Terminal A',
          pinQuery: { gpio: board.buttonPin },
          wireColor: '#0EA5E9',
          wireName: 'Input',
          instruction: `Run a jumper from GPIO ${board.buttonPin} to one side of the tactile pushbutton.`,
        },
        {
          id: 'btn-gnd',
          title: 'Connect Reference Ground',
          fromLabel: 'GND',
          toLabel: 'Button Terminal B',
          pinQuery: { label: 'GND' },
          wireColor: '#64748B',
          wireName: 'Ground',
          instruction: `Connect the opposite diagonal terminal of the pushbutton to GND. Pressing pulls GPIO ${board.buttonPin} LOW (0).`,
        },
      ],
      code: `from machine import Pin
from time import sleep_ms

# Mapped to ${board.name} pushbutton & onboard LED
btn = Pin(${board.buttonPin}, Pin.IN, Pin.PULL_UP)
led = Pin(${board.ledPin}, Pin.OUT)

for _ in range(5):
    pressed = btn.value() == 0
    led.value(1 if pressed else 0)
    print("Button:", "PRESSED" if pressed else "RELEASED")
    sleep_ms(200)`,
    },
    {
      id: 'potentiometer',
      name: 'Rotary Potentiometer',
      subtitle: '12-bit analog voltage divider (ADC)',
      voltage: '3.3V Max Analog Input',
      safetyNote: `Only connect the outer reference pin to 3V3 (never 5V). The ${board.name} ADC reads 0–3.3V on GPIO ${board.adcPin}.`,
      steps: [
        {
          id: 'pot-vcc',
          title: 'Supply 3.3V Reference',
          fromLabel: '3V3',
          toLabel: 'Potentiometer Left Pin (VCC)',
          pinQuery: { label: '3V3' },
          wireColor: '#EF4444',
          wireName: '3.3V Power',
          instruction: `Connect the 3V3 pin on ${board.name} to the outer left terminal of the potentiometer.`,
        },
        {
          id: 'pot-sig',
          title: 'Wire Analog Wiper Output',
          fromLabel: `GPIO ${board.adcPin} (ADC)`,
          toLabel: 'Potentiometer Center Wiper',
          pinQuery: { gpio: board.adcPin },
          wireColor: '#F59E0B',
          wireName: 'Analog',
          instruction: `Connect the center wiper pin of the potentiometer to ADC-capable GPIO ${board.adcPin}.`,
        },
        {
          id: 'pot-gnd',
          title: 'Connect Ground Rail',
          fromLabel: 'GND',
          toLabel: 'Potentiometer Right Pin (GND)',
          pinQuery: { label: 'GND' },
          wireColor: '#64748B',
          wireName: 'Ground',
          instruction: 'Connect the outer right terminal of the potentiometer to GND.',
        },
      ],
      code: `from machine import Pin, ADC
from time import sleep_ms

# Mapped to ${board.name} ADC pin
pot = ADC(Pin(${board.adcPin}))
pot.atten(ADC.ATTN_11DB)

for _ in range(4):
    raw = pot.read()
    volts = raw * 3.3 / 4095
    print(f"GPIO ${board.adcPin} raw={raw} ({volts:.2f}V)")
    sleep_ms(250)`,
    },
    {
      id: 'dht22',
      name: 'DHT22 Climate Sensor',
      subtitle: 'Single-wire temperature & humidity',
      voltage: '3.3V Logic & Supply',
      safetyNote:
        'Bare 4-pin DHT22 sensors require a 10kΩ pull-up resistor between DATA and 3V3. Breakout PCB modules usually include one onboard.',
      steps: [
        {
          id: 'dht-vcc',
          title: 'Power the Sensor (3.3V)',
          fromLabel: '3V3',
          toLabel: 'DHT22 Pin 1 (VCC)',
          pinQuery: { label: '3V3' },
          wireColor: '#EF4444',
          wireName: '3.3V Power',
          instruction: `Connect ${board.name} 3V3 to DHT22 VCC (+).`,
        },
        {
          id: 'dht-data',
          title: 'Connect Single-Wire Data',
          fromLabel: `GPIO ${board.dhtPin}`,
          toLabel: 'DHT22 Pin 2 (DATA)',
          pinQuery: { gpio: board.dhtPin },
          wireColor: '#10B981',
          wireName: 'Data',
          instruction: `Connect DHT22 DATA to GPIO ${board.dhtPin}. Add a 10kΩ pull-up resistor to 3V3 if using a bare sensor.`,
        },
        {
          id: 'dht-gnd',
          title: 'Connect Common Ground',
          fromLabel: 'GND',
          toLabel: 'DHT22 Pin 4 (GND)',
          pinQuery: { label: 'GND' },
          wireColor: '#64748B',
          wireName: 'Ground',
          instruction: 'Leave NC (Pin 3) unconnected and wire Pin 4 (GND) to board GND.',
        },
      ],
      code: `from machine import Pin
import dht
from time import sleep_ms

# Mapped to ${board.name} DHT22 data pin
sensor = dht.DHT22(Pin(${board.dhtPin}))
sensor.measure()
print(f"Temp: {sensor.temperature():.1f} C")
print(f"Humidity: {sensor.humidity():.1f} %")
sleep_ms(200)`,
    },
    {
      id: 'oled',
      name: 'SSD1306 I2C OLED (128×64)',
      subtitle: 'Two-wire I2C graphics display',
      voltage: '3.3V Power & I2C Bus',
      safetyNote: `I2C addresses on SSD1306 modules default to 0x3C. Verify ${board.name} SCL (GPIO ${board.i2cScl}) and SDA (GPIO ${board.i2cSda}) aren't swapped.`,
      steps: [
        {
          id: 'oled-vcc',
          title: 'Power Display Rail',
          fromLabel: '3V3',
          toLabel: 'OLED VCC',
          pinQuery: { label: '3V3' },
          wireColor: '#EF4444',
          wireName: '3.3V Power',
          instruction: `Connect ${board.name} 3V3 to the OLED VCC header pin.`,
        },
        {
          id: 'oled-gnd',
          title: 'Connect Ground Rail',
          fromLabel: 'GND',
          toLabel: 'OLED GND',
          pinQuery: { label: 'GND' },
          wireColor: '#64748B',
          wireName: 'Ground',
          instruction: 'Connect OLED GND to board GND.',
        },
        {
          id: 'oled-scl',
          title: 'Wire I2C Clock (SCL)',
          fromLabel: `GPIO ${board.i2cScl} (SCL)`,
          toLabel: 'OLED SCL',
          pinQuery: { gpio: board.i2cScl },
          wireColor: '#8B5CF6',
          wireName: 'I2C SCL',
          instruction: `Connect ${board.name} GPIO ${board.i2cScl} to OLED SCL.`,
        },
        {
          id: 'oled-sda',
          title: 'Wire I2C Data (SDA)',
          fromLabel: `GPIO ${board.i2cSda} (SDA)`,
          toLabel: 'OLED SDA',
          pinQuery: { gpio: board.i2cSda },
          wireColor: '#0EA5E9',
          wireName: 'I2C SDA',
          instruction: `Connect ${board.name} GPIO ${board.i2cSda} to OLED SDA.`,
        },
      ],
      code: `from machine import Pin, I2C
import ssd1306

# Mapped to ${board.name} I2C bus
i2c = I2C(0, scl=Pin(${board.i2cScl}), sda=Pin(${board.i2cSda}))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)
oled.fill(0)
oled.rect(0, 0, 128, 64, 1)
oled.text("${board.name}", 8, 12)
oled.text("SCL:${board.i2cScl} SDA:${board.i2cSda}", 8, 32)
oled.show()
print("OLED wired and updated!")`,
    },
    {
      id: 'neopixel',
      name: 'WS2812B NeoPixel Strip',
      subtitle: 'Addressable RGB LED data bus',
      voltage: '5V Supply · 3.3V Data',
      safetyNote:
        'Limit bright all-white LEDs when powering from USB 5V. A 330Ω series resistor on DIN protects the first pixel.',
      steps: [
        {
          id: 'np-vcc',
          title: 'Connect 5V Pixel Power',
          fromLabel: '5V',
          toLabel: 'NeoPixel 5V / VCC',
          pinQuery: { label: '5V' },
          wireColor: '#EF4444',
          wireName: '5V Power',
          instruction: `Connect ${board.name} 5V rail to NeoPixel VCC (use external 5V supply for >12 LEDs).`,
        },
        {
          id: 'np-din',
          title: 'Wire Data Input (DIN)',
          fromLabel: `GPIO ${board.neoPixelPin}`,
          toLabel: 'NeoPixel DIN',
          pinQuery: { gpio: board.neoPixelPin },
          wireColor: '#10B981',
          wireName: 'Data Out',
          instruction: `Connect GPIO ${board.neoPixelPin} (ideally via a 330Ω resistor) to DIN on the NeoPixel strip.`,
        },
        {
          id: 'np-gnd',
          title: 'Share Common Ground',
          fromLabel: 'GND',
          toLabel: 'NeoPixel GND',
          pinQuery: { label: 'GND' },
          wireColor: '#64748B',
          wireName: 'Ground',
          instruction: 'Connect NeoPixel GND to board GND so data timing stays referenced properly.',
        },
      ],
      code: `from machine import Pin
import neopixel

# Mapped to ${board.name} NeoPixel data pin
np = neopixel.NeoPixel(Pin(${board.neoPixelPin}), 8)
for i in range(8):
    np[i] = (0, 180, 110) if i % 2 == 0 else (14, 165, 233)
np.write()
print("NeoPixel bar updated on GPIO ${board.neoPixelPin}")`,
    },
    {
      id: 'ws-epaper',
      name: 'Waveshare 1.54" e-Paper (V2)',
      subtitle: 'SPI 200×200 e-Ink Display Module',
      voltage: '3.3V Power & SPI Bus',
      safetyNote:
        'Connect VCC strictly to 3.3V on Waveshare 1.54" e-Paper modules unless using the onboard level-shifted carrier.',
      steps: [
        {
          id: 'wsepd-vcc',
          title: 'Supply 3.3V & GND',
          fromLabel: '3V3',
          toLabel: 'e-Paper VCC / GND',
          pinQuery: { label: '3V3' },
          wireColor: '#EF4444',
          wireName: '3.3V Power',
          instruction: `Wire ${board.name} 3V3 and GND to the Waveshare PH2.0 red/black leads.`,
        },
        {
          id: 'wsepd-cs',
          title: 'Connect SPI Chip Select (CS)',
          fromLabel: 'GPIO 15 (CS)',
          toLabel: 'e-Paper CS',
          pinQuery: { gpio: 15 },
          wireColor: '#F59E0B',
          wireName: 'SPI CS',
          instruction: 'Connect ESP32 GPIO 15 to the Waveshare e-Paper CS pin.',
        },
        {
          id: 'wsepd-dc',
          title: 'Connect Data/Command (DC)',
          fromLabel: 'GPIO 27 (DC)',
          toLabel: 'e-Paper DC',
          pinQuery: { gpio: 27 },
          wireColor: '#0EA5E9',
          wireName: 'SPI DC',
          instruction: 'Connect ESP32 GPIO 27 to DC and GPIO 26 / GPIO 25 to RST / BUSY.',
        },
        {
          id: 'wsepd-sck',
          title: 'Wire SPI Clock (SCK)',
          fromLabel: 'GPIO 18 (CLK)',
          toLabel: 'e-Paper CLK',
          pinQuery: { gpio: 18 },
          wireColor: '#8B5CF6',
          wireName: 'SPI CLK',
          instruction: 'Connect ESP32 GPIO 18 to CLK and GPIO 23 to DIN (MOSI).',
        },
      ],
      code: getWaveshareById('ws-epaper').sampleCode(board),
    },
    {
      id: 'ws-bme280',
      name: 'Waveshare BME280 Sensor',
      subtitle: 'Bosch I2C Temp, Humidity & Pressure',
      voltage: '3.3V Logic & I2C (0x76)',
      safetyNote:
        'Waveshare BME280 breakout defaults to I2C address 0x76 (SDO pulled low). Shares SCL/SDA cleanly with SSD1306 OLED (0x3C).',
      steps: [
        {
          id: 'wsbme-vcc',
          title: 'Connect 3.3V Power',
          fromLabel: '3V3',
          toLabel: 'BME280 VCC',
          pinQuery: { label: '3V3' },
          wireColor: '#EF4444',
          wireName: '3.3V Power',
          instruction: `Connect ${board.name} 3V3 to Waveshare BME280 VCC.`,
        },
        {
          id: 'wsbme-scl',
          title: 'Wire I2C Clock (SCL)',
          fromLabel: `GPIO ${board.i2cScl} (SCL)`,
          toLabel: 'BME280 SCL',
          pinQuery: { gpio: board.i2cScl },
          wireColor: '#8B5CF6',
          wireName: 'I2C SCL',
          instruction: `Connect GPIO ${board.i2cScl} to Waveshare BME280 SCL.`,
        },
        {
          id: 'wsbme-sda',
          title: 'Wire I2C Data (SDA)',
          fromLabel: `GPIO ${board.i2cSda} (SDA)`,
          toLabel: 'BME280 SDA',
          pinQuery: { gpio: board.i2cSda },
          wireColor: '#0EA5E9',
          wireName: 'I2C SDA',
          instruction: `Connect GPIO ${board.i2cSda} to Waveshare BME280 SDA.`,
        },
      ],
      code: getWaveshareById('ws-bme280').sampleCode(board),
    },
    {
      id: 'ws-relay',
      name: 'Waveshare 1-Ch Relay',
      subtitle: 'Optocoupler Isolated 10A Switch',
      voltage: '3.3V Control · 10A Load',
      safetyNote:
        'Keep high-voltage AC loads strictly isolated to the green NO/COM/NC screw terminal side; never touch terminals while energized.',
      steps: [
        {
          id: 'wsrel-vcc',
          title: 'Power Optocoupler Stage',
          fromLabel: '5V',
          toLabel: 'Relay VCC',
          pinQuery: { label: '5V' },
          wireColor: '#EF4444',
          wireName: '5V Coil',
          instruction: 'Connect 5V (VBUS) and GND to power the Waveshare relay coil.',
        },
        {
          id: 'wsrel-in1',
          title: 'Connect Trigger Signal (IN1)',
          fromLabel: 'GPIO 16',
          toLabel: 'Relay IN1',
          pinQuery: { gpio: 16 },
          wireColor: '#10B981',
          wireName: 'Signal IN1',
          instruction: 'Wire ESP32 GPIO 16 to Waveshare Relay IN1.',
        },
      ],
      code: getWaveshareById('ws-relay').sampleCode(board),
    },
    {
      id: 'ws-servo',
      name: 'Waveshare Servo Driver',
      subtitle: '50 Hz PWM Actuator (0°–180°)',
      voltage: '5V Servo Rail · 3.3V PWM',
      safetyNote:
        'Power SG90/MG90S servo motors from the 5V rail rather than the ESP32 3.3V regulator to prevent brownout resets under load.',
      steps: [
        {
          id: 'wssrv-vcc',
          title: 'Supply 5V Servo Power',
          fromLabel: '5V',
          toLabel: 'Servo V+ (Red)',
          pinQuery: { label: '5V' },
          wireColor: '#EF4444',
          wireName: '5V Power',
          instruction: 'Connect board 5V and GND to the Waveshare Servo header V+ and GND.',
        },
        {
          id: 'wssrv-pwm',
          title: 'Connect 50 Hz PWM Signal',
          fromLabel: 'GPIO 17 (PWM)',
          toLabel: 'Servo SIG (Orange)',
          pinQuery: { gpio: 17 },
          wireColor: '#F97316',
          wireName: 'PWM 50Hz',
          instruction: 'Wire ESP32 GPIO 17 to the Waveshare Servo Driver SIG pin.',
        },
      ],
      code: getWaveshareById('ws-servo').sampleCode(board),
    },
    {
      id: 'ws-rlcd',
      name: 'Waveshare 4.2" RLCD (SPI/QSPI)',
      subtitle: 'Reflective Sunlight-Readable LCD',
      voltage: '3.3V Logic · SPI / QSPI',
      safetyNote:
        'Connect VCC to 3.3V strictly; toggle BL/Frontlight via GPIO 46 (or active PWM) for low-light visibility.',
      steps: [
        {
          id: 'wsrlcd-vcc',
          title: 'Supply 3.3V & GND',
          fromLabel: '3V3',
          toLabel: 'RLCD VCC / GND',
          pinQuery: { label: '3V3' },
          wireColor: '#EF4444',
          wireName: '3.3V Power',
          instruction: `Connect ${board.name} 3V3 and GND to the Waveshare 4.2" RLCD power header.`,
        },
        {
          id: 'wsrlcd-cs',
          title: 'Connect Chip Select (CS)',
          fromLabel: 'GPIO 10 (CS)',
          toLabel: 'RLCD CS',
          pinQuery: { gpio: 10 },
          wireColor: '#F59E0B',
          wireName: 'SPI CS',
          instruction: 'Wire GPIO 10 to RLCD CS (supports both 4-wire SPI and Quad-SPI framing).',
        },
        {
          id: 'wsrlcd-clk',
          title: 'Connect SPI/QSPI Clock (SCK)',
          fromLabel: 'GPIO 12 (SCK)',
          toLabel: 'RLCD CLK',
          pinQuery: { gpio: 12 },
          wireColor: '#8B5CF6',
          wireName: 'SCK Clock',
          instruction: 'Wire GPIO 12 to RLCD SCK and GPIO 11 (MOSI/D0) for display data.',
        },
        {
          id: 'wsrlcd-dc',
          title: 'Connect DC & Frontlight (BL)',
          fromLabel: 'GPIO 9 (DC)',
          toLabel: 'RLCD DC / BL',
          pinQuery: { gpio: 9 },
          wireColor: '#0EA5E9',
          wireName: 'DC / Light',
          instruction: 'Connect GPIO 9 to DC and GPIO 46 (or PWM pin) to Frontlight Enable.',
        },
      ],
      code: getWaveshareById('ws-rlcd').sampleCode(board),
    },
    {
      id: 'ws-lcd-spi',
      name: 'Waveshare 2.4" SPI LCD',
      subtitle: 'ST7789 4-Wire Hardware SPI IPS',
      voltage: '3.3V / 5V · 4-Wire SPI',
      safetyNote:
        'Hardware VSPI clock (GPIO 18) supports up to 40 MHz transfers; keep jumper wires short for clean edges.',
      steps: [
        {
          id: 'wsspi-vcc',
          title: 'Power LCD Module',
          fromLabel: '3V3',
          toLabel: 'LCD VCC / GND',
          pinQuery: { label: '3V3' },
          wireColor: '#EF4444',
          wireName: '3.3V Power',
          instruction: `Connect ${board.name} 3V3 and GND to the Waveshare 2.4" SPI LCD VCC/GND.`,
        },
        {
          id: 'wsspi-sck',
          title: 'Wire SPI Clock (CLK) & MOSI',
          fromLabel: 'GPIO 18 (CLK)',
          toLabel: 'LCD CLK / DIN',
          pinQuery: { gpio: 18 },
          wireColor: '#8B5CF6',
          wireName: 'SPI CLK',
          instruction: 'Connect GPIO 18 to CLK and GPIO 23 to DIN (MOSI).',
        },
        {
          id: 'wsspi-cs',
          title: 'Wire Chip Select (CS)',
          fromLabel: 'GPIO 5 (CS)',
          toLabel: 'LCD CS',
          pinQuery: { gpio: 5 },
          wireColor: '#F59E0B',
          wireName: 'LCD CS',
          instruction: 'Connect GPIO 5 to LCD CS.',
        },
        {
          id: 'wsspi-dc',
          title: 'Wire DC & RST Lines',
          fromLabel: 'GPIO 16 (DC)',
          toLabel: 'LCD DC / RST',
          pinQuery: { gpio: 16 },
          wireColor: '#0EA5E9',
          wireName: 'DC / RST',
          instruction: 'Connect GPIO 16 to DC and GPIO 17 to RST.',
        },
      ],
      code: getWaveshareById('ws-lcd-spi').sampleCode(board),
    },
    {
      id: 'ws-lcd-qspi',
      name: 'Waveshare 1.85" QSPI LCD',
      subtitle: 'Quad-SPI 4-Lane (D0–D3) IPS',
      voltage: '3.3V · 80 MHz Quad-SPI',
      safetyNote:
        'Quad-SPI sends 4 bits per clock cycle over SIO0–SIO3. Route D0–D3 on equal-length pins (IO11–IO14) on ESP32-S3/P4.',
      steps: [
        {
          id: 'wsqspi-vcc',
          title: 'Connect 3.3V Power',
          fromLabel: '3V3',
          toLabel: 'QSPI VCC / GND',
          pinQuery: { label: '3V3' },
          wireColor: '#EF4444',
          wireName: '3.3V Power',
          instruction: `Supply 3.3V and GND to the Waveshare 1.85" QSPI display.`,
        },
        {
          id: 'wsqspi-clk',
          title: 'Connect QSPI Clock & CS',
          fromLabel: 'GPIO 9 (CLK)',
          toLabel: 'QSPI CLK / CS10',
          pinQuery: { gpio: 9 },
          wireColor: '#8B5CF6',
          wireName: 'QSPI CLK',
          instruction: 'Wire GPIO 9 to QSPI CLK and GPIO 10 to QSPI CS.',
        },
        {
          id: 'wsqspi-d0',
          title: 'Connect Quad Data Lanes (D0–D3)',
          fromLabel: 'GPIO 11 (D0)',
          toLabel: 'QSPI D0..D3 (IO11-14)',
          pinQuery: { gpio: 11 },
          wireColor: '#06B6D4',
          wireName: 'D0-D3 Bus',
          instruction: 'Wire SIO0..SIO3 (D0–D3) to consecutive DMA GPIO pins 11, 12, 13, 14.',
        },
      ],
      code: getWaveshareById('ws-lcd-qspi').sampleCode(board),
    },
    {
      id: 'ws-lcd-rgb',
      name: 'Waveshare 4.3" RGB LCD',
      subtitle: '16-Bit Parallel RGB565 (40-Pin FPC)',
      voltage: '5V Backlight · 3.3V RGB565',
      safetyNote:
        'Parallel RGB panels require an MCU with an LCD_CAM peripheral + PSRAM (ESP32-S3 or ESP32-P4) and stable 5V backlight power.',
      steps: [
        {
          id: 'wsrgb-pwr',
          title: 'Supply 5V Backlight & 3.3V Logic',
          fromLabel: '5V',
          toLabel: 'RGB FPC LEDA / VCC',
          pinQuery: { label: '5V' },
          wireColor: '#EF4444',
          wireName: '5V + 3V3',
          instruction: 'Power backlight LEDA from 5V rail and logic IO from 3.3V via the 40-pin ZIF.',
        },
        {
          id: 'wsrgb-pclk',
          title: 'Connect Pixel Clock (PCLK)',
          fromLabel: 'GPIO 7 (PCLK)',
          toLabel: 'FPC PCLK',
          pinQuery: { gpio: 7 },
          wireColor: '#8B5CF6',
          wireName: 'PCLK',
          instruction: 'Route ESP32-S3 LCD_PCLK (GPIO 7) through the 40-pin FPC to panel PCLK.',
        },
        {
          id: 'wsrgb-de',
          title: 'Connect HSYNC / VSYNC / DE',
          fromLabel: 'GPIO 5 (DE)',
          toLabel: 'FPC DE/HSYNC/VSYNC',
          pinQuery: { gpio: 5 },
          wireColor: '#0EA5E9',
          wireName: 'Sync Ctrl',
          instruction: 'Route DE (IO5), HSYNC (IO46), and VSYNC (IO3) for continuous scanout.',
        },
        {
          id: 'wsrgb-data',
          title: 'Connect 16-Bit RGB565 Bus',
          fromLabel: 'GPIO 14 (R/G/B)',
          toLabel: 'FPC D0..D15 RGB565',
          pinQuery: { gpio: 14 },
          wireColor: '#10B981',
          wireName: 'RGB565',
          instruction: 'Map 5 Red, 6 Green, and 5 Blue parallel data lines to ESP32 LCD_CAM pins.',
        },
      ],
      code: getWaveshareById('ws-lcd-rgb').sampleCode(board),
    },
    {
      id: 'ws-lcd-mipi',
      name: 'Waveshare 5" MIPI-DSI LCD',
      subtitle: '2-Lane Differential High-Speed DSI',
      voltage: '5V Rail · Differential FFC',
      safetyNote:
        'Never hot-plug the 15-pin MIPI FFC ribbon while powered. Differential DSI pairs (CLK±, D0±, D1±) require matched trace lengths (ESP32-P4 class).',
      steps: [
        {
          id: 'wsmipi-pwr',
          title: 'Connect 5V Display Rail',
          fromLabel: '5V',
          toLabel: 'MIPI DSI 5V / GND',
          pinQuery: { label: '5V' },
          wireColor: '#EF4444',
          wireName: '5V Power',
          instruction: 'Connect 5V and GND to power the Waveshare 5" MIPI backlight driver.',
        },
        {
          id: 'wsmipi-dsi',
          title: 'Seat 15-Pin Differential FFC',
          fromLabel: 'DSI CLK±/D0±/D1±',
          toLabel: 'MIPI 15P ZIF',
          pinQuery: { label: '3V3' },
          wireColor: '#A855F7',
          wireName: '2L MIPI-DSI',
          instruction: 'Lock the shielded 15-pin FFC ribbon into the MIPI-DSI ZIF connector (contacts down).',
        },
        {
          id: 'wsmipi-i2c',
          title: 'Wire I2C Touch & Reset',
          fromLabel: `GPIO ${board.i2cScl} (SCL)`,
          toLabel: 'DSI Touch SCL/SDA',
          pinQuery: { gpio: board.i2cScl },
          wireColor: '#0EA5E9',
          wireName: 'Touch I2C',
          instruction: `Connect I2C SCL (GPIO ${board.i2cScl}) and SDA (GPIO ${board.i2cSda}) for GT911 touch & panel init.`,
        },
      ],
      code: getWaveshareById('ws-lcd-mipi').sampleCode(board),
    },
  ];
}

export function WiringGuidePanel({ board, onTryInLab }: WiringGuidePanelProps) {
  const guides = useMemo(() => buildGuidesForBoard(board), [board]);
  const [selectedId, setSelectedId] = useState<ComponentId>('oled');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [showAllWires, setShowAllWires] = useState(false);

  const activeGuide = guides.find((g) => g.id === selectedId) ?? guides[0];

  useEffect(() => {
    setActiveStepIdx(0);
  }, [selectedId, board.id]);

  const clampedStepIdx = Math.min(activeStepIdx, activeGuide.steps.length - 1);
  const currentStep = activeGuide.steps[clampedStepIdx];

  return (
    <section
      aria-label="Interactive ESP32 Wiring Guide"
      className="bg-md-card rounded-3xl border border-md-outline-variant/60 p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-md-outline-variant/40">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-md-on-surface-variant">
            <Cable className="w-3.5 h-3.5 text-md-primary" />
            <span>Interactive Wiring Guide</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-md-on-surface">{board.name}</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-md-on-surface">
            Step-by-Step Component Connection Diagram
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowAllWires((v) => !v)}
          aria-pressed={showAllWires}
          className={`m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            showAllWires
              ? 'bg-md-secondary-container text-md-on-secondary-container border-md-secondary-container'
              : 'bg-md-surface-container-low text-md-on-surface-variant border-md-outline-variant/70 hover:bg-md-surface-container'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          {showAllWires ? 'Showing All Wires' : 'Focus Active Step'}
        </button>
      </div>

      {/* Component Selector Chips */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Select component to wire">
        {guides.map((guide) => {
          const active = guide.id === activeGuide.id;
          return (
            <button
              key={guide.id}
              type="button"
              onClick={() => setSelectedId(guide.id)}
              className={`m3-pressable min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-md-primary text-md-on-primary border-md-primary m3-elev-1'
                  : 'bg-md-surface-container-low text-md-on-surface-variant border-md-outline-variant/60 hover:bg-md-surface-container hover:text-md-on-surface'
              }`}
            >
              {guide.name}
            </button>
          );
        })}
      </div>

      {/* Interactive Schematic + Step Deck */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Dynamic SVG Wiring Diagram */}
        <div className="xl:col-span-7 bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 p-4 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-semibold text-emerald-300">
              {board.name} → {activeGuide.name}
            </span>
            <span className="font-mono text-slate-400">{activeGuide.voltage}</span>
          </div>

          <svg
            viewBox="0 0 560 250"
            className="w-full h-auto"
            role="img"
            aria-label={`Wiring diagram for ${activeGuide.name} connected to ${board.name}`}
          >
            {/* Subtle breadboard grid backdrop */}
            <defs>
              <pattern id="wire-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <circle cx="10" cy="10" r="1" fill="#1E293B" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="560" height="250" rx="12" fill="url(#wire-grid)" />

            {/* Left Block: Selected ESP32 Board */}
            <rect
              x="18"
              y="22"
              width="176"
              height="206"
              rx="12"
              fill="#0F172A"
              stroke="#334155"
              strokeWidth="1.5"
            />
            <rect x="34" y="34" width="144" height="28" rx="6" fill="#1E293B" />
            <text
              x="106"
              y="52"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="11"
              fontWeight="700"
              fontFamily="IBM Plex Mono, monospace"
            >
              {board.name}
            </text>

            {/* Right Block: External Component Module */}
            <rect
              x="366"
              y="22"
              width="176"
              height="206"
              rx="12"
              fill="#0F172A"
              stroke="#334155"
              strokeWidth="1.5"
            />
            <rect x="382" y="34" width="144" height="28" rx="6" fill="#1E293B" />
            <text
              x="454"
              y="52"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="IBM Plex Mono, monospace"
            >
              {activeGuide.name.split(' (')[0]}
            </text>

            {/* Dynamic Wires & Pin Terminals */}
            {activeGuide.steps.map((step, idx) => {
              const count = activeGuide.steps.length;
              const spacing = count <= 2 ? 58 : count === 3 ? 46 : count === 4 ? 36 : 30;
              const startY = count <= 2 ? 108 : count === 3 ? 98 : count === 4 ? 88 : 80;
              const y = startY + idx * spacing;

              const isFocused = showAllWires || idx === clampedStepIdx;
              const isCurrent = idx === clampedStepIdx;
              const loc = findHeaderLocation(board, step.pinQuery);

              const midX = 280 + (idx - (count - 1) / 2) * 16;
              const pathD = `M 194 ${y} L ${midX} ${y} L ${midX} ${y} L 366 ${y}`;

              return (
                <g
                  key={step.id}
                  className="cursor-pointer"
                  onClick={() => setActiveStepIdx(idx)}
                >
                  {/* Wire shadow/glow when current */}
                  {isCurrent && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke={step.wireColor}
                      strokeWidth="7"
                      strokeOpacity="0.28"
                      strokeLinecap="round"
                    />
                  )}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={step.wireColor}
                    strokeWidth={isCurrent ? 3.5 : isFocused ? 2.5 : 1.5}
                    strokeOpacity={isFocused ? 1 : 0.28}
                    strokeDasharray={isCurrent ? '6 4' : undefined}
                    strokeLinecap="round"
                  />

                  {/* Wire Label Pill in Center */}
                  <rect
                    x={236}
                    y={y - 11}
                    width="88"
                    height="22"
                    rx="11"
                    fill="#020617"
                    stroke={isCurrent ? step.wireColor : '#334155'}
                    strokeWidth={isCurrent ? 1.5 : 1}
                    opacity={isFocused ? 1 : 0.4}
                  />
                  <text
                    x={280}
                    y={y + 3.5}
                    textAnchor="middle"
                    fill={isFocused ? '#F8FAFC' : '#64748B'}
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {idx + 1}. {step.wireName}
                  </text>

                  {/* Board Pin Terminal */}
                  <rect
                    x="28"
                    y={y - 13}
                    width="160"
                    height="26"
                    rx="7"
                    fill={isCurrent ? '#1E293B' : '#0B1220'}
                    stroke={isCurrent ? step.wireColor : '#334155'}
                    strokeWidth={isCurrent ? 1.5 : 1}
                  />
                  <circle
                    cx="188"
                    cy={y}
                    r={isCurrent ? 5 : 4}
                    fill={isFocused ? step.wireColor : '#475569'}
                  />
                  <text
                    x="38"
                    y={y + 3.5}
                    fill={isFocused ? '#F8FAFC' : '#94A3B8'}
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {loc.pinLabel} · {loc.pinInfo ? `${loc.pinInfo.side[0].toUpperCase()}${loc.pinInfo.index}` : ''}
                  </text>

                  {/* Component Pin Terminal */}
                  <rect
                    x="372"
                    y={y - 13}
                    width="160"
                    height="26"
                    rx="7"
                    fill={isCurrent ? '#1E293B' : '#0B1220'}
                    stroke={isCurrent ? step.wireColor : '#334155'}
                    strokeWidth={isCurrent ? 1.5 : 1}
                  />
                  <circle
                    cx="372"
                    cy={y}
                    r={isCurrent ? 5 : 4}
                    fill={isFocused ? step.wireColor : '#475569'}
                  />
                  <text
                    x="522"
                    y={y + 3.5}
                    textAnchor="end"
                    fill={isFocused ? '#F8FAFC' : '#94A3B8'}
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {step.toLabel.replace('Potentiometer ', 'Pot ')}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Active Step Banner inside Diagram */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs">
            <div className="min-w-0">
              <span className="font-mono text-emerald-400 mr-2 tabular-nums">
                Step {clampedStepIdx + 1}/{activeGuide.steps.length}:
              </span>
              <span className="text-slate-200">{currentStep.instruction}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                disabled={clampedStepIdx === 0}
                aria-label="Previous wiring step"
                className="min-w-[32px] min-h-[32px] rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-35 flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveStepIdx((i) => Math.min(activeGuide.steps.length - 1, i + 1))
                }
                disabled={clampedStepIdx === activeGuide.steps.length - 1}
                aria-label="Next wiring step"
                className="min-w-[32px] min-h-[32px] rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-35 flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Step Checklist, Pin Mapping, Safety & Quick Code */}
        <div className="xl:col-span-5 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-md-on-surface">
              Connection Steps ({board.name} Header Mapping)
            </div>
            <div className="space-y-2">
              {activeGuide.steps.map((step, idx) => {
                const isSelected = idx === clampedStepIdx;
                const loc = findHeaderLocation(board, step.pinQuery);
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveStepIdx(idx)}
                    className={`m3-pressable w-full text-left p-3 rounded-2xl border transition-colors ${
                      isSelected
                        ? 'bg-md-secondary-container/75 border-md-primary text-md-on-secondary-container'
                        : 'bg-md-surface-container-low border-md-outline-variant/50 text-md-on-surface hover:bg-md-surface-container'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: step.wireColor }}
                          aria-hidden="true"
                        />
                        <span>
                          {idx + 1}. {step.title}
                        </span>
                      </span>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-md-primary shrink-0" />}
                    </div>
                    <div className="mt-1.5 font-mono text-[11px] text-md-on-surface-variant flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-md-on-surface">{loc.locationText}</span>
                      <span aria-hidden="true">→</span>
                      <span>{step.toLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5 leading-relaxed">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block mb-0.5">Electrical Safety</strong>
              {activeGuide.safetyNote}
            </div>
          </div>

          {onTryInLab && (
            <button
              type="button"
              onClick={() => onTryInLab(activeGuide.code)}
              className="m3-pressable w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-md-primary text-md-on-primary text-xs font-semibold hover:brightness-110 m3-elev-1 transition-all whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Test {activeGuide.name.split(' ')[0]} Wiring in ESP32 Lab
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
