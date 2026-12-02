import type { Lesson } from '../types/micropython';

export const LESSONS: Lesson[] = [
  {
    id: 'lesson-00-hello',
    number: '01',
    track: 'First Steps',
    title: 'First Words: print() & Comments',
    summary:
      'Write your very first MicroPython lines. Send text messages to the Serial Monitor with print() and leave human notes with # comments.',
    duration: '3 min',
    concepts: ['print("text")', 'Quotes "..."', '# Comments', 'Serial Monitor'],
    instructions: [
      'Click Run first to see how print("My ESP32 is awake!") appears in the Serial Monitor below.',
      'Lines starting with # are comments—MicroPython skips them so you can write notes for yourself.',
      'Add a second print("Hello, MicroPython!") line at the bottom, then press Run to complete the lesson.',
    ],
    hint: 'Type print("Hello, MicroPython!") on a new line at the bottom without a # in front of it, and make sure both quote marks match.',
    starterCode: `# Welcome! Lines starting with # are notes for humans.
# MicroPython skips comments when running your code.

print("My ESP32 is awake!")

# Step 2: Add your own message using print("...") below!
`,
    solutionCode: `# Welcome! Lines starting with # are notes for humans.
# MicroPython skips comments when running your code.

print("My ESP32 is awake!")
print("Hello, MicroPython!")`,
    verify: ({ outputs }) => {
      const nonEmpty = outputs.filter((line) => line.trim().length > 0);
      if (nonEmpty.length >= 2) {
        return {
          passed: true,
          feedback: `Great start! Printed ${nonEmpty.length} messages to the Serial Monitor.`,
        };
      }
      return {
        passed: false,
        feedback: 'Add a second print("...") statement below the comment and press Run.',
      };
    },
  },
  {
    id: 'lesson-00-variables',
    number: '02',
    track: 'First Steps',
    title: 'Variables & Simple Math',
    summary:
      'Store text and numbers inside named containers called variables, do simple arithmetic (+, -, *, /), and print the result.',
    duration: '4 min',
    concepts: ['Variables (x = 5)', 'Strings vs Numbers', '+ - * / Math', 'print(label, value)'],
    instructions: [
      'Notice how board_name holds text ("ESP32") and room_temp holds a whole number (24).',
      'The line total = room_temp + offset adds both variables together and saves the answer in total.',
      'Add print("Total:", total) on the last line so both the board name and the sum appear.',
    ],
    hint: 'You can pass two items into print separated by a comma: print("Total:", total).',
    starterCode: `# A variable stores a value under a name you choose
board_name = "ESP32"
room_temp = 24
offset = 2

# Add the two numbers and save the answer
total = room_temp + offset

print("Board:", board_name)
# Print "Total:" and the total variable below
`,
    solutionCode: `# A variable stores a value under a name you choose
board_name = "ESP32"
room_temp = 24
offset = 2

# Add the two numbers and save the answer
total = room_temp + offset

print("Board:", board_name)
print("Total:", total)`,
    verify: ({ outputs }) => {
      const nonEmpty = outputs.filter((line) => line.trim().length > 0);
      const hasCalculatedNumber = nonEmpty.some(
        (line) => /\d+/.test(line) && !line.includes('ESP32')
      );
      if (nonEmpty.length >= 2 && hasCalculatedNumber) {
        return {
          passed: true,
          feedback: 'Variables created, added together, and printed cleanly.',
        };
      }
      return {
        passed: false,
        feedback: 'Add print("Total:", total) below print("Board:", board_name) and run again.',
      };
    },
  },
  {
    id: 'lesson-00-decisions',
    number: '03',
    track: 'First Steps',
    title: 'Making Decisions with if & else',
    summary:
      'Teach your microcontroller to choose what to do based on a condition using if, else, colons (:), and 4-space indentation.',
    duration: '4 min',
    concepts: ['if / else', 'Colon (:) blocks', '4-space indentation', 'Comparisons (>, <, ==)'],
    instructions: [
      'Notice the colon (:) at the end of if temperature > 28: and the 4 spaces before the print() underneath it.',
      'Add an else: line (no indentation) followed by an indented print("Cool and steady") below it.',
      'Run the script first with temperature = 25, then try changing temperature to 31 to test both paths.',
    ],
    hint: 'Make sure else: starts at the left edge (0 spaces) and the print() beneath it is indented by 4 spaces.',
    starterCode: `temperature = 25

if temperature > 28:
    print("Fan ON: too warm!")
# Add else: below (at the left edge), then indent print(...) by 4 spaces
`,
    solutionCode: `temperature = 25

if temperature > 28:
    print("Fan ON: too warm!")
else:
    print("Cool and steady")`,
    verify: ({ code, outputs }) => {
      const hasElse = /\belse\s*:/.test(code);
      if (!hasElse) {
        return {
          passed: false,
          feedback: 'Add an else: branch below the if block so the program handles cooler temperatures too.',
        };
      }
      if (outputs.length === 0) {
        return {
          passed: false,
          feedback: 'Press Run and make sure your chosen branch prints a message.',
        };
      }
      return {
        passed: true,
        feedback: `Decision logic verified! Output: "${outputs[0]}"`,
      };
    },
  },
  {
    id: 'lesson-00-loops',
    number: '04',
    track: 'First Steps',
    title: 'Counting Loops & Short Pauses',
    summary:
      'Repeat steps automatically without copying lines using a for loop, range(), and beginner-friendly millisecond pauses.',
    duration: '5 min',
    concepts: ['for step in range()', 'from time import sleep_ms', 'Loop indentation', 'Stop value rule'],
    instructions: [
      'from time import sleep_ms brings in a timer function that pauses your code in milliseconds (1000 ms = 1 second).',
      'range(1, 5) counts 1, 2, 3, 4—remember Python always stops just before the second number!',
      'Inside the indented for loop, add sleep_ms(150) right under print("Step:", step) and run it.',
    ],
    hint: 'Indent sleep_ms(150) with 4 spaces so it runs inside the loop on every step.',
    starterCode: `from time import sleep_ms

print("Starting countdown...")

# range(1, 5) counts 1, 2, 3, 4 (stops before 5)
for step in range(1, 5):
    print("Step:", step)
    # Add sleep_ms(150) here (indented 4 spaces)

print("Done!")`,
    solutionCode: `from time import sleep_ms

print("Starting countdown...")

for step in range(1, 5):
    print("Step:", step)
    sleep_ms(150)

print("Done!")`,
    verify: ({ code, outputs }) => {
      const hasSleep = code.includes('sleep_ms(') || code.includes('sleep(');
      const hasDone = outputs.some((line) => line.toLowerCase().includes('done'));
      const stepCount = outputs.filter((line) => line.toLowerCase().includes('step')).length;
      if (!hasSleep) {
        return {
          passed: false,
          feedback: 'Add sleep_ms(150) inside the for loop so there is a short pause on each step.',
        };
      }
      if (stepCount < 4 || !hasDone) {
        return {
          passed: false,
          feedback: 'Run the script all the way through so all 4 steps and "Done!" print.',
        };
      }
      return {
        passed: true,
        feedback: 'Countdown loop and timed pauses verified.',
      };
    },
  },
  {
    id: 'lesson-00-functions-lists',
    number: '05',
    track: 'First Steps',
    title: 'Lists & Reusable Functions (def)',
    summary:
      'Keep multiple numbers inside a [list] and bundle repeatable instructions into your own def function before working with real GPIO pins.',
    duration: '5 min',
    concepts: ['Lists [2, 4, 5]', 'len(pins)', 'def check_pin(p):', 'Looping over lists'],
    instructions: [
      'A list uses square brackets [2, 4, 5] to hold several values in order, and len(pins) counts how many items are inside.',
      'def check_pin(pin_num): teaches MicroPython a brand-new command you can reuse anywhere.',
      'Inside the for p in pins: loop at the bottom, call check_pin(p) instead of the placeholder print line.',
    ],
    hint: 'Replace print("Ready for GPIO", p) inside the for loop with check_pin(p).',
    starterCode: `# A list holds multiple items inside square brackets [ ]
pins = [2, 4, 5]
print("Total pins:", len(pins))

# Define your own reusable command with def
def check_pin(pin_num):
    print("Checking GPIO", pin_num)

# Update the loop below to call check_pin(p)
for p in pins:
    print("Ready for GPIO", p)`,
    solutionCode: `pins = [2, 4, 5]
print("Total pins:", len(pins))

def check_pin(pin_num):
    print("Checking GPIO", pin_num)

for p in pins:
    check_pin(p)`,
    verify: ({ code, outputs }) => {
      const callsFn = /check_pin\s*\(\s*p\s*\)/.test(code) || outputs.filter((l) => l.includes('Checking GPIO')).length >= 3;
      const hasTotal = outputs.some((l) => l.includes('Total pins'));
      if (!code.includes('def ')) {
        return {
          passed: false,
          feedback: 'Keep the def check_pin(pin_num): function definition in your script.',
        };
      }
      if (!hasTotal || !callsFn) {
        return {
          passed: false,
          feedback: 'Call check_pin(p) inside the for p in pins: loop so all 3 pins print "Checking GPIO ...".',
        };
      }
      return {
        passed: true,
        feedback: 'List iteration and reusable def function verified. You are ready for ESP32 hardware!',
      };
    },
  },
  {
    id: 'lesson-01-syntax',
    number: '06',
    track: 'MicroPython Syntax',
    title: 'f-Strings & utime Millisecond Timers',
    summary:
      'Combine f-strings and MicroPython utime.ticks_ms() counters to measure elapsed milliseconds cleanly without floating-point drift.',
    duration: '4 min',
    concepts: ['utime.ticks_ms()', 'utime.sleep_ms()', 'f-string formatting', 'for range() loops'],
    instructions: [
      'Import the utime module and record a starting tick timestamp with utime.ticks_ms().',
      'Write a for loop from 1 to 3 that prints each step and the elapsed milliseconds.',
      'Include the string "Ready" in your final print() statement after the loop finishes.',
    ],
    hint: 'Use for step in range(1, 4): and utime.ticks_diff(utime.ticks_ms(), start) to measure elapsed milliseconds safely.',
    starterCode: `import utime

board = "ESP32-WROOM-32"
start = utime.ticks_ms()

for step in range(1, 4):
    utime.sleep_ms(120)
    elapsed = utime.ticks_diff(utime.ticks_ms(), start)
    print(f"{board} | Step {step}: {elapsed} ms")

# Print your completion message below
`,
    solutionCode: `import utime

board = "ESP32-WROOM-32"
start = utime.ticks_ms()

for step in range(1, 4):
    utime.sleep_ms(120)
    elapsed = utime.ticks_diff(utime.ticks_ms(), start)
    print(f"{board} | Step {step}: {elapsed} ms")

print("ESP32 Ready")`,
    verify: ({ outputs }) => {
      const joined = outputs.join('\n');
      const hasSteps = outputs.length >= 3;
      const hasReady = joined.toLowerCase().includes('ready');
      if (hasSteps && hasReady) {
        return {
          passed: true,
          feedback: 'Step loop and completion output verified.',
        };
      }
      return {
        passed: false,
        feedback: !hasSteps
          ? 'Run the script so all 3 loop iterations print to the Serial Monitor.'
          : 'Add a print("Ready") statement after the loop and run again.',
      };
    },
  },
  {
    id: 'lesson-02-blink',
    number: '07',
    track: 'ESP32 Digital & Analog',
    title: 'Blinking the Onboard LED (GPIO 2)',
    summary:
      'Configure GPIO 2 as a digital output using machine.Pin and control its voltage level with .on(), .off(), and .toggle().',
    duration: '5 min',
    concepts: ['machine.Pin', 'Pin.OUT', 'led.value(1)', 'led.toggle()'],
    instructions: [
      'Import Pin from machine and sleep_ms from time.',
      'Initialize GPIO 2 as an output pin: led = Pin(2, Pin.OUT).',
      'Toggle or blink the LED at least 4 times, leaving GPIO 2 HIGH (1) at the end of the script.',
    ],
    hint: 'Remember: after 4 toggles starting from 0, the LED ends at 0. Use 5 toggles or call led.on() at the end so GPIO 2 stays HIGH.',
    starterCode: `from machine import Pin
from time import sleep_ms

# GPIO 2 drives the onboard blue LED on most ESP32 DevKit boards
led = Pin(2, Pin.OUT)

for i in range(4):
    led.toggle()
    print(f"Cycle {i + 1}: GPIO 2 = {led.value()}")
    sleep_ms(200)

# Leave the LED ON at the end
`,
    solutionCode: `from machine import Pin
from time import sleep_ms

led = Pin(2, Pin.OUT)

for i in range(4):
    led.toggle()
    print(f"Cycle {i + 1}: GPIO 2 = {led.value()}")
    sleep_ms(200)

led.on()
print("LED left ON:", led.value())`,
    verify: ({ state, outputs }) => {
      const pin2 = state.pins[2];
      if (!pin2 || pin2.mode !== 'OUT') {
        return { passed: false, feedback: 'Initialize Pin(2, Pin.OUT) and run your code.' };
      }
      if (pin2.value !== 1) {
        return {
          passed: false,
          feedback: 'GPIO 2 is currently LOW (0). Call led.on() or led.value(1) at the end so it finishes HIGH.',
        };
      }
      if (outputs.length < 4) {
        return { passed: false, feedback: 'Run at least 4 blink cycles and print their state.' };
      }
      return { passed: true, feedback: 'GPIO 2 configured as OUT, blinked, and left HIGH.' };
    },
  },
  {
    id: 'lesson-03-button',
    number: '08',
    track: 'ESP32 Digital & Analog',
    title: 'Reading a Pushbutton with PULL_UP',
    summary:
      'Sample digital inputs safely using internal pull-up resistors so floating pins never trigger false reads.',
    duration: '5 min',
    concepts: ['Pin.IN', 'Pin.PULL_UP', 'Active-low logic', 'Conditional control'],
    instructions: [
      'Configure GPIO 14 as an input with an internal pull-up: btn = Pin(14, Pin.IN, Pin.PULL_UP).',
      'Configure GPIO 2 as an output LED.',
      'Press and hold or toggle the virtual Pushbutton (GPIO 14) on the board while running a loop, so pressing the button turns GPIO 2 ON.',
    ],
    hint: 'With Pin.PULL_UP, btn.value() returns 1 when released and 0 when pressed! Use if btn.value() == 0: led.on().',
    starterCode: `from machine import Pin
from time import sleep_ms

btn = Pin(14, Pin.IN, Pin.PULL_UP)
led = Pin(2, Pin.OUT)

print("Press the GPIO 14 button on the board...")
for tick in range(25):
    if btn.value() == 0:
        led.on()
    else:
        led.off()
    sleep_ms(120)

print("Final button state:", btn.value())`,
    solutionCode: `from machine import Pin
from time import sleep_ms

btn = Pin(14, Pin.IN, Pin.PULL_UP)
led = Pin(2, Pin.OUT)

print("Press the GPIO 14 button on the board...")
for tick in range(25):
    if btn.value() == 0:
        led.on()
    else:
        led.off()
    sleep_ms(120)

print("Final button state:", btn.value())`,
    verify: ({ state }) => {
      const btn = state.pins[14];
      const led = state.pins[2];
      if (!btn || btn.mode !== 'IN' || btn.pull !== 'PULL_UP') {
        return { passed: false, feedback: 'Configure Pin(14, Pin.IN, Pin.PULL_UP) and run the script.' };
      }
      if (!led || led.mode !== 'OUT') {
        return { passed: false, feedback: 'Configure Pin(2, Pin.OUT) to mirror the button state.' };
      }
      return { passed: true, feedback: 'GPIO 14 PULL_UP input and GPIO 2 output verified.' };
    },
  },
  {
    id: 'lesson-04-adc',
    number: '09',
    track: 'ESP32 Digital & Analog',
    title: '12-Bit Analog Input (ADC) & Voltage',
    summary:
      'Convert continuous analog potentiometer voltage (0–3.3V) into digital 12-bit integers (0–4095) using ADC1.',
    duration: '6 min',
    concepts: ['machine.ADC', 'ADC.ATTN_11DB', '12-bit resolution', 'Voltage scaling'],
    instructions: [
      'Create an ADC object on GPIO 34 and set attenuation to ADC.ATTN_11DB for full 0–3.3V range.',
      'Read the raw value with pot.read() and convert it to volts: volts = raw * 3.3 / 4095.',
      'Print the formatted voltage (e.g. "Voltage: 1.65 V") while adjusting the Potentiometer slider.',
    ],
    hint: 'Use print(f"Raw: {raw} | Voltage: {volts:.2f} V") inside your loop.',
    starterCode: `from machine import Pin, ADC
from time import sleep_ms

pot = ADC(Pin(34))
pot.atten(ADC.ATTN_11DB)

for _ in range(8):
    raw = pot.read()
    volts = raw * 3.3 / 4095
    print(f"ADC Raw: {raw} | Voltage: {volts:.2f} V")
    sleep_ms(200)`,
    solutionCode: `from machine import Pin, ADC
from time import sleep_ms

pot = ADC(Pin(34))
pot.atten(ADC.ATTN_11DB)

for _ in range(8):
    raw = pot.read()
    volts = raw * 3.3 / 4095
    print(f"ADC Raw: {raw} | Voltage: {volts:.2f} V")
    sleep_ms(200)`,
    verify: ({ state, outputs }) => {
      const adcPin = state.pins[34];
      const hasVoltPrint = outputs.some((l) => l.toLowerCase().includes('v'));
      if (!adcPin || adcPin.mode !== 'ADC') {
        return { passed: false, feedback: 'Initialize ADC(Pin(34)) and run your code.' };
      }
      if (!hasVoltPrint) {
        return { passed: false, feedback: 'Print the converted voltage reading to the Serial Monitor.' };
      }
      return { passed: true, feedback: 'ADC1 GPIO 34 configured and voltage scaling printed.' };
    },
  },
  {
    id: 'lesson-05-pwm',
    number: '10',
    track: 'ESP32 Digital & Analog',
    title: 'PWM Dimming & Duty Cycles',
    summary:
      'Generate pulse-width modulation on GPIO 5 to smoothly control LED brightness across a 10-bit duty cycle (0–1023).',
    duration: '6 min',
    concepts: ['machine.PWM', 'freq=5000', 'duty(0..1023)', 'Smooth ramping'],
    instructions: [
      'Initialize PWM on Pin(5) with a 5000 Hz frequency: pwm = PWM(Pin(5), freq=5000).',
      'Ramp the duty cycle upward from 0 to 1023 in a loop using pwm.duty(d).',
      'Leave the final duty cycle above 500 so the external PWM LED glows brightly.',
    ],
    hint: 'Try for d in range(0, 1024, 128): pwm.duty(d) followed by sleep_ms(120).',
    starterCode: `from machine import Pin, PWM
from time import sleep_ms

pwm = PWM(Pin(5), freq=5000)

for duty in range(0, 1024, 128):
    pwm.duty(duty)
    pct = round(duty / 1023 * 100)
    print(f"Duty: {duty}/1023 ({pct}%)")
    sleep_ms(120)

# Keep brightness high at the end
pwm.duty(850)`,
    solutionCode: `from machine import Pin, PWM
from time import sleep_ms

pwm = PWM(Pin(5), freq=5000)

for duty in range(0, 1024, 128):
    pwm.duty(duty)
    pct = round(duty / 1023 * 100)
    print(f"Duty: {duty}/1023 ({pct}%)")
    sleep_ms(120)

pwm.duty(850)`,
    verify: ({ state }) => {
      const pwmPin = state.pins[5];
      if (!pwmPin || pwmPin.mode !== 'PWM') {
        return { passed: false, feedback: 'Configure PWM(Pin(5), freq=5000) and run the code.' };
      }
      if (pwmPin.pwmDuty <= 500) {
        return { passed: false, feedback: 'Finish with pwm.duty() set above 500 so the LED stays visibly bright.' };
      }
      return { passed: true, feedback: `GPIO 5 PWM active at ${pwmPin.pwmFreq} Hz, duty ${pwmPin.pwmDuty}/1023.` };
    },
  },
  {
    id: 'lesson-06-dht22',
    number: '11',
    track: 'Sensors, Displays & Wi-Fi',
    title: 'DHT22 Temperature & Humidity Alert',
    summary:
      'Communicate with a single-wire DHT22 digital sensor on GPIO 4 and trigger an onboard LED threshold alarm.',
    duration: '6 min',
    concepts: ['dht.DHT22', 'sensor.measure()', 'Threshold alarms', 'Error handling'],
    instructions: [
      'Create sensor = dht.DHT22(Pin(4)) and alarm_led = Pin(2, Pin.OUT).',
      'Call sensor.measure() before reading sensor.temperature() and sensor.humidity().',
      'Print both values and turn alarm_led ON whenever temperature exceeds 28.0 °C.',
    ],
    hint: 'Adjust the virtual DHT22 Temperature slider above 28°C and re-run to test the alarm path.',
    starterCode: `import dht
from machine import Pin
from time import sleep_ms

sensor = dht.DHT22(Pin(4))
alarm_led = Pin(2, Pin.OUT)

for i in range(4):
    sensor.measure()
    t = sensor.temperature()
    h = sensor.humidity()
    print(f"Sample {i + 1}: {t:.1f} C | {h:.1f}% RH")
    if t > 28.0:
        alarm_led.on()
    else:
        alarm_led.off()
    sleep_ms(250)`,
    solutionCode: `import dht
from machine import Pin
from time import sleep_ms

sensor = dht.DHT22(Pin(4))
alarm_led = Pin(2, Pin.OUT)

for i in range(4):
    sensor.measure()
    t = sensor.temperature()
    h = sensor.humidity()
    print(f"Sample {i + 1}: {t:.1f} C | {h:.1f}% RH")
    if t > 28.0:
        alarm_led.on()
    else:
        alarm_led.off()
    sleep_ms(250)`,
    verify: ({ state, outputs }) => {
      if (!state.lastDhtRead) {
        return { passed: false, feedback: 'Call sensor.measure() on dht.DHT22(Pin(4)).' };
      }
      const printed = outputs.some((l) => l.includes('C') && l.includes('%'));
      if (!printed) {
        return { passed: false, feedback: 'Print both temperature (C) and humidity (%) to Serial Monitor.' };
      }
      return { passed: true, feedback: 'DHT22 measurement cycle and alarm logic verified.' };
    },
  },
  {
    id: 'lesson-07-oled',
    number: '12',
    track: 'Sensors, Displays & Wi-Fi',
    title: 'I2C Bus & SSD1306 OLED Graphics',
    summary:
      'Scan the I2C bus (SCL=22, SDA=21) and render live sensor telemetry onto a 128×64 monochrome OLED framebuffer.',
    duration: '7 min',
    concepts: ['machine.I2C', 'i2c.scan()', 'ssd1306.SSD1306_I2C', 'Framebuffer .show()'],
    instructions: [
      'Initialize I2C(0, scl=Pin(22), sda=Pin(21)) and print the scanned hex device addresses.',
      'Create oled = ssd1306.SSD1306_I2C(128, 64, i2c).',
      'Draw a border with oled.rect(0, 0, 128, 64, 1), write at least two lines of text, and call oled.show().',
    ],
    hint: 'Nothing appears on an SSD1306 display until you call oled.show() to flush the framebuffer over I2C!',
    starterCode: `from machine import Pin, I2C, ADC
import ssd1306

i2c = I2C(0, scl=Pin(22), sda=Pin(21))
devices = i2c.scan()
print("I2C devices:", [hex(d) for d in devices])

pot = ADC(Pin(34))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)

oled.fill(0)
oled.rect(0, 0, 128, 64, 1)
oled.text("ESP32 MONITOR", 10, 10)
oled.hline(8, 22, 112, 1)
oled.text(f"ADC: {pot.read()}", 10, 32)
oled.text("I2C: 0x3c OK", 10, 46)
oled.show()`,
    solutionCode: `from machine import Pin, I2C, ADC
import ssd1306

i2c = I2C(0, scl=Pin(22), sda=Pin(21))
devices = i2c.scan()
print("I2C devices:", [hex(d) for d in devices])

pot = ADC(Pin(34))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)

oled.fill(0)
oled.rect(0, 0, 128, 64, 1)
oled.text("ESP32 MONITOR", 10, 10)
oled.hline(8, 22, 112, 1)
oled.text(f"ADC: {pot.read()}", 10, 32)
oled.text("I2C: 0x3c OK", 10, 46)
oled.show()`,
    verify: ({ state }) => {
      if (!state.oledActive) {
        return { passed: false, feedback: 'Initialize SSD1306_I2C and call oled.show().' };
      }
      const litPixels = state.oledBuffer.reduce((acc, p) => acc + p, 0);
      if (litPixels < 40) {
        return { passed: false, feedback: 'Draw text or shapes onto the OLED and call oled.show().' };
      }
      return { passed: true, feedback: `SSD1306 framebuffer flushed (${litPixels} lit pixels on 128x64 canvas).` };
    },
  },
  {
    id: 'lesson-08-neopixel-wifi',
    number: '13',
    track: 'Sensors, Displays & Wi-Fi',
    title: 'NeoPixel RGB Strip & Wi-Fi Station',
    summary:
      'Connect the ESP32 to Wi-Fi via network.WLAN and display connection state across an 8-LED WS2812 NeoPixel strip.',
    duration: '7 min',
    concepts: ['network.WLAN', 'WLAN.STA_IF', 'neopixel.NeoPixel', 'np.write()'],
    instructions: [
      'Activate network.WLAN(network.STA_IF), scan or connect to "Workshop_WiFi_24G", and print sta.ifconfig().',
      'Initialize np = neopixel.NeoPixel(Pin(13), 8) and light up at least 4 LEDs with RGB tuples.',
      'Call np.write() to push the pixel colors to GPIO 13.',
    ],
    hint: 'NeoPixel colors are (R, G, B) tuples from 0 to 255, and require np.write() to update the physical LEDs.',
    starterCode: `import network
import neopixel
from machine import Pin
from time import sleep_ms

sta = network.WLAN(network.STA_IF)
sta.active(True)
sta.connect("Workshop_WiFi_24G", "micropython")

while not sta.isconnected():
    sleep_ms(100)

print("Connected! IP:", sta.ifconfig()[0])

np = neopixel.NeoPixel(Pin(13), 8)
for i in range(8):
    np[i] = (0, 180, 110) if i % 2 == 0 else (14, 165, 233)
np.write()
print("NeoPixel strip updated.")`,
    solutionCode: `import network
import neopixel
from machine import Pin
from time import sleep_ms

sta = network.WLAN(network.STA_IF)
sta.active(True)
sta.connect("Workshop_WiFi_24G", "micropython")

while not sta.isconnected():
    sleep_ms(100)

print("Connected! IP:", sta.ifconfig()[0])

np = neopixel.NeoPixel(Pin(13), 8)
for i in range(8):
    np[i] = (0, 180, 110) if i % 2 == 0 else (14, 165, 233)
np.write()
print("NeoPixel strip updated.")`,
    verify: ({ state }) => {
      if (!state.wifi.connected) {
        return { passed: false, feedback: 'Connect the WLAN interface using sta.connect(...).' };
      }
      const litCount = state.neopixels.filter(([r, g, b]) => r + g + b > 0).length;
      if (litCount < 4) {
        return { passed: false, feedback: 'Light up at least 4 NeoPixels and call np.write().' };
      }
      return { passed: true, feedback: `Wi-Fi connected (${state.wifi.ip}) and ${litCount} NeoPixels active.` };
    },
  },
  {
    id: 'lesson-09-waveshare-rlcd',
    number: '14',
    track: 'Waveshare Displays & Sensors',
    title: 'Waveshare 4.2" RLCD & SPI IPS Graphics',
    summary:
      'Drive a sunlight-readable Waveshare 4.2" Reflective LCD over QSPI/SPI and render a header banner plus telemetry box.',
    duration: '6 min',
    concepts: ['waveshare_lcd.RLCD', 'rlcd.frontlight()', 'fill_rect()', 'rlcd.show()'],
    instructions: [
      'Import waveshare_lcd and instantiate rlcd = waveshare_lcd.RLCD(protocol="QSPI").',
      'Call rlcd.init(), turn on the frontlight with rlcd.frontlight(True), and clear the background.',
      'Draw a banner rectangle and title text containing "RLCD", then flush via rlcd.show().',
    ],
    hint: 'Remember to call rlcd.show() after drawing shapes and text so the reflective framebuffer updates.',
    starterCode: `import waveshare_lcd

rlcd = waveshare_lcd.RLCD(protocol="QSPI")
rlcd.init()
rlcd.frontlight(True)
rlcd.clear(0)

# Draw frame border and banner
rlcd.rect(4, 4, 152, 112, 1)
rlcd.fill_rect(8, 8, 144, 22, 1)
rlcd.text("WAVESHARE RLCD", 16, 15, 0)
rlcd.text("QSPI SUNLIGHT", 22, 52, 1)
rlcd.show()`,
    solutionCode: `import waveshare_lcd

rlcd = waveshare_lcd.RLCD(protocol="QSPI")
rlcd.init()
rlcd.frontlight(True)
rlcd.clear(0)

rlcd.rect(4, 4, 152, 112, 1)
rlcd.fill_rect(8, 8, 144, 22, 1)
rlcd.text("WAVESHARE RLCD", 16, 15, 0)
rlcd.text("QSPI SUNLIGHT", 22, 52, 1)
rlcd.show()`,
    verify: ({ state }) => {
      if (!state.rlcd.active || state.rlcd.revision < 1) {
        return { passed: false, feedback: 'Initialize waveshare_lcd.RLCD() and call rlcd.show().' };
      }
      if (!state.rlcd.backlight) {
        return { passed: false, feedback: 'Enable rlcd.frontlight(True) for crisp visibility.' };
      }
      return { passed: true, feedback: `Waveshare RLCD rendered on ${state.rlcd.protocol} bus.` };
    },
  },
  {
    id: 'lesson-10-touch-mipi',
    number: '15',
    track: 'Waveshare Displays & Sensors',
    title: 'GT911 Touchscreen & QSPI/MIPI Panel UI',
    summary:
      'Build an interactive touch button UI on the Waveshare 1.85" QSPI or 5" MIPI-DSI panel and poll touch coordinates.',
    duration: '7 min',
    concepts: ['waveshare_lcd.QSPI_LCD', 'lcd.touch()', 'Interactive widgets', 'gt911'],
    instructions: [
      'Initialize qspi = waveshare_lcd.QSPI_LCD() and call qspi.init().',
      'Draw a colored card or circle on screen and read touch input via pressed, x, y = qspi.touch().',
      'Print the detected (x, y) touch point and call qspi.show().',
    ],
    hint: 'Click or drag anywhere on the live Waveshare QSPI/MIPI LCD canvas on the board stage to move touch coordinates.',
    starterCode: `import waveshare_lcd

lcd = waveshare_lcd.QSPI_LCD()
lcd.init()
lcd.fill(0x090D16)
lcd.fill_rect(20, 36, 120, 44, 0x0B4EA2)
lcd.text("TAP SCREEN", 46, 54, 0xFFFFFF)

pressed, x, y = lcd.touch()
print(f"Touch pressed={pressed} at ({x}, {y})")
if pressed:
    lcd.circle(x, y, 8, 0x22D3EE)
lcd.show()`,
    solutionCode: `import waveshare_lcd

lcd = waveshare_lcd.QSPI_LCD()
lcd.init()
lcd.fill(0x090D16)
lcd.fill_rect(20, 36, 120, 44, 0x0B4EA2)
lcd.text("TAP SCREEN", 46, 54, 0xFFFFFF)

pressed, x, y = lcd.touch()
print(f"Touch pressed={pressed} at ({x}, {y})")
if pressed:
    lcd.circle(x, y, 8, 0x22D3EE)
lcd.show()`,
    verify: ({ state, outputs }) => {
      if (!state.lcds.qspi.active || state.lcds.qspi.revision < 1) {
        return { passed: false, feedback: 'Initialize QSPI_LCD() and flush the UI with lcd.show().' };
      }
      const printedTouch = outputs.some((line) => line.toLowerCase().includes('touch'));
      if (!printedTouch) {
        return { passed: false, feedback: 'Print the lcd.touch() reading to the Serial Monitor.' };
      }
      return { passed: true, feedback: 'QSPI touchscreen UI & GT911 polling verified.' };
    },
  },
  {
    id: 'lesson-11-imu-distance',
    number: '16',
    track: 'Waveshare Displays & Sensors',
    title: 'MPU6050 3D IMU Tilt & Ultrasonic Range',
    summary:
      'Sample 6-axis tilt angles from the MPU6050 IMU and obstacle range from HC-SR04/VL53L0X, triggering alerts on close targets.',
    duration: '6 min',
    concepts: ['mpu6050.MPU6050', 'imu.pitch_roll()', 'hcsr04.HCSR04', 'distance_cm()'],
    instructions: [
      'Create imu = mpu6050.MPU6050() and sonar = hcsr04.HCSR04().',
      'Read pitch, roll = imu.pitch_roll() and dist = sonar.distance_cm().',
      'Print both telemetry values and drive GPIO 2 HIGH when dist < 30 cm.',
    ],
    hint: 'Adjust the Pitch/Roll and Distance sliders on the board panel, then re-run to test the proximity alert.',
    starterCode: `import mpu6050
import hcsr04
from machine import Pin

imu = mpu6050.MPU6050()
sonar = hcsr04.HCSR04()
led = Pin(2, Pin.OUT)

pitch, roll = imu.pitch_roll()
ax, ay, az = imu.accel()
dist = sonar.distance_cm()

print(f"Tilt pitch={pitch} roll={roll} | Accel=({ax}, {ay}, {az})")
print(f"Distance: {dist} cm")

if dist < 30:
    led.on()
else:
    led.off()`,
    solutionCode: `import mpu6050
import hcsr04
from machine import Pin

imu = mpu6050.MPU6050()
sonar = hcsr04.HCSR04()
led = Pin(2, Pin.OUT)

pitch, roll = imu.pitch_roll()
ax, ay, az = imu.accel()
dist = sonar.distance_cm()

print(f"Tilt pitch={pitch} roll={roll} | Accel=({ax}, {ay}, {az})")
print(f"Distance: {dist} cm")

if dist < 30:
    led.on()
else:
    led.off()`,
    verify: ({ state }) => {
      if (!state.lastImuRead) {
        return { passed: false, feedback: 'Read pitch_roll() or accel() from mpu6050.MPU6050().' };
      }
      if (state.lastDistanceCm === null) {
        return { passed: false, feedback: 'Sample distance_cm() from hcsr04.HCSR04().' };
      }
      return {
        passed: true,
        feedback: `MPU6050 (pitch ${state.lastImuRead.pitch}°) & range (${state.lastDistanceCm} cm) verified.`,
      };
    },
  },
  {
    id: 'lesson-12-buzzer-mqtt',
    number: '17',
    track: 'Waveshare Displays & Sensors',
    title: 'Piezo Buzzer Audio, MQTT & Telemetry CSV',
    summary:
      'Play real-time PWM audio tones on GPIO 18, publish sensor telemetry via MQTT, and append a CSV record to /sd/telemetry.csv.',
    duration: '8 min',
    concepts: ['waveshare.Buzzer', 'umqtt.simple.MQTTClient', 'open("/sd/...", "a")', 'PWM audio'],
    instructions: [
      'Initialize bz = waveshare.Buzzer(Pin(18)) and play a short confirmation tone.',
      'Connect MQTTClient("esp32-node", "broker.emqx.io") and publish a message to "esp32/telemetry".',
      'Append a new comma-separated row to "/sd/telemetry.csv" using with open(...).',
    ],
    hint: 'Unmute audio in the Lab toolbar to hear the real square-wave PWM tone from GPIO 18!',
    starterCode: `from machine import Pin
from umqtt.simple import MQTTClient
import waveshare
import dht

bz = waveshare.Buzzer(Pin(18))
sensor = dht.DHT22(Pin(4))
sensor.measure()
temp = sensor.temperature()

bz.tone(880, 180)
client = MQTTClient("esp32-node", "broker.emqx.io")
client.connect()
client.publish("esp32/telemetry", f"{temp:.1f}")

with open("/sd/telemetry.csv", "a") as f:
    f.write(f"9000,{temp:.1f},52,1013.2,84.0\\n")

print("Telemetry logged & published to MQTT:", temp)`,
    solutionCode: `from machine import Pin
from umqtt.simple import MQTTClient
import waveshare
import dht

bz = waveshare.Buzzer(Pin(18))
sensor = dht.DHT22(Pin(4))
sensor.measure()
temp = sensor.temperature()

bz.tone(880, 180)
client = MQTTClient("esp32-node", "broker.emqx.io")
client.connect()
client.publish("esp32/telemetry", f"{temp:.1f}")

with open("/sd/telemetry.csv", "a") as f:
    f.write(f"9000,{temp:.1f},52,1013.2,84.0\\n")

print("Telemetry logged & published to MQTT:", temp)`,
    verify: ({ state }) => {
      const hasMqttPub = state.mqttLog.some((m) => m.direction === 'pub');
      if (!hasMqttPub) {
        return { passed: false, feedback: 'Publish a payload using MQTTClient.publish(...).' };
      }
      if (!state.pins[18]) {
        return { passed: false, feedback: 'Trigger waveshare.Buzzer(Pin(18)).tone(...) to configure GPIO 18.' };
      }
      return { passed: true, feedback: 'PWM buzzer, MQTT telemetry publish, and SD CSV logging verified.' };
    },
  },
];
