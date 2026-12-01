import type { VfsFile } from '../types/micropython';

const VFS_STORAGE_KEY = 'micropy_lab_vfs_v1';

export function getDefaultVfsFiles(): VfsFile[] {
  const now = new Date().toISOString();
  return [
    {
      path: '/flash/boot.py',
      storage: 'flash',
      updatedAt: now,
      content: `# boot.py - runs on ESP32 power-on before main.py
import gc
gc.collect()
`,
    },
    {
      path: '/flash/ui_helpers.py',
      storage: 'flash',
      updatedAt: now,
      content: `# Custom reusable module! Import via: import ui_helpers

def draw_banner(lcd, title, bg=0x0B4EA2, fg=0xFFFFFF):
    lcd.fill_rect(0, 0, 160, 22, bg)
    lcd.text(title, 8, 7, fg)

def draw_gauge(lcd, x, y, w, pct, col=0x22C55E):
    lcd.rect(x, y, w, 14, 0x94A3B8)
    fill_w = int((w - 4) * max(0, min(100, pct)) / 100)
    if fill_w > 0:
        lcd.fill_rect(x + 2, y + 2, fill_w, 10, col)
`,
    },
    {
      path: '/flash/config.json',
      storage: 'flash',
      updatedAt: now,
      content: `{
  "device": "esp32-lab-node",
  "mqtt_broker": "broker.emqx.io",
  "sample_interval_ms": 500
}
`,
    },
    {
      path: '/sd/telemetry.csv',
      storage: 'sd',
      updatedAt: now,
      content: `timestamp_ms,temp_c,humidity_pct,pressure_hpa,distance_cm
1000,24.2,51,1013.2,84.0
2000,24.5,52,1013.4,82.5
3000,24.6,52,1013.1,79.8
`,
    },
  ];
}

export function normalizeVfsPath(rawPath: string): string {
  let cleaned = rawPath.trim().replace(/\\/g, '/');
  if (!cleaned.startsWith('/')) {
    if (cleaned.startsWith('sd/')) {
      cleaned = `/${cleaned}`;
    } else if (cleaned.startsWith('flash/')) {
      cleaned = `/${cleaned}`;
    } else {
      cleaned = `/flash/${cleaned}`;
    }
  }
  cleaned = cleaned.replace(/\/+/g, '/');
  if (!cleaned.startsWith('/sd/') && !cleaned.startsWith('/flash/')) {
    cleaned = `/flash/${cleaned.replace(/^\/+/, '')}`;
  }
  return cleaned;
}

export function loadVfsFiles(): VfsFile[] {
  try {
    const raw = localStorage.getItem(VFS_STORAGE_KEY);
    if (!raw) return getDefaultVfsFiles();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return getDefaultVfsFiles();
    return parsed.filter(
      (f): f is VfsFile =>
        typeof f === 'object' &&
        f !== null &&
        typeof f.path === 'string' &&
        (f.storage === 'flash' || f.storage === 'sd') &&
        typeof f.content === 'string'
    );
  } catch {
    return getDefaultVfsFiles();
  }
}

export function saveVfsFiles(files: VfsFile[]): void {
  try {
    localStorage.setItem(VFS_STORAGE_KEY, JSON.stringify(files));
  } catch {
    // Ignore storage quota issues
  }
}

export function upsertVfsFile(
  files: VfsFile[],
  rawPath: string,
  content: string,
  append = false
): VfsFile[] {
  const path = normalizeVfsPath(rawPath);
  const storage: 'flash' | 'sd' = path.startsWith('/sd/') ? 'sd' : 'flash';
  const now = new Date().toISOString();
  const existing = files.find((f) => f.path === path);
  if (existing) {
    return files.map((f) =>
      f.path === path
        ? {
            ...f,
            content: append ? `${f.content}${content}` : content,
            updatedAt: now,
          }
        : f
    );
  }
  return [...files, { path, storage, content, updatedAt: now }];
}

export function readVfsFile(files: VfsFile[], rawPath: string): VfsFile | undefined {
  const path = normalizeVfsPath(rawPath);
  return files.find((f) => f.path === path);
}

export function deleteVfsFile(files: VfsFile[], rawPath: string): VfsFile[] {
  const path = normalizeVfsPath(rawPath);
  return files.filter((f) => f.path !== path);
}

export function findPythonModuleFile(files: VfsFile[], moduleName: string): VfsFile | undefined {
  const pyName = `${moduleName}.py`;
  return (
    files.find((f) => f.path === `/flash/${pyName}`) ??
    files.find((f) => f.path === `/sd/${pyName}`)
  );
}
