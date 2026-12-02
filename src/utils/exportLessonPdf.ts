import { jsPDF } from 'jspdf';
import type { Esp32BoardSpec, Esp32State, Lesson } from '../types/micropython';

interface ExportLessonPdfOptions {
  lesson: Lesson;
  currentCode: string;
  boardSpec: Esp32BoardSpec;
  espState?: Esp32State;
}

interface DiagramConnection {
  boardPin: string;
  componentPin: string;
  wireLabel: string;
  color: [number, number, number];
}

function getLessonDiagramSpec(
  lesson: Lesson,
  board: Esp32BoardSpec
): {
  title: string;
  componentName: string;
  connections: DiagramConnection[];
  note: string;
} {
  switch (lesson.id) {
    case 'lesson-00-hello':
    case 'lesson-00-variables':
    case 'lesson-00-decisions':
    case 'lesson-00-loops':
    case 'lesson-00-functions-lists':
    case 'lesson-01-syntax':
      return {
        title: `USB Serial Console Setup (${board.name})`,
        componentName: 'Host Serial Terminal (115200 baud)',
        connections: [
          { boardPin: board.usb.split(' ')[0], componentPin: 'USB-CDC / UART TX', wireLabel: 'Serial stdout', color: [16, 185, 129] },
          { boardPin: '3.3V / 5V', componentPin: 'USB Bus Power', wireLabel: 'VBUS Supply', color: [239, 68, 68] },
          { boardPin: 'GND', componentPin: 'Host Ground', wireLabel: 'Common GND', color: [100, 116, 139] },
        ],
        note: 'No extra wiring needed: connect via USB to stream print() output directly to the Serial Monitor.',
      };
    case 'lesson-02-blink':
      return {
        title: `Digital Output LED Circuit (${board.name})`,
        componentName: 'Onboard / External LED + 220 Ohm',
        connections: [
          { boardPin: `GPIO ${board.ledPin} (OUT)`, componentPin: '220 Ohm -> LED Anode (+)', wireLabel: 'Digital HIGH/LOW', color: [16, 185, 129] },
          { boardPin: 'GND', componentPin: 'LED Cathode (-)', wireLabel: 'Ground Return', color: [100, 116, 139] },
        ],
        note: 'GPIO 2 drives the onboard indicator LED on classic ESP32 DevKits; add 220 Ohm for external LEDs.',
      };
    case 'lesson-03-button':
      return {
        title: `Active-Low Pushbutton Input (${board.name})`,
        componentName: 'Tactile Pushbutton + Status LED',
        connections: [
          { boardPin: `GPIO ${board.buttonPin} (IN)`, componentPin: 'Button Terminal A', wireLabel: 'Internal PULL_UP', color: [14, 165, 233] },
          { boardPin: 'GND', componentPin: 'Button Terminal B', wireLabel: 'Active-Low GND', color: [100, 116, 139] },
          { boardPin: `GPIO ${board.ledPin} (OUT)`, componentPin: 'Indicator LED (+)', wireLabel: 'Mirrored State', color: [16, 185, 129] },
        ],
        note: 'With Pin.PULL_UP, btn.value() reads 1 when released and 0 when pressed.',
      };
    case 'lesson-04-adc':
      return {
        title: `12-Bit Analog Voltage Divider (${board.name})`,
        componentName: '10k Ohm Rotary Potentiometer',
        connections: [
          { boardPin: '3V3', componentPin: 'Outer Pin 1 (VCC)', wireLabel: '3.3V Reference', color: [239, 68, 68] },
          { boardPin: `GPIO ${board.adcPin} (ADC)`, componentPin: 'Center Wiper', wireLabel: '0 - 3.3V Analog', color: [245, 158, 11] },
          { boardPin: 'GND', componentPin: 'Outer Pin 3 (GND)', wireLabel: 'Ground Rail', color: [100, 116, 139] },
        ],
        note: 'Use ADC.ATTN_11DB to read the full 0-3.3V range (0-4095 raw counts). Never apply 5V to ADC pins.',
      };
    case 'lesson-05-pwm':
      return {
        title: `PWM Brightness Control Circuit (${board.name})`,
        componentName: 'LED + 220 Ohm Resistor (5 kHz PWM)',
        connections: [
          { boardPin: `GPIO ${board.pwmPin} (PWM)`, componentPin: '220 Ohm -> LED Anode (+)', wireLabel: 'Duty 0..1023', color: [16, 185, 129] },
          { boardPin: 'GND', componentPin: 'LED Cathode (-)', wireLabel: 'Ground Return', color: [100, 116, 139] },
        ],
        note: 'A 5000 Hz carrier prevents visible flicker while smoothly scaling perceived LED brightness.',
      };
    case 'lesson-06-dht22':
      return {
        title: `Single-Wire Climate Sensor (${board.name})`,
        componentName: 'DHT22 Temp & Humidity Sensor',
        connections: [
          { boardPin: '3V3', componentPin: 'DHT22 VCC (Pin 1)', wireLabel: '3.3V Supply', color: [239, 68, 68] },
          { boardPin: `GPIO ${board.dhtPin}`, componentPin: 'DHT22 DATA (Pin 2)', wireLabel: '10k Pull-up Data', color: [16, 185, 129] },
          { boardPin: 'GND', componentPin: 'DHT22 GND (Pin 4)', wireLabel: 'Common Ground', color: [100, 116, 139] },
        ],
        note: 'Call sensor.measure() before reading temperature() and humidity(); threshold alarms can drive GPIO 2.',
      };
    case 'lesson-07-oled':
      return {
        title: `I2C Display Bus Schematic (${board.name})`,
        componentName: 'SSD1306 128x64 OLED (0x3C)',
        connections: [
          { boardPin: '3V3', componentPin: 'OLED VCC', wireLabel: '3.3V Supply', color: [239, 68, 68] },
          { boardPin: 'GND', componentPin: 'OLED GND', wireLabel: 'Ground Rail', color: [100, 116, 139] },
          { boardPin: `GPIO ${board.i2cScl} (SCL)`, componentPin: 'OLED SCL', wireLabel: 'I2C Clock', color: [139, 92, 246] },
          { boardPin: `GPIO ${board.i2cSda} (SDA)`, componentPin: 'OLED SDA', wireLabel: 'I2C Data', color: [14, 165, 233] },
        ],
        note: 'Always call oled.show() to flush the 128x64 framebuffer over I2C after drawing text or shapes.',
      };
    default:
      return {
        title: `Wi-Fi Station & NeoPixel Strip (${board.name})`,
        componentName: '8x WS2812B NeoPixel RGB Strip',
        connections: [
          { boardPin: '5V (VIN)', componentPin: 'NeoPixel 5V', wireLabel: '5V LED Power', color: [239, 68, 68] },
          { boardPin: `GPIO ${board.neoPixelPin}`, componentPin: 'NeoPixel DIN', wireLabel: 'RGB Data (330 Ohm)', color: [16, 185, 129] },
          { boardPin: 'GND', componentPin: 'NeoPixel GND', wireLabel: 'Common Ground', color: [100, 116, 139] },
        ],
        note: 'Use np.write() to push buffered (R, G, B) pixel tuples out to the strip.',
      };
  }
}

export function exportLessonToPdf({
  lesson,
  currentCode,
  boardSpec,
  espState,
}: ExportLessonPdfOptions): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const addFooter = (pageNum: number) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `MicroPy Lab Offline Study Guide · Lesson ${lesson.number} · ${boardSpec.name}`,
      margin,
      pageHeight - 8
    );
    doc.text(`Page ${pageNum}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  };

  let pageCount = 1;
  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      addFooter(pageCount);
      doc.addPage();
      pageCount++;
      y = 16;
    }
  };

  // Top Header Banner
  doc.setFillColor(0, 108, 81);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `MICROPY LAB · OFFLINE STUDY SHEET · ${lesson.track.toUpperCase()} · ${lesson.duration.toUpperCase()}`,
    margin,
    11
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(`Lesson ${lesson.number}: ${lesson.title}`, margin, 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Target Hardware: ${boardSpec.name} (${boardSpec.architecture}, ${boardSpec.maxFreqMhz} MHz, ${boardSpec.sramKb} KB SRAM)`,
    margin,
    29
  );

  y = 43;

  // Summary & Key Concepts
  doc.setTextColor(25, 28, 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Lesson Overview', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(64, 73, 68);
  const summaryLines = doc.splitTextToSize(lesson.summary, contentWidth) as string[];
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 4.8 + 4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(0, 108, 81);
  doc.text(`Key Concepts: ${lesson.concepts.join('  /  ')}`, margin, y);
  y += 8;

  // Tasks Section
  ensureSpace(32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(25, 28, 26);
  doc.text('Hands-On Tasks', margin, y);
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(45, 55, 50);
  lesson.instructions.forEach((step, idx) => {
    const wrapped = doc.splitTextToSize(`${idx + 1}. ${step}`, contentWidth - 4) as string[];
    ensureSpace(wrapped.length * 4.5 + 3);
    doc.text(wrapped, margin + 2, y);
    y += wrapped.length * 4.5 + 2;
  });

  // Hint Callout
  y += 2;
  const hintWrapped = doc.splitTextToSize(`Hint: ${lesson.hint}`, contentWidth - 8) as string[];
  const hintBoxH = hintWrapped.length * 4.5 + 6;
  ensureSpace(hintBoxH + 4);
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(245, 158, 11);
  doc.roundedRect(margin, y, contentWidth, hintBoxH, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(120, 53, 15);
  doc.text(hintWrapped, margin + 4, y + 5.2);
  y += hintBoxH + 7;

  // Vector Hardware Wiring & Board Diagram
  const diag = getLessonDiagramSpec(lesson, boardSpec);
  const diagHeight = 28 + diag.connections.length * 13 + 12;
  ensureSpace(diagHeight + 8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(25, 28, 26);
  doc.text(`Hardware Connection Diagram — ${diag.title}`, margin, y);
  y += 4;

  // Diagram container background
  doc.setFillColor(15, 23, 42);
  doc.setDrawColor(51, 65, 85);
  doc.roundedRect(margin, y, contentWidth, diagHeight, 3, 3, 'FD');

  const boxY = y + 8;
  const boxH = diagHeight - 20;
  const leftX = margin + 6;
  const boxW = 54;
  const rightX = margin + contentWidth - 6 - boxW;

  // ESP32 Board Box
  doc.setFillColor(30, 41, 59);
  doc.setDrawColor(71, 85, 105);
  doc.roundedRect(leftX, boxY, boxW, boxH, 2, 2, 'FD');
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(248, 250, 252);
  doc.text(boardSpec.name, leftX + boxW / 2, boxY + 6.5, { align: 'center' });

  // Peripheral / Component Box
  doc.setFillColor(30, 41, 59);
  doc.setDrawColor(71, 85, 105);
  doc.roundedRect(rightX, boxY, boxW, boxH, 2, 2, 'FD');
  const compTitleLines = doc.splitTextToSize(diag.componentName, boxW - 6) as string[];
  doc.setFontSize(7.5);
  doc.text(compTitleLines[0] ?? diag.componentName, rightX + boxW / 2, boxY + 6.5, {
    align: 'center',
  });

  // Vector wires + terminal labels
  diag.connections.forEach((conn, idx) => {
    const wy = boxY + 14 + idx * 12;
    const [r, g, b] = conn.color;

    // Terminal dots
    doc.setFillColor(r, g, b);
    doc.circle(leftX + boxW, wy, 1.5, 'F');
    doc.circle(rightX, wy, 1.5, 'F');

    // Jumper wire
    doc.setDrawColor(r, g, b);
    doc.setLineWidth(0.8);
    doc.line(leftX + boxW + 1.5, wy, rightX - 1.5, wy);

    // Wire middle label badge
    const midX = (leftX + boxW + rightX) / 2;
    doc.setFillColor(2, 6, 23);
    doc.roundedRect(midX - 18, wy - 3.2, 36, 6.4, 1.5, 1.5, 'F');
    doc.setFont('courier', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(226, 232, 240);
    doc.text(conn.wireLabel, midX, wy + 1, { align: 'center' });

    // Pin labels inside left & right blocks
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(148, 163, 184);
    doc.text(conn.boardPin, leftX + 3, wy + 1);
    doc.text(conn.componentPin, rightX + boxW - 3, wy + 1, { align: 'right' });
  });

  doc.setLineWidth(0.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(148, 163, 184);
  doc.text(diag.note, margin + 6, y + diagHeight - 4.5);
  y += diagHeight + 7;

  // Optional Captured OLED Framebuffer Diagram (if OLED was rendered in simulation)
  if (espState?.oledActive) {
    ensureSpace(44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(25, 28, 26);
    doc.text('Captured SSD1306 OLED Output Preview (128x64)', margin, y);
    y += 4;

    const scale = 0.55;
    const oledW = 128 * scale;
    const oledH = 64 * scale;
    doc.setFillColor(8, 13, 23);
    doc.setDrawColor(51, 65, 85);
    doc.roundedRect(margin, y, oledW + 4, oledH + 4, 2, 2, 'FD');

    doc.setFillColor(125, 249, 255);
    for (let py = 0; py < 64; py++) {
      for (let px = 0; px < 128; px++) {
        if (espState.oledBuffer[py * 128 + px] === 1) {
          doc.rect(margin + 2 + px * scale, y + 2 + py * scale, scale, scale, 'F');
        }
      }
    }
    y += oledH + 10;
  }

  // Helper to render code block cleanly across pages
  const renderCodeSection = (title: string, codeText: string) => {
    const rawCodeLines = codeText.replace(/\r\n/g, '\n').split('\n');
    const wrappedCodeLines: string[] = [];
    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    rawCodeLines.forEach((line, idx) => {
      const prefix = `${String(idx + 1).padStart(2, '0')} | `;
      const pieces = doc.splitTextToSize(prefix + line, contentWidth - 10) as string[];
      wrappedCodeLines.push(...pieces);
    });

    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(25, 28, 26);
    doc.text(title, margin, y);
    y += 4;

    const lineHeight = 4.2;
    let cursor = 0;
    while (cursor < wrappedCodeLines.length) {
      const avail = pageHeight - 18 - y;
      const maxLinesHere = Math.max(4, Math.floor((avail - 6) / lineHeight));
      const chunk = wrappedCodeLines.slice(cursor, cursor + maxLinesHere);
      const boxH = chunk.length * lineHeight + 6;

      doc.setFillColor(15, 23, 42);
      doc.setDrawColor(30, 41, 59);
      doc.roundedRect(margin, y, contentWidth, boxH, 2.5, 2.5, 'FD');

      doc.setFont('courier', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(226, 232, 240);
      chunk.forEach((cl, cIdx) => {
        doc.text(cl, margin + 4, y + 5 + cIdx * lineHeight);
      });

      y += boxH + 5;
      cursor += chunk.length;
      if (cursor < wrappedCodeLines.length) {
        addFooter(pageCount);
        doc.addPage();
        pageCount++;
        y = 16;
      }
    }
  };

  renderCodeSection('Your MicroPython Script', currentCode);

  if (currentCode.trim() !== lesson.solutionCode.trim()) {
    renderCodeSection('Reference Solution (Offline Check)', lesson.solutionCode);
  }

  addFooter(pageCount);

  const fileName = `MicroPy_Lesson_${lesson.number}_${boardSpec.id}.pdf`;
  doc.save(fileName);
  return fileName;
}
