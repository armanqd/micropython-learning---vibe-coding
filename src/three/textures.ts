import * as THREE from 'three';
import type { Esp32BoardSpec } from '../types/micropython';

export function createWorkbenchMatTextures(isDark: boolean): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = isDark ? '#182422' : '#d8e3df';
    ctx.fillRect(0, 0, size, size);

    // Subtle matte grain
    for (let i = 0; i < 1800; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 19341.213) % 1;
      const px = Math.abs(x) * size;
      const py = Math.abs(y) * size;
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
      ctx.fillRect(px, py, 2, 2);
    }

    // ESD workbench metric grid lines
    ctx.strokeStyle = isDark ? 'rgba(130, 219, 193, 0.12)' : 'rgba(0, 108, 81, 0.14)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let p = 0; p <= size; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    ctx.strokeStyle = isDark ? 'rgba(130, 219, 193, 0.24)' : 'rgba(0, 108, 81, 0.28)';
    ctx.lineWidth = 1.5;
    for (let p = 0; p <= size; p += step * 4) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }

  if (rCtx) {
    rCtx.fillStyle = '#c8c8c8';
    rCtx.fillRect(0, 0, size, size);
    rCtx.strokeStyle = '#9e9e9e';
    rCtx.lineWidth = 1.5;
    for (let p = 0; p <= size; p += 128) {
      rCtx.beginPath();
      rCtx.moveTo(p, 0);
      rCtx.lineTo(p, size);
      rCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 2);

  return { map, roughnessMap };
}

export function createPcbTexture(boardSpec: Esp32BoardSpec): THREE.CanvasTexture {
  const width = 512;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Solder mask base
    ctx.fillStyle = '#141920';
    ctx.fillRect(0, 0, width, height);

    // Subtle copper trace pattern under solder mask
    ctx.strokeStyle = '#1d2733';
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const y = 260 + i * 38;
      ctx.beginPath();
      ctx.moveTo(46, y);
      ctx.lineTo(132, y);
      ctx.lineTo(175, y - 18);
      ctx.lineTo(235, y - 18);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(width - 46, y);
      ctx.lineTo(width - 132, y);
      ctx.lineTo(width - 175, y - 18);
      ctx.lineTo(width - 235, y - 18);
      ctx.stroke();
    }

    // Silkscreen perimeter border
    ctx.strokeStyle = 'rgba(232, 240, 236, 0.36)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, width - 36, height - 36);

    // Silkscreen board label
    ctx.fillStyle = '#E6ECE8';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(boardSpec.name, width / 2, 610);

    ctx.fillStyle = '#9BB8AE';
    ctx.font = '600 18px monospace';
    ctx.fillText(`${boardSpec.architecture} · ${boardSpec.maxFreqMhz}MHz`, width / 2, 642);

    ctx.fillStyle = '#C7D3CE';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('EN', 135, 920);
    ctx.fillText('BOOT', width - 135, 920);
    ctx.fillText(`LED:GPIO${boardSpec.ledPin}`, width / 2, 745);

    // Pin header pad rings along left & right edges
    for (let i = 0; i < 15; i++) {
      const y = 270 + i * 44;
      for (const x of [36, width - 36]) {
        ctx.fillStyle = '#D4AF37';
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0B0E11';
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createRfShieldTexture(boardSpec: Esp32BoardSpec): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#c8cfd6');
    grad.addColorStop(0.48, '#dfe5eb');
    grad.addColorStop(1, '#adb5bd');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Brushed metal horizontal lines
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    for (let y = 0; y < height; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#6c757d';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, width - 36, height - 36);

    // Laser-etched Espressif-style SoC mark
    ctx.fillStyle = '#2d343a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(boardSpec.name, width / 2, 195);

    ctx.font = '600 24px monospace';
    ctx.fillStyle = '#424b52';
    ctx.fillText(boardSpec.architecture, width / 2, 248);

    ctx.font = '500 22px monospace';
    const radioText = boardSpec.wifi
      ? `${boardSpec.wifi} + ${boardSpec.bluetooth ?? 'Radio'}`
      : boardSpec.bluetooth ?? 'MCU Core';
    ctx.fillText(radioText, width / 2, 296);

    ctx.fillStyle = '#4e5860';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`${boardSpec.cores} · ${boardSpec.sramKb}KB SRAM`, width / 2, 355);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.1,
      size / 2,
      size / 2,
      size * 0.49
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export class OledCanvasScreen {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D | null;
  readonly texture: THREE.CanvasTexture;
  private lastKey = '';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 128;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.NearestFilter;
    this.drawIdle();
  }

  private drawIdle(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SSD1306 OLED', 128, 56);
    ctx.fillStyle = 'rgba(148, 226, 255, 0.72)';
    ctx.font = '13px monospace';
    ctx.fillText('128x64 I2C STANDBY', 128, 82);
    this.texture.needsUpdate = true;
  }

  update(buffer: number[], active: boolean): void {
    const key = active ? buffer.join('') : 'IDLE';
    if (key === this.lastKey) return;
    this.lastKey = key;

    const ctx = this.ctx;
    if (!ctx) return;

    if (!active) {
      this.drawIdle();
      return;
    }

    ctx.fillStyle = '#050911';
    ctx.fillRect(0, 0, 256, 128);

    // Top yellow-tint band (first 16 rows) and cyan lower area (classic dual-color SSD1306)
    for (let y = 0; y < 64; y++) {
      ctx.fillStyle = y < 16 ? '#fde047' : '#22d3ee';
      for (let x = 0; x < 128; x++) {
        if (buffer[y * 128 + x]) {
          ctx.fillRect(x * 2, y * 2, 2, 2);
        }
      }
    }
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

export function createWavesharePcbTexture(
  skuTitle: string,
  subtitle: string,
  pinLabels: string[]
): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Classic Waveshare royal-blue solder mask
    ctx.fillStyle = '#0B4EA2';
    ctx.fillRect(0, 0, width, height);

    // Subtle lighter blue copper trace routing under mask
    ctx.strokeStyle = '#1562C2';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const y = 72 + i * 52;
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.lineTo(140, y);
      ctx.lineTo(185, y + 22);
      ctx.lineTo(width - 60, y + 22);
      ctx.stroke();
    }

    // Crisp white silkscreen border
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, width - 32, height - 32);

    // Corner ENIG gold mounting rings
    for (const [mx, my] of [
      [38, 38],
      [width - 38, 38],
      [38, height - 38],
      [width - 38, height - 38],
    ]) {
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.arc(mx, my, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09101C';
      ctx.beginPath();
      ctx.arc(mx, my, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Waveshare brand banner
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(108, 32, width - 216, 44);
    ctx.fillStyle = '#0B4EA2';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WAVESHARE', width / 2, 63);

    // Module SKU + interface silkscreen
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(skuTitle, width / 2, height - 92);

    ctx.fillStyle = '#BFDBFE';
    ctx.font = '600 18px monospace';
    ctx.fillText(subtitle, width / 2, height - 60);

    // Pinout silkscreen along front edge
    if (pinLabels.length > 0) {
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 16px monospace';
      const step = (width - 140) / Math.max(1, pinLabels.length - 1);
      pinLabels.forEach((lbl, idx) => {
        const px = pinLabels.length === 1 ? width / 2 : 70 + idx * step;
        ctx.fillText(lbl, px, height - 24);
      });
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class EpaperCanvasScreen {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D | null;
  readonly texture: THREE.CanvasTexture;
  private lastRev = -1;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.NearestFilter;
    this.drawStandby();
  }

  private drawStandby(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    // Authentic matte cream e-paper pigment base
    ctx.fillStyle = '#F3EFE4';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#181A1C';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 236, 236);

    ctx.fillStyle = '#181A1C';
    ctx.fillRect(18, 18, 220, 44);
    ctx.fillStyle = '#F3EFE4';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WAVESHARE', 128, 47);

    ctx.fillStyle = '#181A1C';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('1.54" e-Paper V2', 128, 108);

    ctx.fillStyle = '#C92A2A';
    ctx.fillRect(36, 128, 184, 5);
    ctx.font = 'bold 16px monospace';
    ctx.fillText('200x200 SPI', 128, 164);

    ctx.fillStyle = '#4B5563';
    ctx.font = '14px monospace';
    ctx.fillText('CS:15 DC:27 RST:26', 128, 206);
    this.texture.needsUpdate = true;
  }

  update(buffer: number[], active: boolean, revision: number): void {
    if (!active) {
      if (this.lastRev !== -2) {
        this.lastRev = -2;
        this.drawStandby();
      }
      return;
    }
    if (revision === this.lastRev) return;
    this.lastRev = revision;

    const ctx = this.ctx;
    if (!ctx) return;

    ctx.fillStyle = '#F3EFE4';
    ctx.fillRect(0, 0, 256, 256);

    const scale = 256 / 200;
    for (let y = 0; y < 200; y++) {
      for (let x = 0; x < 200; x++) {
        const val = buffer[y * 200 + x];
        if (!val) continue;
        ctx.fillStyle = val === 2 ? '#C92A2A' : '#181A1C';
        ctx.fillRect(
          Math.floor(x * scale),
          Math.floor(y * scale),
          Math.ceil(scale),
          Math.ceil(scale)
        );
      }
    }
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

export type WaveshareScreenVariant = 'rlcd' | 'spi' | 'qspi' | 'rgb' | 'mipi';

export class LcdCanvasScreen {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D | null;
  readonly offscreen: HTMLCanvasElement;
  readonly offCtx: CanvasRenderingContext2D | null;
  readonly texture: THREE.CanvasTexture;
  readonly variant: WaveshareScreenVariant;
  private lastKey = '';

  constructor(variant: WaveshareScreenVariant) {
    this.variant = variant;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d');

    this.offscreen = document.createElement('canvas');
    this.offscreen.width = 160;
    this.offscreen.height = 120;
    this.offCtx = this.offscreen.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.NearestFilter;
    this.drawStandby('SPI', false);
  }

  private drawStandby(protocol: string, backlight: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;

    if (this.variant === 'rlcd') {
      // Reflective LCD metallic silver-pearl substrate
      ctx.fillStyle = backlight ? '#D7EAE6' : '#CBD5CF';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#182226';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, 236, 236);
      ctx.fillStyle = '#182226';
      ctx.fillRect(18, 18, 220, 42);
      ctx.fillStyle = '#E6ECE8';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('WAVESHARE RLCD', 128, 46);

      ctx.fillStyle = '#182226';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('4.2" REFLECTIVE', 128, 108);
      ctx.fillStyle = '#0B4EA2';
      ctx.font = 'bold 17px monospace';
      ctx.fillText(`BUS: ${protocol} FAST`, 128, 146);
      ctx.fillStyle = '#334155';
      ctx.font = '14px monospace';
      ctx.fillText(backlight ? 'FRONTLIGHT: ON' : 'SUNLIGHT MODE', 128, 198);
      this.texture.needsUpdate = true;
      return;
    }

    const palette: Record<Exclude<WaveshareScreenVariant, 'rlcd'>, { bg: string; header: string; accent: string; title: string; sub: string }> = {
      spi: {
        bg: '#0B1526',
        header: '#0B4EA2',
        accent: '#38BDF8',
        title: 'SPI LCD 2.4"',
        sub: '4-WIRE ST7789',
      },
      qspi: {
        bg: '#090D16',
        header: '#0E7490',
        accent: '#22D3EE',
        title: 'QSPI LCD 1.85"',
        sub: '4-LANE D0..D3',
      },
      rgb: {
        bg: '#111827',
        header: '#1D4ED8',
        accent: '#FACC15',
        title: 'RGB565 4.3"',
        sub: 'HSYNC VSYNC DE',
      },
      mipi: {
        bg: '#090F1A',
        header: '#6D28D9',
        accent: '#C084FC',
        title: 'MIPI-DSI 5"',
        sub: '2-LANE DIFF FFC',
      },
    };
    const cfg = palette[this.variant];
    ctx.fillStyle = cfg.bg;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, 240, 240);

    ctx.fillStyle = cfg.header;
    ctx.fillRect(14, 14, 228, 44);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WAVESHARE', 128, 43);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(cfg.title, 128, 108);

    ctx.fillStyle = cfg.accent;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(cfg.sub, 128, 145);

    if (this.variant === 'rgb') {
      const bars = ['#EF4444', '#EAB308', '#22C55E', '#3B82F6'];
      bars.forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.fillRect(42 + idx * 44, 168, 36, 26);
      });
    } else if (this.variant === 'mipi') {
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(128, 184, 18, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.variant === 'qspi') {
      ctx.fillStyle = '#10B981';
      ctx.fillRect(58, 174, 140, 14);
    } else {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(68, 174, 120, 12);
    }

    ctx.fillStyle = '#94A3B8';
    ctx.font = '13px monospace';
    ctx.fillText(backlight ? 'IPS BACKLIGHT ON' : 'BACKLIGHT OFF', 128, 228);
    this.texture.needsUpdate = true;
  }

  update(
    buffer: number[],
    active: boolean,
    revision: number,
    protocol: string,
    backlight: boolean
  ): void {
    const key = active ? `ACT:${revision}:${protocol}:${backlight ? 1 : 0}` : `IDLE:${protocol}:${backlight ? 1 : 0}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    if (!active) {
      this.drawStandby(protocol, backlight);
      return;
    }

    const ctx = this.ctx;
    const offCtx = this.offCtx;
    if (!ctx || !offCtx) return;

    const img = offCtx.createImageData(160, 120);
    const data = img.data;
    for (let i = 0; i < 160 * 120; i++) {
      const c = buffer[i] ?? 0;
      const idx = i * 4;
      data[idx] = (c >> 16) & 0xff;
      data[idx + 1] = (c >> 8) & 0xff;
      data[idx + 2] = c & 0xff;
      data[idx + 3] = 255;
    }
    offCtx.putImageData(img, 0, 0);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.offscreen, 0, 0, 256, 256);

    if (this.variant === 'rlcd' && backlight) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
      ctx.fillRect(0, 0, 256, 256);
    } else if (this.variant !== 'rlcd' && !backlight) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fillRect(0, 0, 256, 256);
    }
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

