import { useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Code2,
  Cpu,
  Grid3x3,
  FolderKanban,
  Box,
  Sparkles,
  MoreHorizontal,
  X,
  ChevronRight,
} from 'lucide-react';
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

const DESKTOP_NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'lessons', label: 'Lessons', icon: BookOpen },
  { id: 'syntax', label: 'Syntax & Modules', icon: Code2 },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'lab', label: 'ESP32 Lab', icon: Cpu },
  { id: 'studio3d', label: '3D Board', icon: Box },
  { id: 'pinout', label: 'Pinout', icon: Grid3x3 },
];

const MORE_MENU_CATEGORIES: Array<{
  category: string;
  items: Array<{ id: AppTab; label: string; subtitle: string; icon: typeof Code2 }>;
}> = [
  {
    category: 'Interactive Views',
    items: [
      {
        id: 'studio3d',
        label: '3D Board Workbench',
        subtitle: 'Interactive Three.js ESP32 hardware stage',
        icon: Box,
      },
      {
        id: 'syntax',
        label: 'Syntax & Modules',
        subtitle: 'Search MicroPython & machine library APIs',
        icon: Code2,
      },
    ],
  },
  {
    category: 'Primary Sections',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        subtitle: 'Track curriculum progress & mastery',
        icon: LayoutDashboard,
      },
      {
        id: 'lessons',
        label: 'Lessons',
        subtitle: 'Guided MicroPython & ESP32 modules',
        icon: BookOpen,
      },
      {
        id: 'lab',
        label: 'ESP32 Lab',
        subtitle: 'Code editor, simulator, debugger & REPL',
        icon: Cpu,
      },
      {
        id: 'projects',
        label: 'Projects Library',
        subtitle: 'Starter ESP32 hardware circuits & code',
        icon: FolderKanban,
      },
      {
        id: 'pinout',
        label: 'GPIO Pinout & Wiring',
        subtitle: 'Interactive pin map for all 14 ESP32 boards',
        icon: Grid3x3,
      },
    ],
  },
];

const MORE_TAB_IDS: AppTab[] = ['syntax', 'studio3d'];

export function Header({
  activeTab,
  onSelectTab,
  themeMode,
  themePalette,
  onChangeThemeMode,
  onChangeThemePalette,
  onOpenTutor,
}: HeaderProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const isMoreActive = MORE_TAB_IDS.includes(activeTab);

  const handleSelectMobileTab = (tab: AppTab) => {
    setMoreOpen(false);
    onSelectTab(tab);
  };

  return (
    <>
      {/* Material 3 Top App Bar with Android status-bar safe-area inset */}
      <header className="sticky top-0 z-30 pt-safe bg-md-surface/95 backdrop-blur-md border-b border-md-outline-variant/40 w-full">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => handleSelectMobileTab('dashboard')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-md-on-surface whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-md-primary rounded-lg px-1"
          >
            MicroPy Lab
          </button>

          {/* Zone 2: Desktop Material 3 Primary Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`m3-pressable relative px-3.5 h-10 rounded-xl inline-flex items-center text-sm whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-md-primary ${
                    active
                      ? 'text-md-primary font-semibold'
                      : 'text-md-on-surface-variant font-medium hover:bg-md-surface-container hover:text-md-on-surface'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-6 h-[3px] rounded-full bg-md-primary"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Material 3 Icon-led Quick Actions */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenTutor}
              title="AI Tutor"
              aria-label="Open AI Tutor"
              className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full bg-md-primary text-md-on-primary hover:brightness-110 m3-elev-1 transition-all shrink-0 mr-0.5"
            >
              <Sparkles className="w-[18px] h-[18px]" />
            </button>
            <ThemePicker
              mode={themeMode}
              palette={themePalette}
              onChangeMode={onChangeThemeMode}
              onChangePalette={onChangeThemePalette}
            />
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-label="More tools and views"
              className={`lg:hidden m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full transition-colors shrink-0 ${
                isMoreActive || moreOpen
                  ? 'bg-md-secondary-container text-md-on-secondary-container'
                  : 'text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
              }`}
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Categorized More Menu Modal Bottom Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="More app sections"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="m3-sheet-enter w-full bg-md-surface-container-low rounded-t-[28px] p-5 pb-safe space-y-4 m3-elev-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-8 h-1 bg-md-outline/40 rounded-full mx-auto" />

            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-base font-bold text-md-on-surface">
                Explore &amp; Tools
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 max-h-[65dvh] overflow-y-auto no-scrollbar">
              {MORE_MENU_CATEGORIES.map((group) => (
                <div key={group.category} className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-md-on-surface-variant">
                    {group.category}
                  </p>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectMobileTab(item.id)}
                          className={`m3-pressable w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl text-left transition-colors ${
                            active
                              ? 'bg-md-secondary-container text-md-on-secondary-container'
                              : 'bg-md-surface-container-lowest/80 text-md-on-surface hover:bg-md-surface-container'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-md-primary text-md-on-primary'
                                  : 'bg-md-surface-container text-md-primary'
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate">{item.label}</div>
                              <div className="text-xs text-md-on-surface-variant truncate">
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-md-on-surface-variant shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Assistant Category */}
              <div className="space-y-1.5 pb-1">
                <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-md-on-surface-variant">
                  Assistant
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenTutor();
                  }}
                  className="m3-pressable w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-md-primary-container text-md-on-primary-container text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-md-primary text-md-on-primary flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">AI Tutor &amp; Debugger</div>
                      <div className="text-xs opacity-85 truncate">
                        Get MicroPython &amp; wiring help for your ESP32
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
