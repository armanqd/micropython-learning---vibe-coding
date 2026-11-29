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
