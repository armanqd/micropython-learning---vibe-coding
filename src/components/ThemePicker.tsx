import { useState } from 'react';
import { Palette, Sun, Moon, Monitor, Check, X } from 'lucide-react';
import type { ThemeMode, ThemePalette } from '../types/micropython';

interface ThemePickerProps {
  mode: ThemeMode;
  palette: ThemePalette;
  onChangeMode: (mode: ThemeMode) => void;
  onChangePalette: (palette: ThemePalette) => void;
}

const MODES: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

const PALETTES: Array<{ id: ThemePalette; label: string; swatch: string }> = [
  { id: 'emerald', label: 'PCB Emerald', swatch: '#006C51' },
  { id: 'azure', label: 'ESP Azure', swatch: '#0061A4' },
  { id: 'copper', label: 'Amber Copper', swatch: '#8B5000' },
  { id: 'violet', label: 'Violet Silicon', swatch: '#6750A4' },
];

export function ThemePicker({
  mode,
  palette,
  onChangeMode,
  onChangePalette,
}: ThemePickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Choose app theme"
        className="m3-pressable inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-md-surface-container text-md-on-surface border border-md-outline-variant/60 hover:bg-md-surface-container-high text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
      >
        <Palette className="w-4 h-4 text-md-primary" />
        <span className="hidden sm:inline">Theme</span>
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="Material You Theme Settings"
            className="fixed sm:absolute bottom-0 sm:bottom-auto sm:top-12 right-0 left-0 sm:left-auto z-50 w-full sm:w-80 bg-md-card text-md-on-surface rounded-t-3xl sm:rounded-3xl border border-md-outline-variant/60 p-5 m3-elev-3 space-y-4"
          >
            <div className="w-10 h-1 bg-md-outline-variant rounded-full mx-auto sm:hidden" />

            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-md-on-surface">
                Appearance &amp; Theme
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close theme menu"
                className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Segmented Buttons */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-md-on-surface-variant">Display Mode</div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-md-surface-container rounded-full">
                {MODES.map((m) => {
                  const Icon = m.icon;
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeMode(m.id)}
                      className={`m3-pressable min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-md-primary text-md-on-primary m3-elev-1'
                          : 'text-md-on-surface-variant hover:text-md-on-surface'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Material You Seed Color */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-md-on-surface-variant">Material You Color</div>
              <div className="grid grid-cols-2 gap-2">
                {PALETTES.map((p) => {
                  const active = palette === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangePalette(p.id)}
                      className={`m3-pressable min-h-[42px] px-3 py-2 rounded-2xl border text-left flex items-center gap-2.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-md-secondary-container text-md-on-secondary-container border-md-primary'
                          : 'bg-md-surface-container-low text-md-on-surface border-md-outline-variant/50 hover:bg-md-surface-container'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-white"
                        style={{ backgroundColor: p.swatch }}
                      >
                        {active && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span className="truncate">{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
