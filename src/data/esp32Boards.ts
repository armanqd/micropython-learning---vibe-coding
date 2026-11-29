import type { Esp32BoardId, Esp32BoardSpec, Esp32PinInfo } from '../types/micropython';
import { ESP32_PINOUT } from './esp32Pinout';

interface BoardLayoutConfig {
  id: Esp32BoardId;
  name: string;
  architecture: string;
  cores: string;
  maxFreqMhz: number;
  sramKb: number;
  wifi: string | null;
  bluetooth: string | null;
  ieee802154: boolean;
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
  leftGpios: Array<number | '3V3' | '5V' | 'GND' | 'EN'>;
  rightGpios: Array<number | '3V3' | '5V' | 'GND' | 'EN'>;
  adcPins: number[];
  touchPins?: number[];
  strappingPins?: number[];
  usbPins?: number[];
  inputOnlyPins?: number[];
}

function buildPins(cfg: BoardLayoutConfig): Esp32PinInfo[] {
  const buildSide = (
    list: Array<number | '3V3' | '5V' | 'GND' | 'EN'>,
    side: 'left' | 'right'
  ): Esp32PinInfo[] =>
    list.map((entry, idx) => {
      const index = idx + 1;
      if (typeof entry !== 'number') {
        const powerRoles: Record<string, { role: string; note: string }> = {
          '3V3': {
            role: '3.3V Regulated Power Output',
            note: '3.3V output from onboard regulator. Use to power sensors and OLED displays.',
          },
          '5V': {
            role: '5V USB Power / VIN Input',
            note: '5V bus rail when connected via USB. Never feed 5V directly into a 3.3V GPIO pin.',
          },
          GND: {
            role: 'Common Ground Reference',
            note: '0V ground reference shared across the board and external peripherals.',
          },
          EN: {
            role: 'Chip Enable / Reset (Active Low)',
            note: 'Pulled high internally; momentarily pulling LOW resets the chip.',
          },
        };
        return {
          gpio: null,
          label: entry,
          side,
          index,
          role: powerRoles[entry].role,
          pwm: false,
          note: powerRoles[entry].note,
        };
      }

      const isAdc = cfg.adcPins.includes(entry);
      const isTouch = cfg.touchPins?.includes(entry) ?? false;
      const isStrapping = cfg.strappingPins?.includes(entry) ?? false;
      const isUsb = cfg.usbPins?.includes(entry) ?? false;
      const isInputOnly = cfg.inputOnlyPins?.includes(entry) ?? false;

      const tags: string[] = [];
      if (entry === cfg.ledPin) tags.push('Onboard LED');
      if (entry === cfg.i2cScl) tags.push('I2C_SCL');
      if (entry === cfg.i2cSda) tags.push('I2C_SDA');
      if (entry === cfg.adcPin) tags.push('Lab Potentiometer');
      if (entry === cfg.pwmPin) tags.push('Lab PWM LED');
      if (entry === cfg.buttonPin) tags.push('Lab Pushbutton');
      if (entry === cfg.dhtPin) tags.push('Lab DHT22');
      if (entry === cfg.neoPixelPin) tags.push('Lab NeoPixels');
      if (isUsb) tags.push('Native USB D+/D-');
      if (isStrapping) tags.push('Strapping Pin');
      if (tags.length === 0) tags.push('General Purpose I/O');

      let note = `Bidirectional 3.3V CMOS GPIO on ${cfg.name}.`;
      if (isUsb) {
        note = 'Dedicated to native USB interface (D-/D+). Avoid reassigning if using USB REPL.';
      } else if (isStrapping) {
        note = 'Boot strapping pin sampled at reset. Avoid external strong pulls during power-on.';
      } else if (isInputOnly) {
        note = 'Input-only GPIO with no internal pull-up/pull-down resistors.';
      }

      return {
        gpio: entry,
        label: `GPIO ${entry}`,
        side,
        index,
        role: tags.join(' · '),
        adc: isAdc ? 'ADC1' : undefined,
        touch: isTouch ? 'Touch' : undefined,
        pwm: !isInputOnly && !isUsb,
        inputOnly: isInputOnly,
        strapping: isStrapping,
        note,
      };
    });

  return [...buildSide(cfg.leftGpios, 'left'), ...buildSide(cfg.rightGpios, 'right')];
}

const BOARD_CONFIGS: BoardLayoutConfig[] = [
  {
    id: 'esp32-s2',
    name: 'ESP32-S2',
    architecture: 'Xtensa LX7 (32-bit)',
    cores: '1 Core',
    maxFreqMhz: 240,
    sramKb: 320,
    wifi: 'Wi-Fi 4 (2.4 GHz)',
    bluetooth: null,
    ieee802154: false,
    usb: 'Native USB-OTG (Full-Speed)',
    gpioCount: 43,
    ledPin: 15,
    i2cScl: 9,
    i2cSda: 8,
    adcPin: 4,
    pwmPin: 5,
    buttonPin: 14,
    dhtPin: 6,
    neoPixelPin: 18,
    highlights: 'Adds native USB-OTG, 13-bit SAR ADC, and hardware LCD/camera parallel interfaces; Wi-Fi only (no Bluetooth).',
    leftGpios: ['3V3', 'EN', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 'GND', '5V'],
    rightGpios: ['GND', 45, 42, 41, 40, 39, 38, 37, 36, 35, 34, 33, 21, 20, 19, 18, 17, 16, 0],
    adcPins: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    touchPins: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    strappingPins: [0, 45],
    usbPins: [19, 20],
  },
  {
    id: 'esp32-s3',
    name: 'ESP32-S3',
    architecture: 'Xtensa LX7 (AI Vector SIMD)',
    cores: '2 Cores',
    maxFreqMhz: 240,
    sramKb: 512,
    wifi: 'Wi-Fi 4 (2.4 GHz)',
    bluetooth: 'Bluetooth 5.0 LE',
    ieee802154: false,
    usb: 'Native USB-OTG + USB Serial/JTAG',
    gpioCount: 45,
    ledPin: 48,
    i2cScl: 9,
    i2cSda: 8,
    adcPin: 4,
    pwmPin: 5,
    buttonPin: 14,
    dhtPin: 6,
    neoPixelPin: 48,
    highlights: 'Dual-core LX7 with AI vector instructions, Octal PSRAM/Flash support, BLE 5.0, and native USB-OTG.',
    leftGpios: ['3V3', 'EN', 4, 5, 6, 7, 15, 16, 17, 18, 8, 3, 46, 9, 10, 11, 12, 13, 14, '5V', 'GND'],
    rightGpios: ['GND', 43, 44, 1, 2, 42, 41, 40, 39, 38, 37, 36, 35, 0, 45, 48, 47, 21, 20, 19, 'GND'],
    adcPins: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    touchPins: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    strappingPins: [0, 3, 45, 46],
    usbPins: [19, 20],
  },
  {
    id: 'esp32-c2',
    name: 'ESP32-C2',
    architecture: 'RISC-V (32-bit)',
    cores: '1 Core',
    maxFreqMhz: 120,
    sramKb: 272,
    wifi: 'Wi-Fi 4 (2.4 GHz)',
    bluetooth: 'Bluetooth 5.0 LE',
    ieee802154: false,
    usb: 'External UART Bridge (TX0/RX0)',
    gpioCount: 14,
    ledPin: 8,
    i2cScl: 9,
    i2cSda: 8,
    adcPin: 4,
    pwmPin: 5,
    buttonPin: 10,
    dhtPin: 6,
    neoPixelPin: 7,
    highlights: 'Ultra-compact, cost-optimized RISC-V SoC (ESP8684) for smart plugs, bulbs, and simple Wi-Fi/BLE endpoints.',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 'GND', '5V'],
    rightGpios: ['GND', 20, 19, 18, 10, 9, 8, 7, 6, 'GND'],
    adcPins: [0, 1, 2, 3, 4],
    strappingPins: [8, 9],
  },
  {
    id: 'esp32-c3',
    name: 'ESP32-C3',
    architecture: 'RISC-V (32-bit)',
    cores: '1 Core',
    maxFreqMhz: 160,
    sramKb: 400,
    wifi: 'Wi-Fi 4 (2.4 GHz)',
    bluetooth: 'Bluetooth 5.0 LE',
    ieee802154: false,
    usb: 'Built-in USB Serial/JTAG',
    gpioCount: 22,
    ledPin: 8,
    i2cScl: 9,
    i2cSda: 8,
    adcPin: 4,
    pwmPin: 5,
    buttonPin: 10,
    dhtPin: 6,
    neoPixelPin: 7,
    highlights: 'Popular single-core RISC-V replacement for ESP8266 with BLE 5.0, hardware AES/RSA security, and built-in USB JTAG.',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 6, 7, 'GND', '5V'],
    rightGpios: ['GND', 21, 20, 19, 18, 10, 9, 8, 13, 12, 11, 'GND'],
    adcPins: [0, 1, 2, 3, 4],
    strappingPins: [2, 8, 9],
    usbPins: [18, 19],
  },
  {
    id: 'esp32-c5',
    name: 'ESP32-C5',
    architecture: 'RISC-V (32-bit)',
    cores: '1 Core + LP Core',
    maxFreqMhz: 240,
    sramKb: 384,
    wifi: 'Dual-Band Wi-Fi 6 (2.4 & 5 GHz)',
    bluetooth: 'Bluetooth 5.0 LE',
    ieee802154: true,
    usb: 'Built-in USB Serial/JTAG',
    gpioCount: 29,
    ledPin: 27,
    i2cScl: 9,
    i2cSda: 8,
    adcPin: 4,
    pwmPin: 5,
    buttonPin: 10,
    dhtPin: 6,
    neoPixelPin: 27,
    highlights: 'Espressif’s first RISC-V SoC with Dual-Band 2.4 & 5 GHz Wi-Fi 6, BLE 5.0, and Zigbee/Thread (802.15.4).',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'GND', '5V'],
    rightGpios: ['GND', 28, 27, 26, 25, 24, 23, 14, 13, 12, 11, 15, 22, 21, 'GND'],
    adcPins: [1, 2, 3, 4, 5, 6],
    strappingPins: [2, 7, 27, 28],
    usbPins: [13, 14],
  },
  {
    id: 'esp32-c6',
    name: 'ESP32-C6',
    architecture: 'RISC-V (HP + LP Core)',
    cores: '1 HP + 1 LP Core',
    maxFreqMhz: 160,
    sramKb: 512,
    wifi: 'Wi-Fi 6 (2.4 GHz)',
    bluetooth: 'Bluetooth 5.3 LE',
    ieee802154: true,
    usb: 'Built-in USB Serial/JTAG',
    gpioCount: 30,
    ledPin: 8,
    i2cScl: 7,
    i2cSda: 6,
    adcPin: 4,
    pwmPin: 5,
    buttonPin: 9,
    dhtPin: 3,
    neoPixelPin: 8,
    highlights: 'Combines 2.4 GHz Wi-Fi 6 (OFDMA/TWT), BLE 5.3, and IEEE 802.15.4 (Matter/Thread/Zigbee) with an ultra-low-power RISC-V core.',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 'GND', '5V'],
    rightGpios: ['GND', 23, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 24, 25, 'GND'],
    adcPins: [0, 1, 2, 3, 4, 5, 6],
    strappingPins: [4, 5, 8, 9, 15],
    usbPins: [12, 13],
  },
  {
    id: 'esp32-c61',
    name: 'ESP32-C61',
    architecture: 'RISC-V (32-bit)',
    cores: '1 Core',
    maxFreqMhz: 160,
    sramKb: 320,
    wifi: 'Wi-Fi 6 (2.4 GHz)',
    bluetooth: 'Bluetooth 5.0 LE',
    ieee802154: false,
    usb: 'Built-in USB Serial/JTAG',
    gpioCount: 22,
    ledPin: 8,
    i2cScl: 7,
    i2cSda: 6,
    adcPin: 4,
    pwmPin: 5,
    buttonPin: 9,
    dhtPin: 3,
    neoPixelPin: 8,
    highlights: 'Streamlined Wi-Fi 6 + BLE 5.0 RISC-V SoC with Quad/Octal PSRAM support and reduced BOM cost for mainstream IoT.',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 6, 7, 'GND', '5V'],
    rightGpios: ['GND', 21, 20, 19, 18, 13, 12, 11, 10, 9, 8, 'GND'],
    adcPins: [1, 2, 3, 4],
    strappingPins: [8, 9],
    usbPins: [12, 13],
  },
  {
    id: 'esp32-h2',
    name: 'ESP32-H2',
    architecture: 'RISC-V (32-bit)',
    cores: '1 Core',
    maxFreqMhz: 96,
    sramKb: 320,
    wifi: null,
    bluetooth: 'Bluetooth 5.3 LE',
    ieee802154: true,
    usb: 'Built-in USB Serial/JTAG',
    gpioCount: 19,
    ledPin: 8,
    i2cScl: 5,
    i2cSda: 4,
    adcPin: 1,
    pwmPin: 2,
    buttonPin: 9,
    dhtPin: 3,
    neoPixelPin: 8,
    highlights: 'Dedicated low-power IEEE 802.15.4 (Thread/Zigbee/Matter) + BLE 5.3 SoC with no Wi-Fi radio.',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 8, 9, 'GND', '5V'],
    rightGpios: ['GND', 27, 26, 25, 24, 23, 22, 14, 13, 12, 11, 'GND'],
    adcPins: [1, 2, 3, 4, 5],
    strappingPins: [2, 8, 9, 25],
    usbPins: [26, 27],
  },
  {
    id: 'esp32-h4',
    name: 'ESP32-H4',
    architecture: 'RISC-V (Dual-Core LP)',
    cores: '2 Cores',
    maxFreqMhz: 96,
    sramKb: 320,
    wifi: null,
    bluetooth: 'Bluetooth 5.4 LE',
    ieee802154: true,
    usb: 'Native USB-OTG + USB Serial/JTAG',
    gpioCount: 35,
    ledPin: 8,
    i2cScl: 5,
    i2cSda: 4,
    adcPin: 1,
    pwmPin: 2,
    buttonPin: 9,
    dhtPin: 3,
    neoPixelPin: 8,
    highlights: 'Dual-core 96 MHz RISC-V SoC for BLE 5.4 + Thread/Zigbee/Matter with native USB, DC-DC converter, and 35 GPIOs.',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 'GND', '5V'],
    rightGpios: ['GND', 28, 27, 26, 25, 24, 23, 22, 21, 20, 19, 18, 17, 14, 13, 'GND'],
    adcPins: [0, 1, 2, 3, 4, 5],
    strappingPins: [8, 9],
    usbPins: [26, 27],
  },
  {
    id: 'esp32-h21',
    name: 'ESP32-H21',
    architecture: 'RISC-V (32-bit)',
    cores: '1 Core',
    maxFreqMhz: 96,
    sramKb: 320,
    wifi: null,
    bluetooth: 'Bluetooth 5.3 LE',
    ieee802154: true,
    usb: 'Built-in USB Serial/JTAG',
    gpioCount: 19,
    ledPin: 8,
    i2cScl: 5,
    i2cSda: 4,
    adcPin: 1,
    pwmPin: 2,
    buttonPin: 9,
    dhtPin: 3,
    neoPixelPin: 8,
    highlights: 'Ultra-low-power Matter/Thread/Zigbee + BLE 5.3 SoC integrating an efficient DC-DC converter for coin-cell sensors.',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 8, 9, 'GND', '5V'],
    rightGpios: ['GND', 27, 26, 25, 24, 23, 22, 14, 13, 12, 11, 'GND'],
    adcPins: [1, 2, 3, 4, 5],
    strappingPins: [8, 9],
    usbPins: [26, 27],
  },
  {
    id: 'esp32-p4',
    name: 'ESP32-P4',
    architecture: 'RISC-V Dual HP + LP Core',
    cores: '2 HP (400 MHz) + 1 LP',
    maxFreqMhz: 400,
    sramKb: 768,
    wifi: null,
    bluetooth: null,
    ieee802154: false,
    usb: 'USB 2.0 High-Speed OTG + JTAG',
    gpioCount: 55,
    ledPin: 27,
    i2cScl: 8,
    i2cSda: 7,
    adcPin: 16,
    pwmPin: 5,
    buttonPin: 14,
    dhtPin: 4,
    neoPixelPin: 13,
    highlights: '400 MHz high-performance HMI & edge AI MCU featuring MIPI-DSI/CSI, H.264 encoder, 2D-DMA, Ethernet, and 55 GPIOs (no built-in radio).',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 'GND', '5V'],
    rightGpios: ['GND', 54, 53, 52, 51, 50, 49, 48, 47, 46, 45, 38, 37, 27, 26, 25, 24, 16, 'GND'],
    adcPins: [16, 17, 18, 19, 20, 21, 22, 23],
    touchPins: [2, 3, 4, 5, 6, 7],
    strappingPins: [34, 35, 36, 37, 38],
    usbPins: [24, 25],
  },
  {
    id: 'esp32-s31',
    name: 'ESP32-S31',
    architecture: 'RISC-V Dual HP + LP Core',
    cores: '2 HP + 1 LP Core',
    maxFreqMhz: 320,
    sramKb: 512,
    wifi: 'Dual-Band Wi-Fi 6 (2.4 & 5 GHz)',
    bluetooth: 'Bluetooth 5.4 LE',
    ieee802154: true,
    usb: 'USB 2.0 High-Speed OTG',
    gpioCount: 62,
    ledPin: 8,
    i2cScl: 9,
    i2cSda: 8,
    adcPin: 4,
    pwmPin: 5,
    buttonPin: 14,
    dhtPin: 6,
    neoPixelPin: 13,
    highlights: 'Next-gen 320 MHz dual-core RISC-V flagship combining Dual-Band Wi-Fi 6, BLE 5.4, Thread/Zigbee, High-Speed USB, and 62 GPIOs.',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 'GND', '5V'],
    rightGpios: ['GND', 48, 47, 46, 45, 44, 43, 42, 41, 40, 39, 38, 37, 21, 20, 19, 18, 17, 'GND'],
    adcPins: [1, 2, 3, 4, 5, 6, 7, 8],
    touchPins: [1, 2, 3, 4, 5, 6],
    strappingPins: [0, 3, 45, 46],
    usbPins: [19, 20],
  },
  {
    id: 'esp32-e22',
    name: 'ESP32-E22',
    architecture: 'RISC-V Wi-Fi 6E Co-Processor',
    cores: '2 Cores',
    maxFreqMhz: 240,
    sramKb: 512,
    wifi: 'Tri-Band Wi-Fi 6E (2.4 / 5 / 6 GHz)',
    bluetooth: 'Bluetooth 5.4 LE',
    ieee802154: false,
    usb: 'SDIO 3.0 / PCIe / SPI Host Interface',
    gpioCount: 24,
    ledPin: 2,
    i2cScl: 9,
    i2cSda: 8,
    adcPin: 4,
    pwmPin: 5,
    buttonPin: 10,
    dhtPin: 6,
    neoPixelPin: 7,
    highlights: 'Espressif’s Wi-Fi 6E (6 GHz, 2×2 MU-MIMO) + BLE 5.4 connectivity co-processor designed for ESP32-P4 and high-throughput hosts.',
    leftGpios: ['3V3', 'EN', 0, 1, 2, 3, 4, 5, 6, 7, 'GND', '5V'],
    rightGpios: ['GND', 23, 22, 21, 20, 19, 18, 14, 13, 10, 9, 'GND'],
    adcPins: [1, 2, 3, 4],
    strappingPins: [2, 8, 9],
  },
];

export const ESP32_BOARDS: Esp32BoardSpec[] = [
  {
    id: 'esp32',
    name: 'ESP32',
    architecture: 'Xtensa LX6 (32-bit)',
    cores: '2 Cores',
    maxFreqMhz: 240,
    sramKb: 520,
    wifi: 'Wi-Fi 4 (2.4 GHz)',
    bluetooth: 'Bluetooth 4.2 + BLE',
    ieee802154: false,
    usb: 'CP2102 / CH340 USB-UART',
    gpioCount: 34,
    ledPin: 2,
    i2cScl: 22,
    i2cSda: 21,
    adcPin: 34,
    pwmPin: 5,
    buttonPin: 14,
    dhtPin: 4,
    neoPixelPin: 13,
    highlights: 'Original dual-core ESP32 DevKitC with 2×8-bit DACs, 10 capacitive touch inputs, Hall sensor, and 34 GPIOs.',
    pins: ESP32_PINOUT,
  },
  ...BOARD_CONFIGS.map((cfg) => ({
    id: cfg.id,
    name: cfg.name,
    architecture: cfg.architecture,
    cores: cfg.cores,
    maxFreqMhz: cfg.maxFreqMhz,
    sramKb: cfg.sramKb,
    wifi: cfg.wifi,
    bluetooth: cfg.bluetooth,
    ieee802154: cfg.ieee802154,
    usb: cfg.usb,
    gpioCount: cfg.gpioCount,
    ledPin: cfg.ledPin,
    i2cScl: cfg.i2cScl,
    i2cSda: cfg.i2cSda,
    adcPin: cfg.adcPin,
    pwmPin: cfg.pwmPin,
    buttonPin: cfg.buttonPin,
    dhtPin: cfg.dhtPin,
    neoPixelPin: cfg.neoPixelPin,
    highlights: cfg.highlights,
    pins: buildPins(cfg),
  })),
];

export function getBoardById(id: Esp32BoardId): Esp32BoardSpec {
  return ESP32_BOARDS.find((b) => b.id === id) ?? ESP32_BOARDS[0];
}
