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
        title="Appearance & Theme"
        className={`m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full transition-colors shrink-0 ${
          open
            ? 'bg-md-secondary-container text-md-on-secondary-container'
            : 'text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
        }`}
      >
        <Palette className="w-[18px] h-[18px]" />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/35 sm:bg-transparent backdrop-blur-[2px] sm:backdrop-blur-none"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="Material You Theme Settings"
            className="m3-sheet-enter fixed sm:absolute bottom-0 sm:bottom-auto sm:top-12 right-0 left-0 sm:left-auto z-50 w-full sm:w-80 bg-md-surface-container-low text-md-on-surface rounded-t-[28px] sm:rounded-[28px] p-5 pb-safe m3-elev-3 space-y-5"
          >
            <div className="w-8 h-1 bg-md-outline/40 rounded-full mx-auto sm:hidden" />

            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-md-on-surface">
                Appearance &amp; Theme
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close theme menu"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container-high transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* M3 Connected Segmented Buttons */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-md-on-surface-variant">Display Mode</div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-md-surface-container-highest rounded-full">
                {MODES.map((m) => {
                  const Icon = m.icon;
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeMode(m.id)}
                      aria-pressed={active}
                      className={`m3-pressable min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-md-card text-md-on-surface m3-elev-1'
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
            <div className="space-y-2 pb-1">
              <div className="text-xs font-medium text-md-on-surface-variant">Material You Color</div>
              <div className="grid grid-cols-2 gap-2">
                {PALETTES.map((p) => {
                  const active = palette === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangePalette(p.id)}
                      aria-pressed={active}
                      className={`m3-pressable min-h-[44px] px-3.5 py-2 rounded-2xl text-left flex items-center gap-2.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-md-secondary-container text-md-on-secondary-container'
                          : 'bg-md-surface-container text-md-on-surface hover:bg-md-surface-container-high'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-white"
                        style={{ backgroundColor: p.swatch }}
                      >
                        {active && <Check className="w-3 h-3" />}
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
