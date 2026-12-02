import type { SyntaxEntry } from '../types/micropython';

export const SYNTAX_LIBRARY: SyntaxEntry[] = [
  // =========================================================================
  // KEYWORDS & FLOW
  // =========================================================================
  {
    id: 'syn-comments',
    headword: '# Comments',
    partOfSpeech: 'Statement',
    category: 'Keywords & Flow',
    title: 'Single-Line Comments & Doc Notes',
    signature: '# comment text',
    summary:
      'Anything after a # symbol on a line is ignored by MicroPython. Use comments to explain wiring, pin numbers, or why a step exists.',
    code: `# Configure the onboard LED on GPIO 2
pin_number = 2  # Inline comment after code
print("Comment lines are skipped automatically!")`,
    notes: [
      'Inline comments work at the end of any line after at least two spaces.',
      'A # inside quotation marks like "#FFFFFF" is treated as text, not a comment.',
    ],
    seeAlso: ['syn-variables', 'syn-print'],
  },
  {
    id: 'syn-variables',
    headword: '= Variables',
    partOfSpeech: 'Statement',
    category: 'Keywords & Flow',
    title: 'Variable Assignment & Naming',
    signature: 'name = value',
    summary:
      'Creates or updates a named container that stores a number, text string, list, or hardware pin object in memory.',
    params: [
      { name: 'name', meaning: 'Lowercase letters, digits, or underscores (cannot start with a digit).' },
      { name: 'value', meaning: 'Any expression, literal, list, or object returned by a function.' },
    ],
    code: `board = "ESP32"
led_pin = 2
volts = 3.3

# Reassign or update in place using +=
count = 1
count += 4
print(board, "Pin:", led_pin, "Count:", count)`,
    notes: [
      'Use snake_case names like sensor_temp rather than spaces or reserved words like for or if.',
      'You can unpack multiple values in one line: a, b = 10, 20.',
    ],
    seeAlso: ['syn-numbers', 'syn-math-ops', 'syn-casting'],
  },
  {
    id: 'syn-if-else',
    headword: 'if / elif / else',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'Conditional Branching (if, elif, else)',
    signature: 'if cond1:\n    ...\nelif cond2:\n    ...\nelse:\n    ...',
    summary:
      'Runs different blocks of indented code depending on whether a condition evaluates to True or False.',
    pythonDiff: 'MicroPython supports inline ternary expressions too: label = "HOT" if t > 30 else "OK".',
    params: [
      { name: 'cond1', meaning: 'Any comparison or boolean expression ending with a colon (:).' },
      { name: '4 spaces', meaning: 'Every line inside a branch must share the exact same indentation.' },
    ],
    code: `temp = 29

if temp >= 30:
    print("Alert: High temperature")
elif temp >= 22:
    print("Status: Normal room range")
else:
    print("Status: Cool")

badge = "WARN" if temp > 28 else "OK"
print("Badge:", badge)`,
    notes: [
      'Do not forget the trailing colon (:) on if, elif, and else lines.',
      'Only the first matching branch executes in an if / elif / else chain.',
    ],
    seeAlso: ['syn-logic-ops', 'syn-bool-none', 'syn-while'],
  },
  {
    id: 'syn-for',
    headword: 'for ... in',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'For Loops (Iterating Sequences)',
    signature: 'for item in sequence:\n    ...',
    summary:
      'Repeats an indented block once for every number in range() or every element inside a list, tuple, or string.',
    params: [
      { name: 'item', meaning: 'Loop variable receiving the next element on each iteration.' },
      { name: 'sequence', meaning: 'range(), list, tuple, string, or dict.items().' },
    ],
    code: `pins = [2, 4, 5]
for p in pins:
    print("Configured GPIO:", p)

for step in range(1, 4):
    print("Step", step)`,
    notes: [
      'Use break to exit a loop early or continue to skip to the next item.',
      'Pair with enumerate() when you need both the index and the value.',
    ],
    seeAlso: ['syn-range', 'syn-break-continue', 'syn-enumerate-zip'],
  },
  {
    id: 'syn-while',
    headword: 'while',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'While Loops (Condition-Driven)',
    signature: 'while condition:\n    ...',
    summary:
      'Keeps repeating an indented block as long as the condition stays True. Essential on ESP32 for main sensor loops and Wi-Fi connection checks.',
    params: [
      { name: 'condition', meaning: 'Checked before every pass; stops when it becomes False or hits break.' },
    ],
    code: `attempts = 0
connected = False

while not connected and attempts < 3:
    attempts += 1
    print("Wi-Fi attempt", attempts)
    if attempts == 3:
        connected = True

print("Connected:", connected)`,
    notes: [
      'Always include a small sleep_ms() inside infinite while True: loops on ESP32 so the CPU stays responsive.',
      'Make sure the loop condition eventually changes or uses break to prevent an unintended lockup.',
    ],
    seeAlso: ['syn-break-continue', 'time-sleep', 'lib-network'],
  },
  {
    id: 'syn-break-continue',
    headword: 'break / continue / pass',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'Loop Control & Placeholder Statements',
    signature: 'break  |  continue  |  pass',
    summary:
      'Controls loop flow from inside the body: break exits the loop immediately, continue jumps to the next iteration, and pass does nothing.',
    code: `for n in range(1, 7):
    if n == 2:
        continue  # Skip 2
    if n == 5:
        break     # Stop at 5
    print("Sample:", n)

if True:
    pass  # Empty placeholder block`,
    notes: [
      'Use pass temporarily inside unfinished functions or if blocks to avoid IndentationError.',
    ],
    seeAlso: ['syn-for', 'syn-while'],
  },
  {
    id: 'syn-functions',
    headword: 'def',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'Defining Functions (def)',
    signature: 'def func_name(param1, param2=default):\n    return value',
    summary:
      'Bundles reusable code into a named command with optional input parameters and default values.',
    params: [
      { name: 'param1', meaning: 'Required input passed when calling the function.' },
      { name: 'param2=default', meaning: 'Optional parameter that uses default if omitted.' },
    ],
    returns: 'Returns whatever expression follows return, or None if no return runs.',
    code: `def adc_to_volts(raw, vref=3.3):
    return round(raw * vref / 4095, 2)

print("Midpoint:", adc_to_volts(2048), "V")
print("Custom ref:", adc_to_volts(2048, vref=3.0), "V")`,
    notes: [
      'Clamp hardware values before writing to PWM or servo pins inside helper functions.',
    ],
    seeAlso: ['syn-return', 'mod-adc'],
  },
  {
    id: 'syn-return',
    headword: 'return',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'Returning Results from Functions',
    signature: 'return expression  |  return a, b',
    summary:
      'Exits the current function immediately and hands one or multiple values back to the caller.',
    returns: 'Single value, tuple when comma-separated, or None when bare return is used.',
    code: `def min_max(values):
    if len(values) == 0:
        return 0, 0
    return min(values), max(values)

low, high = min_max([21, 27, 19, 24])
print("Range:", low, "to", high, "C")`,
    notes: [
      'Returning comma-separated values creates a tuple you can unpack with low, high = ....',
    ],
    seeAlso: ['syn-functions', 'syn-tuples'],
  },
  {
    id: 'syn-import',
    headword: 'import / from',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'Importing Modules & Aliases',
    signature: 'import mod  |  from mod import Sym as Alias',
    summary:
      'Loads built-in hardware drivers, standard modules, or your own .py project files from /flash into the current script.',
    code: `import math
from machine import Pin
from time import sleep_ms as pause

led = Pin(2, Pin.OUT)
led.on()
pause(60)
print("Pi rounded:", round(math.pi, 3), "| LED:", led.value())`,
    notes: [
      'from machine import Pin lets you write Pin(2) directly instead of machine.Pin(2).',
      'Use as to give long module names a short alias.',
    ],
    seeAlso: ['mod-pin', 'time-sleep'],
  },
  {
    id: 'syn-try-except',
    headword: 'try / except',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'Exception Handling (try / except)',
    signature: 'try:\n    ...\nexcept:\n    ...',
    summary:
      'Catches runtime errors (such as missing files, division by zero, or sensor glitches) so an embedded ESP32 loop keeps running safely.',
    pythonDiff: 'In MicroPython firmware, always prefer catching specific errors or logging fallback defaults rather than crashing.',
    code: `raw_text = "not_a_number"
value = 0

try:
    x = 10 / 0
except:
    print("Recovered from error, using fallback:", value)`,
    notes: [
      'Wrap file reads (open()) and network requests in try / except on field devices.',
    ],
    seeAlso: ['syn-open', 'lib-urequests'],
  },
  {
    id: 'syn-with',
    headword: 'with ... as',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'Context Managers (with)',
    signature: 'with open("/sd/log.csv", "a") as f:\n    f.write("...")',
    summary:
      'Automatically opens a resource (like a flash or SD card file) and guarantees .close() runs when the indented block finishes.',
    code: `with open("/flash/note.txt", "w") as f:
    f.write("Boot OK\\n")

with open("/flash/note.txt", "r") as f:
    print("File text:", f.read().strip())`,
    notes: [
      'Using with open(...) prevents corrupted files if an error occurs mid-write.',
    ],
    seeAlso: ['syn-open', 'sys-os'],
  },
  {
    id: 'syn-class',
    headword: 'class',
    partOfSpeech: 'Keyword',
    category: 'Keywords & Flow',
    title: 'Classes & Custom Objects',
    signature: 'class SensorNode:\n    def __init__(self, pin):\n        self.pin = pin',
    summary:
      'Defines a reusable object blueprint combining state attributes and methods—the pattern used by MicroPython sensor drivers.',
    runnable: false,
    pythonDiff: 'Supported on physical ESP32 MicroPython firmware; keep class hierarchies shallow to save RAM.',
    code: `class StatusLED:
    def __init__(self, gpio):
        self.pin = Pin(gpio, Pin.OUT)

    def flash(self, ms=100):
        self.pin.on()
        sleep_ms(ms)
        self.pin.off()`,
    notes: [
      'Reference pattern for ESP32 firmware projects; inside the simulator, use def helper functions.',
    ],
    seeAlso: ['syn-functions', 'syn-import'],
  },

  // =========================================================================
  // DATA TYPES & OPERATORS
  // =========================================================================
  {
    id: 'syn-numbers',
    headword: 'int / float',
    partOfSpeech: 'Data Type',
    category: 'Data Types & Operators',
    title: 'Integers & Floating-Point Numbers',
    signature: '42  |  0x3C  |  0b1010  |  3.14',
    summary:
      'Represents whole integers (including hex 0x3C and binary 0b1010 literals) and decimal floating-point measurements.',
    pythonDiff: 'MicroPython uses 30-bit small ints with zero heap allocation; big ints and floats allocate on the heap.',
    code: `i2c_addr = 0x3C
mask = 0b1010_0101
voltage = 3.285

print("Hex:", i2c_addr, "Bin:", mask, "Volts:", round(voltage, 2))`,
    notes: [
      'Underscores inside numeric literals (like 10_000_000) improve readability for SPI baudrates.',
    ],
    seeAlso: ['syn-math-ops', 'syn-hex-bin', 'syn-casting'],
  },
  {
    id: 'syn-bool-none',
    headword: 'bool / None',
    partOfSpeech: 'Data Type',
    category: 'Data Types & Operators',
    title: 'Booleans (True / False) & None',
    signature: 'True  |  False  |  None',
    summary:
      'True and False represent binary logic states; None represents the absence of a value (empty or uninitialized).',
    code: `wifi_ready = False
last_reading = None

print("Is None:", last_reading is None)
wifi_ready = bool(1)
print("Ready:", wifi_ready)`,
    notes: [
      '0, "", [], (), {}, False, and None are considered falsy in if statements.',
      'Check for None using is None or is not None.',
    ],
    seeAlso: ['syn-if-else', 'syn-logic-ops'],
  },
  {
    id: 'syn-strings',
    headword: 'str (Strings)',
    partOfSpeech: 'Data Type',
    category: 'Data Types & Operators',
    title: 'Strings, Slicing & Text Methods',
    signature: 's[start:stop]  |  s.strip()  |  s.split(",")',
    summary:
      'Stores Unicode text inside single or double quotes, with slicing and helpful cleanup methods for parsing serial or CSV data.',
    code: `line = "  24.5,52,OK  "
clean = line.strip()
parts = clean.split(",")
print("Parts:", parts)
print("Slice [0:4]:", clean[0:4], "| Upper:", clean.upper())`,
    notes: [
      'Common supported methods: .upper(), .lower(), .strip(), .split(), .join(), .replace(), .startswith(), .endswith().',
    ],
    seeAlso: ['syn-fstrings', 'syn-lists'],
  },
  {
    id: 'syn-fstrings',
    headword: 'f"..." (f-Strings)',
    partOfSpeech: 'Data Type',
    category: 'Data Types & Operators',
    title: 'f-Strings & Numeric Formatting',
    signature: 'f"{value:.2f}"  |  f"{index:02d}"',
    summary:
      'Embeds variables and formatted numbers directly inside text strings—ideal for compact serial logs and OLED/LCD labels.',
    pythonDiff: 'Supported cleanly in modern MicroPython; avoid heavy regex to save SRAM.',
    code: `temp = 24.678
adc = 1842
pin = 2
print(f"GPIO {pin:02d} | Temp: {temp:.1f} C | ADC: {adc}")`,
    notes: [
      'Use :.2f to round sensor floats to 2 decimals.',
      'Use :02d to zero-pad single-digit numbers.',
    ],
    seeAlso: ['syn-strings', 'syn-print'],
  },
  {
    id: 'syn-lists',
    headword: 'list []',
    partOfSpeech: 'Data Type',
    category: 'Data Types & Operators',
    title: 'Lists, Indexing & Comprehensions',
    signature: 'items = [a, b, c]  |  [expr for x in seq if cond]',
    summary:
      'Ordered, changeable sequences enclosed in square brackets. Supports indexing, slicing, .append(), .pop(), and list comprehensions.',
    code: `samples = [1980, 2048, 2110]
samples.append(2200)
volts = [round(r * 3.3 / 4095, 2) for r in samples]

print("Last raw:", samples[-1])
print("Volts:", volts)`,
    notes: [
      'Negative index [-1] grabs the last element cleanly.',
      'Methods available: .append(), .pop(), .insert(), .extend(), .clear().',
    ],
    seeAlso: ['syn-tuples', 'syn-len', 'syn-for'],
  },
  {
    id: 'syn-tuples',
    headword: 'tuple ()',
    partOfSpeech: 'Data Type',
    category: 'Data Types & Operators',
    title: 'Tuples (Immutable Sequences)',
    signature: 'rgb = (255, 120, 0)  |  pins = (2, 4, 5)',
    summary:
      'Fixed, unchangeable sequences written with parentheses. Ideal for RGB color tuples and constant pin tables because they use less RAM than lists.',
    pythonDiff: 'MicroPython recommends tuples for lookup tables on RAM-constrained microcontrollers.',
    code: `cyan = (6, 182, 212)
r, g, b = cyan
print("R:", r, "G:", g, "B:", b)
print("Count:", len(cyan))`,
    notes: [
      'A single-item tuple needs a trailing comma: single = (42,).',
    ],
    seeAlso: ['syn-lists', 'lib-neopixel'],
  },
  {
    id: 'syn-dicts',
    headword: 'dict {}',
    partOfSpeech: 'Data Type',
    category: 'Data Types & Operators',
    title: 'Dictionaries (Key-Value Maps)',
    signature: 'd = {"key": val}  |  d.get("key", default)',
    summary:
      'Stores labeled pairs of keys and values inside curly braces. Perfect for telemetry payloads, configuration objects, and JSON messages.',
    code: `reading = {"temp": 24.5, "hum": 52, "unit": "C"}
reading["ok"] = True

print("Temp:", reading.get("temp"), reading["unit"])
for k, v in reading.items():
    print(k, "->", v)`,
    notes: [
      'Use .get(key, fallback) instead of d[key] if a key might be missing to prevent KeyError.',
    ],
    seeAlso: ['sys-json', 'syn-for'],
  },
  {
    id: 'syn-math-ops',
    headword: '+ - * / // % **',
    partOfSpeech: 'Operator',
    category: 'Data Types & Operators',
    title: 'Arithmetic & Compound Operators',
    signature: '+  -  *  /  //  %  **  +=  -=',
    summary:
      'Performs addition, subtraction, multiplication, float division (/), whole-number floor division (//), remainder (%), and exponents (**).',
    code: `a, b = 17, 5
print("Float div /:", a / b)
print("Floor div //:", a // b)
print("Remainder %:", a % b)
print("Power **:", 2 ** 8)`,
    notes: [
      '/ always produces a decimal float; // rounds down to an integer (handy for milliseconds or pixel coordinates).',
    ],
    seeAlso: ['syn-numbers', 'syn-bitwise-ops'],
  },
  {
    id: 'syn-logic-ops',
    headword: '== != < > and or not',
    partOfSpeech: 'Operator',
    category: 'Data Types & Operators',
    title: 'Comparison & Logical Operators',
    signature: '==  !=  <  <=  >  >=  and  or  not  in',
    summary:
      'Compares values and combines multiple true/false checks inside if statements and while loops.',
    code: `temp = 26
door_open = False

print("In range:", temp >= 20 and temp <= 28)
print("Alert:", temp > 30 or door_open)
print("PIN in list:", 4 in [2, 4, 5])`,
    notes: [
      'Use == to check equality and = to assign a variable—never mix the two inside an if test.',
    ],
    seeAlso: ['syn-if-else', 'syn-bool-none'],
  },
  {
    id: 'syn-bitwise-ops',
    headword: '& | ^ ~ << >>',
    partOfSpeech: 'Operator',
    category: 'Data Types & Operators',
    title: 'Bitwise Operators (Registers & RGB565)',
    signature: '& (AND)  | (OR)  ^ (XOR)  ~ (NOT)  <<  >>',
    summary:
      'Manipulates individual binary bits—essential when packing 16-bit RGB565 colors, reading I2C sensor flags, or shifting SPI bytes.',
    code: `flags = 0b0000_0101
bit_1 = 1 << 1
combined = flags | bit_1

print("Flags:", bin(flags), "Combined:", bin(combined))
print("Bit 2 set?:", bool(combined & (1 << 2)))`,
    notes: [
      '1 << n creates a bitmask with only bit n set to 1.',
    ],
    seeAlso: ['syn-hex-bin', 'mod-i2c'],
  },

  // =========================================================================
  // BUILT-IN FUNCTIONS
  // =========================================================================
  {
    id: 'syn-print',
    headword: 'print()',
    partOfSpeech: 'Built-in Function',
    category: 'Built-in Functions',
    title: 'Printing to Serial Console (print)',
    signature: 'print(*values, sep=" ")',
    summary:
      'Sends one or more text strings, numbers, lists, or sensor values over USB Serial to the Serial Monitor.',
    params: [
      { name: '*values', meaning: 'Any number of comma-separated values to display.' },
      { name: 'sep', meaning: 'Optional separator placed between items (default is a single space).' },
    ],
    code: `temp = 24.5
print("ESP32", "Sensor", "OK")
print("2026", "12", "02", sep="-")
print("Temp:", temp, "C")`,
    notes: [
      'Avoid printing inside ultra-fast loops without a sleep_ms(), or serial output can slow down execution.',
    ],
    seeAlso: ['syn-fstrings', 'syn-comments'],
  },
  {
    id: 'syn-range',
    headword: 'range()',
    partOfSpeech: 'Built-in Function',
    category: 'Built-in Functions',
    title: 'Generating Number Sequences (range)',
    signature: 'range(stop)  |  range(start, stop, step=1)',
    summary:
      'Produces a sequence of integers for counting loops—for example blinking an LED 5 times or ramping PWM duty from 0 to 1023.',
    params: [
      { name: 'start', meaning: 'First number in the sequence (defaults to 0).' },
      { name: 'stop', meaning: 'Stops BEFORE reaching this number.' },
      { name: 'step', meaning: 'Increment (or negative decrement) between numbers.' },
    ],
    code: `print("0..3:", list(range(4)))
print("1..4:", list(range(1, 5)))
print("PWM steps:", list(range(0, 1024, 256)))`,
    notes: [
      'range(1, 5) produces 1, 2, 3, 4—it always stops one step before stop.',
    ],
    seeAlso: ['syn-for', 'mod-pwm'],
  },
  {
    id: 'syn-len',
    headword: 'len()',
    partOfSpeech: 'Built-in Function',
    category: 'Built-in Functions',
    title: 'Counting Length (len)',
    signature: 'len(collection)',
    summary:
      'Returns the number of items in a list, tuple, dictionary, or the number of characters in a string.',
    returns: 'Integer count >= 0.',
    code: `word = "MicroPython"
pins = [2, 4, 5, 13]
print("Letters:", len(word))
print("Pins:", len(pins))`,
    notes: [
      'Useful before indexing list[0] or looping dynamically over i2c.scan() results.',
    ],
    seeAlso: ['syn-lists', 'syn-strings'],
  },
  {
    id: 'syn-enumerate-zip',
    headword: 'enumerate() / zip()',
    partOfSpeech: 'Built-in Function',
    category: 'Built-in Functions',
    title: 'Paired Iteration (enumerate & zip)',
    signature: 'enumerate(seq, start=0)  |  zip(seq1, seq2)',
    summary:
      'enumerate() yields (index, value) pairs while looping; zip() walks through two lists side-by-side.',
    code: `names = ["LED", "Button", "Pot"]
gpios = [2, 14, 34]

for idx, name in enumerate(names, 1):
    print(idx, name)

for name, pin in zip(names, gpios):
    print(name, "-> GPIO", pin)`,
    notes: [
      'zip() stops automatically when the shortest list finishes.',
    ],
    seeAlso: ['syn-for', 'syn-tuples'],
  },
  {
    id: 'syn-casting',
    headword: 'type() / int() / str()',
    partOfSpeech: 'Built-in Function',
    category: 'Built-in Functions',
    title: 'Inspecting & Converting Types',
    signature: 'type(x)  |  int(x)  |  float(x)  |  str(x)  |  bool(x)',
    summary:
      'Checks what type a value currently has or converts text, floats, and integers between types safely.',
    code: `raw_str = "42"
num = int(raw_str)
dec = float("3.3")
msg = "Pin " + str(num)

print(type(num), "|", num + 8)
print(dec, "|", msg)`,
    notes: [
      'Use str(number) before joining a number to text with +.',
    ],
    seeAlso: ['syn-numbers', 'syn-strings'],
  },
  {
    id: 'syn-math-builtins',
    headword: 'min() / max() / round()',
    partOfSpeech: 'Built-in Function',
    category: 'Built-in Functions',
    title: 'Numeric Helpers (abs, round, min, max, sum)',
    signature: 'abs(x)  |  round(x, n)  |  min(...)  |  max(...)  |  sum(seq)',
    summary:
      'Built-in math functions for smoothing noisy ADC averages, clamping PWM bounds, and rounding display values.',
    code: `readings = [21.4, 22.1, 21.8, 22.7]
avg = sum(readings) / len(readings)
clamped = max(0, min(1023, 1450))

print("Avg:", round(avg, 2), "Min:", min(readings))
print("Clamped PWM:", clamped, "Abs(-9):", abs(-9))`,
    notes: [
      'max(low, min(high, value)) is the cleanest one-line way to clamp sensor or servo ranges.',
    ],
    seeAlso: ['syn-functions', 'sys-math-random'],
  },
  {
    id: 'syn-hex-bin',
    headword: 'hex() / bin() / ord()',
    partOfSpeech: 'Built-in Function',
    category: 'Built-in Functions',
    title: 'Base & Character Helpers (hex, bin, ord, chr)',
    signature: 'hex(n)  |  bin(n)  |  ord(ch)  |  chr(code)',
    summary:
      'Formats integers into hexadecimal (for I2C addresses like 0x3c) or binary strings, and converts ASCII characters to/from numbers.',
    code: `addr = 60
print("OLED I2C addr:", hex(addr))
print("Binary 13:", bin(13))
print("ord('A'):", ord("A"), "| chr(66):", chr(66))`,
    notes: [
      'Pair [hex(d) for d in i2c.scan()] to display readable bus addresses.',
    ],
    seeAlso: ['mod-i2c', 'syn-bitwise-ops'],
  },
  {
    id: 'syn-open',
    headword: 'open()',
    partOfSpeech: 'Built-in Function',
    category: 'Built-in Functions',
    title: 'Reading & Writing Flash / SD Files',
    signature: 'open(path, mode="r")',
    summary:
      'Opens a file on internal ESP32 /flash or mounted /sd storage for reading ("r"), overwriting ("w"), or appending ("a") CSV logs.',
    params: [
      { name: 'path', meaning: 'e.g. "/flash/config.json" or "/sd/telemetry.csv".' },
      { name: 'mode', meaning: '"r" read, "w" write/overwrite, "a" append to end.' },
    ],
    code: `with open("/sd/demo.csv", "w") as f:
    f.write("ms,temp\\n")
    f.write("1000,24.5\\n")

with open("/sd/demo.csv", "r") as f:
    print(f.read())`,
    notes: [
      'Always wrap open() inside a with block so the file flushes and closes automatically.',
    ],
    seeAlso: ['syn-with', 'sys-os', 'sys-json'],
  },

  // =========================================================================
  // MACHINE MODULE
  // =========================================================================
  {
    id: 'mod-pin',
    headword: 'machine.Pin',
    partOfSpeech: 'Class / Driver',
    category: 'machine Module',
    title: 'Digital GPIO Input & Output (Pin)',
    signature: 'Pin(id, mode=Pin.OUT|Pin.IN, pull=Pin.PULL_UP|Pin.PULL_DOWN)',
    summary:
      'Controls digital 3.3V GPIO direction, internal pull-up/down resistors, and HIGH (1) / LOW (0) pin voltage levels.',
    pythonDiff: 'ESP32 GPIOs 34–39 are input-only and have no internal pull-up or pull-down resistors.',
    params: [
      { name: 'id', meaning: 'GPIO number on the ESP32 board (e.g. 2 for onboard LED, 14 for button).' },
      { name: 'mode', meaning: 'Pin.OUT for LEDs/relays, Pin.IN for switches/sensors.' },
      { name: 'pull', meaning: 'Optional Pin.PULL_UP or Pin.PULL_DOWN.' },
    ],
    code: `from machine import Pin
from time import sleep_ms

led = Pin(2, Pin.OUT)
btn = Pin(14, Pin.IN, Pin.PULL_UP)

for _ in range(4):
    led.toggle()
    print("LED:", led.value(), "| Button:", btn.value())
    sleep_ms(120)`,
    notes: [
      'led.on() and led.value(1) both set the pin HIGH (3.3V).',
      'With Pin.PULL_UP, an unpressed button reads 1 and a pressed button wired to GND reads 0.',
    ],
    seeAlso: ['mod-pwm', 'mod-adc', 'syn-import'],
  },
  {
    id: 'mod-pwm',
    headword: 'machine.PWM',
    partOfSpeech: 'Class / Driver',
    category: 'machine Module',
    title: 'Pulse Width Modulation (PWM)',
    signature: 'PWM(Pin(id), freq=5000, duty=512)',
    summary:
      'Generates rapid square-wave pulses for dimming LEDs, driving piezo buzzer tones, controlling motor speed, and positioning 50 Hz servos.',
    pythonDiff: 'ESP32 supports 10-bit duty(0..1023) alongside cross-port duty_u16(0..65535).',
    params: [
      { name: 'freq', meaning: 'Carrier frequency in Hz (5000 for LEDs, 50 for servos, 200–2000 for tones).' },
      { name: 'duty', meaning: '10-bit pulse width from 0 (0%) to 1023 (100%).' },
    ],
    code: `from machine import Pin, PWM
from time import sleep_ms

led_pwm = PWM(Pin(5), freq=5000)
for d in (128, 384, 768, 1023):
    led_pwm.duty(d)
    print(f"PWM 5kHz duty={d} (u16={led_pwm.duty_u16()})")
    sleep_ms(120)`,
    notes: [
      'Call pwm.deinit() when finished to release the hardware PWM channel.',
    ],
    seeAlso: ['mod-pin', 'lib-sensors-waveshare'],
  },
  {
    id: 'mod-adc',
    headword: 'machine.ADC',
    partOfSpeech: 'Class / Driver',
    category: 'machine Module',
    title: 'Analog-to-Digital Converter (ADC)',
    signature: 'adc = ADC(Pin(34)); adc.atten(ADC.ATTN_11DB); adc.read()',
    summary:
      'Measures continuous analog voltage (0–3.3V) on ADC1 pins such as GPIO 34 and converts it into a 12-bit integer (0–4095).',
    pythonDiff: 'Default attenuation reads only up to ~1.1V; always call adc.atten(ADC.ATTN_11DB) for full 0–3.3V range.',
    returns: '.read() returns 0–4095; .read_uv() returns microvolts.',
    code: `from machine import Pin, ADC

pot = ADC(Pin(34))
pot.atten(ADC.ATTN_11DB)
raw = pot.read()
mv = pot.read_uv() // 1000
print(f"12-bit: {raw} | Voltage: {mv} mV")`,
    notes: [
      'Prefer ADC1 pins (GPIO 32–39) whenever Wi-Fi is active, because ADC2 shares hardware with the Wi-Fi radio.',
    ],
    seeAlso: ['mod-pin', 'syn-functions'],
  },
  {
    id: 'mod-i2c',
    headword: 'machine.I2C',
    partOfSpeech: 'Class / Driver',
    category: 'machine Module',
    title: 'Two-Wire I2C Bus (I2C)',
    signature: 'I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)',
    summary:
      'Shares two wires (Clock SCL and Data SDA) to talk with OLED screens (0x3C), BME280 sensors (0x76), touch controllers (0x5D), and IMUs (0x68).',
    code: `from machine import Pin, I2C

i2c = I2C(0, scl=Pin(22), sda=Pin(21))
found = i2c.scan()
print("Found I2C addresses:", [hex(addr) for addr in found])`,
    notes: [
      'Always run i2c.scan() when testing new wiring to confirm the module address appears.',
    ],
    seeAlso: ['lib-ssd1306', 'syn-hex-bin'],
  },
  {
    id: 'mod-spi',
    headword: 'machine.SPI',
    partOfSpeech: 'Class / Driver',
    category: 'machine Module',
    title: 'High-Speed Serial Bus (SPI)',
    signature: 'SPI(1, baudrate=10000000, sck=Pin(18), mosi=Pin(23))',
    summary:
      'Full-duplex high-speed bus used by color LCDs, e-Paper modules, and microSD card readers.',
    pythonDiff: 'Avoid GPIO 6–11 on classic ESP32 because those pins connect to the internal flash chip.',
    code: `from machine import Pin, SPI

spi = SPI(1, baudrate=10_000_000, sck=Pin(18), mosi=Pin(23))
cs = Pin(15, Pin.OUT, value=1)

cs.value(0)
rx = spi.read(4)
cs.value(1)
print("SPI RX bytes:", rx)`,
    notes: [
      'Pull Chip Select (CS) LOW (0) before transferring bytes and HIGH (1) right after.',
    ],
    seeAlso: ['lib-waveshare-lcd', 'lib-waveshare-epd'],
  },
  {
    id: 'mod-uart',
    headword: 'machine.UART',
    partOfSpeech: 'Class / Driver',
    category: 'machine Module',
    title: 'Hardware Serial Ports (UART)',
    signature: 'UART(2, baudrate=115200, tx=Pin(17), rx=Pin(16))',
    summary:
      'Asynchronous TX/RX serial interface for GPS receivers, RS-485 industrial buses, Bluetooth bridges, and AT modems.',
    runnable: false,
    pythonDiff: 'UART(0) is reserved for the USB REPL; use UART(1) or UART(2) for external modules.',
    code: `from machine import Pin, UART

uart = UART(2, baudrate=115200, tx=Pin(17), rx=Pin(16))
uart.write("AT+GMR\\r\\n")
if uart.any():
    print("UART data:", uart.read())`,
    notes: [
      'Hardware-only reference pattern: flash to a physical ESP32 with UART peripherals wired.',
    ],
    seeAlso: ['mod-pin', 'mod-spi'],
  },
  {
    id: 'mod-timer-irq',
    headword: 'machine.Timer / irq',
    partOfSpeech: 'Class / Driver',
    category: 'machine Module',
    title: 'Hardware Timers & GPIO Interrupts',
    signature: 'Timer(0).init(period=500, mode=Timer.PERIODIC, callback=fn)',
    summary:
      'Runs background callbacks at fixed intervals or on GPIO rising/falling voltage edges without blocking your main loop.',
    runnable: false,
    pythonDiff: 'Keep interrupt callbacks fast and tiny; call tim.deinit() when finished.',
    code: `from machine import Pin, Timer

led = Pin(2, Pin.OUT)
tim = Timer(0)

def heartbeat(t):
    led.toggle()

tim.init(period=500, mode=Timer.PERIODIC, callback=heartbeat)`,
    notes: [
      'Hardware-only reference pattern for physical ESP32 boards; ESP32 provides 4 hardware timers (0..3).',
    ],
    seeAlso: ['time-utime', 'mod-pin'],
  },

  // =========================================================================
  // TIMING & SYSTEM
  // =========================================================================
  {
    id: 'time-sleep',
    headword: 'time.sleep() / sleep_ms()',
    partOfSpeech: 'Module',
    category: 'Timing & System',
    title: 'Pausing Execution (sleep, sleep_ms, sleep_us)',
    signature: 'time.sleep(sec)  |  time.sleep_ms(ms)',
    summary:
      'Pauses the script for seconds, milliseconds (1/1000s), or microseconds (1/1,000,000s) between blinks or sensor reads.',
    code: `from time import sleep, sleep_ms

print("Waiting 150 ms...")
sleep_ms(150)
print("Waiting 0.2 s...")
sleep(0.2)
print("Timing complete!")`,
    notes: [
      'Prefer sleep_ms(100) over sleep(0.1) in MicroPython to avoid floating-point allocation.',
    ],
    seeAlso: ['time-utime', 'syn-for'],
  },
  {
    id: 'time-utime',
    headword: 'utime.ticks_ms()',
    partOfSpeech: 'Module',
    category: 'Timing & System',
    title: 'Non-Blocking Timers (ticks_ms & ticks_diff)',
    signature: 't0 = utime.ticks_ms(); dt = utime.ticks_diff(utime.ticks_ms(), t0)',
    summary:
      'Measures elapsed milliseconds accurately without wrapping bugs, allowing your ESP32 to read buttons and update displays simultaneously.',
    pythonDiff: 'Desktop Python uses time.monotonic(); MicroPython uses integer ticks_ms() + ticks_diff() with zero heap allocation.',
    code: `import utime

t0 = utime.ticks_ms()
utime.sleep_ms(150)
dt = utime.ticks_diff(utime.ticks_ms(), t0)
print(f"Elapsed: {dt} ms")`,
    notes: [
      'Always subtract timestamps using utime.ticks_diff(now, start), never now - start.',
    ],
    seeAlso: ['time-sleep', 'syn-while'],
  },
  {
    id: 'sys-gc',
    headword: 'gc / sys / esp32',
    partOfSpeech: 'Module',
    category: 'Timing & System',
    title: 'Memory, Platform & Chip Diagnostics',
    signature: 'gc.mem_free()  |  gc.collect()  |  esp32.hall_sensor()',
    summary:
      'Checks available ESP32 SRAM, runs garbage collection to reclaim unused objects, and reads internal chip diagnostics.',
    pythonDiff: 'gc.mem_free() and esp32.hall_sensor() are MicroPython/ESP32-specific extensions.',
    code: `import gc, sys, esp32

print("Platform:", sys.platform)
print("Free heap:", gc.mem_free(), "bytes")
gc.collect()
print("Hall sensor:", esp32.hall_sensor())`,
    notes: [
      'Call gc.collect() periodically in long-running Wi-Fi or MQTT loops.',
    ],
    seeAlso: ['syn-tuples', 'lib-umqtt'],
  },
  {
    id: 'sys-os',
    headword: 'os / uos',
    partOfSpeech: 'Module',
    category: 'Timing & System',
    title: 'Filesystem Inspection (os.listdir, stat, remove)',
    signature: 'os.listdir("/flash")  |  os.stat(path)  |  os.remove(path)',
    summary:
      'Lists stored scripts and CSV files on internal flash or SD storage, inspects byte sizes, and deletes old files.',
    code: `import os

print("Flash files:", os.listdir("/flash"))
print("SD files:", os.listdir("/sd"))`,
    notes: [
      'On ESP32, boot.py runs first at power-on followed automatically by main.py.',
    ],
    seeAlso: ['syn-open', 'syn-with'],
  },
  {
    id: 'sys-json',
    headword: 'json / ujson',
    partOfSpeech: 'Module',
    category: 'Timing & System',
    title: 'JSON Serialization (dumps & loads)',
    signature: 'json.dumps(dict)  |  json.loads(text)',
    summary:
      'Converts Python dictionaries to JSON text for MQTT/HTTP APIs and parses incoming JSON responses back into dictionaries.',
    code: `import json

payload = {"device": "esp32", "temp": 24.5, "ok": True}
encoded = json.dumps(payload)
print("JSON:", encoded)

decoded = json.loads(encoded)
print("Parsed temp:", decoded["temp"])`,
    notes: [
      'json and ujson refer to the same compact MicroPython JSON module.',
    ],
    seeAlso: ['syn-dicts', 'lib-urequests', 'lib-umqtt'],
  },
  {
    id: 'sys-math-random',
    headword: 'math & random',
    partOfSpeech: 'Module',
    category: 'Timing & System',
    title: 'Trigonometry & Random Numbers',
    signature: 'math.sin(x)  |  math.sqrt(x)  |  random.randint(a, b)',
    summary:
      'Provides mathematical constants/functions (pi, sin, cos, sqrt) and pseudo-random numbers for LED effects or test signals.',
    code: `import math, random

angle = math.pi / 4
print("sin(45 deg):", round(math.sin(angle), 3))
print("Random LED slot:", random.randint(0, 7))
print("Random color:", random.choice(["red", "cyan", "emerald"]))`,
    notes: [
      'random.randint(a, b) includes BOTH endpoints a and b (unlike range()).',
    ],
    seeAlso: ['syn-math-builtins', 'syn-range'],
  },

  // =========================================================================
  // SENSORS & DISPLAYS
  // =========================================================================
  {
    id: 'lib-dht',
    headword: 'dht.DHT22',
    partOfSpeech: 'Class / Driver',
    category: 'Sensors & Displays',
    title: 'DHT11 / DHT22 Temperature & Humidity',
    signature: 'd = dht.DHT22(Pin(4)); d.measure(); d.temperature()',
    summary:
      'Reads ambient Celsius temperature and relative humidity percentage from a single-wire digital DHT sensor.',
    code: `import dht
from machine import Pin

sensor = dht.DHT22(Pin(4))
sensor.measure()
print(f"Temp: {sensor.temperature():.1f} C")
print(f"Humidity: {sensor.humidity():.1f} %")`,
    notes: [
      'Always call sensor.measure() first before calling temperature() or humidity().',
      'On physical DHT22 chips, wait ~2 seconds between reads.',
    ],
    seeAlso: ['mod-pin', 'syn-fstrings'],
  },
  {
    id: 'lib-neopixel',
    headword: 'neopixel.NeoPixel',
    partOfSpeech: 'Class / Driver',
    category: 'Sensors & Displays',
    title: 'WS2812 Addressable RGB LEDs',
    signature: 'np = NeoPixel(Pin(13), 8); np[i] = (r, g, b); np.write()',
    summary:
      'Controls individual RGB LEDs on a single data wire using (Red, Green, Blue) tuples from 0 to 255.',
    code: `import neopixel
from machine import Pin

np = neopixel.NeoPixel(Pin(13), 8)
colors = [(220, 38, 38), (217, 119, 6), (5, 150, 105), (2, 132, 199)]
for i in range(8):
    np[i] = colors[i % len(colors)]
np.write()
print("Updated 8 NeoPixels on GPIO 13")`,
    notes: [
      'Changes stay buffered in memory until np.write() transmits them to the LEDs.',
    ],
    seeAlso: ['syn-tuples', 'mod-pin'],
  },
  {
    id: 'lib-ssd1306',
    headword: 'ssd1306.SSD1306_I2C',
    partOfSpeech: 'Class / Driver',
    category: 'Sensors & Displays',
    title: '128×64 Monochrome I2C OLED',
    signature: 'oled = SSD1306_I2C(128, 64, i2c); oled.text(s, x, y); oled.show()',
    summary:
      'Draws crisp text, pixels, lines, and rectangles onto a 0.96" I2C OLED framebuffer.',
    code: `from machine import Pin, I2C
import ssd1306

i2c = I2C(0, scl=Pin(22), sda=Pin(21))
oled = ssd1306.SSD1306_I2C(128, 64, i2c)
oled.fill(0)
oled.rect(0, 0, 128, 64, 1)
oled.text("MicroPython", 18, 18)
oled.text("ESP32 OLED", 22, 36)
oled.show()
print("OLED frame flushed!")`,
    notes: [
      'Nothing appears on screen until oled.show() pushes the framebuffer over I2C.',
    ],
    seeAlso: ['mod-i2c', 'lib-waveshare-lcd'],
  },
  {
    id: 'lib-waveshare-lcd',
    headword: 'waveshare_lcd',
    partOfSpeech: 'Module',
    category: 'Sensors & Displays',
    title: 'Waveshare RLCD, SPI, QSPI, RGB & MIPI LCDs',
    signature: 'waveshare_lcd.RLCD() | SPI_LCD() | QSPI_LCD() | RGB_LCD() | MIPI_LCD()',
    summary:
      'Unified graphics and touch API for Waveshare 4.2" RLCD and IPS LCD panels across SPI, QSPI, RGB, and MIPI-DSI buses.',
    code: `import waveshare_lcd

lcd = waveshare_lcd.QSPI_LCD()
lcd.init()
lcd.fill(0x090D16)
lcd.fill_rect(12, 16, 136, 36, 0x0B4EA2)
lcd.text("WAVESHARE", 34, 30, 0xFFFFFF)
pressed, x, y = lcd.touch()
lcd.show()
print("Rendered QSPI UI | Touch:", pressed, x, y)`,
    notes: [
      'Use rlcd.frontlight(True) on reflective RLCD panels and lcd.show() to flush any drawing.',
    ],
    seeAlso: ['lib-waveshare-epd', 'lib-ssd1306'],
  },
  {
    id: 'lib-waveshare-epd',
    headword: 'waveshare_epd',
    partOfSpeech: 'Module',
    category: 'Sensors & Displays',
    title: 'Waveshare 1.54" Tri-Color e-Paper Display',
    signature: 'epd = waveshare_epd.EPD(); epd.init(); epd.text(...); epd.display()',
    summary:
      'Drives ultra-low-power black/red/white e-Ink panels that retain their image even when power is removed.',
    code: `import waveshare_epd

epd = waveshare_epd.EPD()
epd.init()
epd.clear(0)
epd.fill_rect(0, 0, 200, 28, 2)  # Red header
epd.text("E-PAPER", 12, 10, 0)
epd.text("Low Power", 12, 50, 1)
epd.display()
print("e-Paper refreshed!")`,
    notes: [
      'Colors: 0 = Paper White, 1 = Ink Black, 2 = Accent Red.',
    ],
    seeAlso: ['lib-waveshare-lcd', 'mod-spi'],
  },
  {
    id: 'lib-sensors-waveshare',
    headword: 'mpu6050 / hcsr04 / Buzzer',
    partOfSpeech: 'Module',
    category: 'Sensors & Displays',
    title: 'IMU Tilt, Ultrasonic Range & Piezo Buzzer',
    signature: 'MPU6050().pitch_roll() | HCSR04().distance_cm() | Buzzer(Pin(18)).tone(hz, ms)',
    summary:
      'Reads 6-axis motion tilt, ultrasonic/laser distance in centimeters, rotary encoders, 4x4 keypads, and plays PWM audio tones.',
    code: `import mpu6050, hcsr04, waveshare
from machine import Pin

imu = mpu6050.MPU6050()
sonar = hcsr04.HCSR04()
bz = waveshare.Buzzer(Pin(18))

pitch, roll = imu.pitch_roll()
dist = sonar.distance_cm()
bz.tone(660, 80)
print(f"Pitch: {pitch} deg | Range: {dist} cm")`,
    notes: [
      'Also includes vl53l0x.VL53L0X, rotary.RotaryIRQ, and keypad.Keypad4x4.',
    ],
    seeAlso: ['mod-pwm', 'mod-i2c'],
  },

  // =========================================================================
  // NETWORKING
  // =========================================================================
  {
    id: 'lib-network',
    headword: 'network.WLAN',
    partOfSpeech: 'Class / Driver',
    category: 'Networking',
    title: 'Wi-Fi Station & Access Point (WLAN)',
    signature: 'sta = network.WLAN(network.STA_IF); sta.active(True); sta.connect(ssid, pw)',
    summary:
      'Activates the ESP32 Wi-Fi radio, scans nearby access points, connects to a router, and reports the assigned IP address.',
    pythonDiff: 'Classic ESP32 supports 2.4 GHz 802.11 b/g/n; ESP32-C5 adds dual-band 5 GHz.',
    code: `import network

sta = network.WLAN(network.STA_IF)
sta.active(True)
for net in sta.scan():
    print(f"SSID: {net[0]} | RSSI: {net[3]} dBm")`,
    notes: [
      'Wait for sta.isconnected() before calling urequests or MQTTClient.',
    ],
    seeAlso: ['lib-urequests', 'lib-umqtt'],
  },
  {
    id: 'lib-urequests',
    headword: 'urequests',
    partOfSpeech: 'Module',
    category: 'Networking',
    title: 'HTTP Client (GET & POST)',
    signature: 'res = urequests.get(url); res.json(); res.close()',
    summary:
      'Fetches weather/API JSON feeds or sends POST telemetry payloads to cloud webhooks over HTTP.',
    pythonDiff: 'Always call res.close() after reading res.text or res.json() on ESP32 so sockets do not leak RAM.',
    code: `import urequests

res = urequests.get("https://api.micropylab.local/weather")
data = res.json()
res.close()
print("HTTP status:", res.status_code, "| Data:", data)`,
    notes: [
      'urequests and requests both work in the Lab simulator.',
    ],
    seeAlso: ['sys-json', 'lib-network'],
  },
  {
    id: 'lib-umqtt',
    headword: 'umqtt.simple',
    partOfSpeech: 'Module',
    category: 'Networking',
    title: 'MQTT Publish & Subscribe (MQTTClient)',
    signature: 'c = MQTTClient(id, broker); c.connect(); c.publish(topic, msg)',
    summary:
      'Lightweight IoT pub/sub messaging client for streaming sensor data and receiving remote control commands.',
    code: `from umqtt.simple import MQTTClient

client = MQTTClient("esp32-node", "broker.emqx.io")
client.connect()
client.publish("esp32/status", "online")
print("Published MQTT message to esp32/status")`,
    notes: [
      'Use client.set_callback(fn) and client.subscribe("topic") to react to incoming packets.',
    ],
    seeAlso: ['lib-network', 'sys-json', 'sys-gc'],
  },
];
