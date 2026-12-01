// WebSerial API helper for flashing and communicating with physical ESP32 boards over USB/OTG

interface WebSerialPort {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
}

interface NavigatorWithSerial {
  serial?: {
    requestPort: () => Promise<WebSerialPort>;
  };
}

export function isWebSerialSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean((navigator as unknown as NavigatorWithSerial).serial?.requestPort)
  );
}

export class Esp32WebSerialClient {
  private port: WebSerialPort | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private reading = false;
  private encoder = new TextEncoder();
  private decoder = new TextDecoder();

  public isConnected(): boolean {
    return this.port !== null;
  }

  public getPortSummary(): string {
    if (!this.port?.getInfo) return 'ESP32 USB Serial';
    const info = this.port.getInfo();
    if (info.usbVendorId !== undefined) {
      const vid = info.usbVendorId.toString(16).padStart(4, '0');
      const pid = (info.usbProductId ?? 0).toString(16).padStart(4, '0');
      return `USB ${vid}:${pid}`;
    }
    return 'ESP32 USB Serial';
  }

  public async connect(
    baudRate: number,
    onLine: (text: string) => void,
    onDisconnect: () => void
  ): Promise<string> {
    const nav = navigator as unknown as NavigatorWithSerial;
    if (!nav.serial?.requestPort) {
      throw new Error(
        'WebSerial API is unavailable in this browser/WebView. Use Chrome/Edge over HTTPS/USB to flash real hardware.'
      );
    }
    const port = await nav.serial.requestPort();
    await port.open({ baudRate });
    this.port = port;
    this.reading = true;
    void this.readLoop(onLine, onDisconnect);
    return this.getPortSummary();
  }

  private async readLoop(
    onLine: (text: string) => void,
    onDisconnect: () => void
  ): Promise<void> {
    if (!this.port?.readable) return;
    let buffer = '';
    try {
      this.reader = this.port.readable.getReader();
      while (this.reading && this.reader) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) {
          buffer += this.decoder.decode(value, { stream: true });
          const parts = buffer.split(/\r?\n/);
          buffer = parts.pop() ?? '';
          for (const part of parts) {
            if (part.trim().length > 0) {
              onLine(part);
            }
          }
        }
      }
    } catch {
      // Serial disconnect or cancelled read
    } finally {
      try {
        this.reader?.releaseLock();
      } catch {
        // Ignore release errors
      }
      this.reader = null;
      if (this.reading) {
        this.reading = false;
        this.port = null;
        onDisconnect();
      }
    }
  }

  public async writeRaw(text: string): Promise<void> {
    if (!this.port?.writable) {
      throw new Error('No physical ESP32 WebSerial port is connected.');
    }
    const writer = this.port.writable.getWriter();
    try {
      await writer.write(this.encoder.encode(text));
    } finally {
      writer.releaseLock();
    }
  }

  public async sendCtrlC(): Promise<void> {
    await this.writeRaw('\x03\x03');
  }

  public async sendSoftReset(): Promise<void> {
    await this.writeRaw('\x03\x04');
  }

  public async uploadScriptToBoard(filename: string, code: string, runAfter = true): Promise<void> {
    const cleanName = filename.replace(/^\/?(flash\/)?/, '');
    const b64 = btoa(unescape(encodeURIComponent(code)));
    // Use MicroPython paste mode (\x05 ... \x04) to safely write main.py / target file via ubinascii
    const payloadScript = [
      'import ubinascii',
      `with open("${cleanName}", "wb") as _f:`,
      `    _f.write(ubinascii.a2b_base64("${b64}"))`,
      `print("FLASHED:${cleanName} (${code.length} bytes)")`,
      ...(runAfter ? [`exec(open("${cleanName}").read())`] : []),
    ].join('\r\n');

    await this.writeRaw('\x03\x03');
    await new Promise((r) => setTimeout(r, 80));
    await this.writeRaw('\x05');
    await new Promise((r) => setTimeout(r, 60));
    const chunkSize = 180;
    for (let i = 0; i < payloadScript.length; i += chunkSize) {
      await this.writeRaw(payloadScript.slice(i, i + chunkSize));
      await new Promise((r) => setTimeout(r, 15));
    }
    await this.writeRaw('\r\n\x04');
  }

  public async disconnect(): Promise<void> {
    this.reading = false;
    try {
      await this.reader?.cancel();
    } catch {
      // Ignore cancel error
    }
    try {
      await this.port?.close();
    } catch {
      // Ignore close error
    }
    this.port = null;
    this.reader = null;
  }
}
