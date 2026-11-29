import { LayoutDashboard, BookOpen, Code2, Cpu, Grid3x3, FolderKanban, Box, Sparkles } from 'lucide-react';
import type { AppTab, ThemeMode, ThemePalette } from '../types/micropython';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemePicker } from './ThemePicker';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  themeMode: ThemeMode;
  themePalette: ThemePalette;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onChangeThemePalette: (palette: ThemePalette) => void;
  onOpenTutor: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'lessons', label: 'Lessons', shortLabel: 'Lessons', icon: BookOpen },
  { id: 'syntax', label: 'Syntax & Modules', shortLabel: 'Syntax', icon: Code2 },
  { id: 'projects', label: 'Projects', shortLabel: 'Projects', icon: FolderKanban },
  { id: 'lab', label: 'ESP32 Lab', shortLabel: 'Lab', icon: Cpu },
  { id: 'studio3d', label: '3D Board', shortLabel: '3D', icon: Box },
  { id: 'pinout', label: 'Pinout', shortLabel: 'Pinout', icon: Grid3x3 },
];

export function Header({
  activeTab,
  onSelectTab,
  themeMode,
  themePalette,
  onChangeThemeMode,
  onChangeThemePalette,
  onOpenTutor,
}: HeaderProps) {
  return (
    <>
      {/* Material 3 Top App Bar */}
      <header className="sticky top-0 z-30 bg-md-surface-container-low border-b border-md-outline-variant/50">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-12 sm:h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-md-on-surface whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-md-primary rounded-lg"
          >
            MicroPy Lab
          </button>

          {/* Zone 2: Desktop Material 3 Navigation Destinations */}
          <nav className="hidden lg:flex items-center gap-1.5" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`m3-pressable px-3.5 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-md-primary ${
                    active
                      ? 'bg-md-secondary-container text-md-on-secondary-container font-semibold'
                      : 'text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: AI Tutor + Theme Picker + Install Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenTutor}
              className="m3-pressable inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-full bg-md-primary text-md-on-primary text-xs font-semibold hover:brightness-110 transition-all whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">AI Tutor</span>
            </button>
            <ThemePicker
              mode={themeMode}
              palette={themePalette}
              onChangeMode={onChangeThemeMode}
              onChangePalette={onChangeThemePalette}
            />
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Android / Mobile Material 3 Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-md-surface-container border-t border-md-outline-variant/60 pb-safe"
      >
        <div className="grid grid-cols-7 h-16 items-center px-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="m3-pressable flex flex-col items-center justify-center min-h-[48px] min-w-[40px] py-1 focus-visible:outline-none"
              >
                <span
                  className={`w-10 h-7 rounded-full flex items-center justify-center transition-colors ${
                    active
                      ? 'bg-md-secondary-container text-md-on-secondary-container'
                      : 'text-md-on-surface-variant'
                  }`}
                >
                  <Icon className="w-[17px] h-[17px]" strokeWidth={active ? 2.25 : 1.75} />
                </span>
                <span
                  className={`text-[10px] mt-0.5 leading-tight whitespace-nowrap ${
                    active
                      ? 'font-semibold text-md-on-surface'
                      : 'font-medium text-md-on-surface-variant'
                  }`}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
