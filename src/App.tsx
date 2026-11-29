import { useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { LessonsView } from './components/LessonsView';
import { SyntaxView } from './components/SyntaxView';
import { LabView } from './components/LabView';
import { PinoutView } from './components/PinoutView';
import { ProjectsView } from './components/ProjectsView';
import { ThreeWorkbenchView } from './components/ThreeWorkbenchView';
import { GeminiChatDrawer } from './components/GeminiChatDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LESSONS } from './data/lessons';
import { LAB_TEMPLATES } from './data/labTemplates';
import { ESP32_BOARDS, getBoardById } from './data/esp32Boards';
import { createInitialEsp32State } from './engine/micropythonInterpreter';
import type {
  AppTab,
  CompletedModuleRecord,
  Esp32BoardId,
  Esp32State,
  HardwareInputs,
  ThemeMode,
  ThemePalette,
} from './types/micropython';

const LEGACY_STORAGE_KEY = 'micropy_lab_completed_v1';
const PROGRESS_STORAGE_KEY = 'micropy_lab_progress_v2';
const THEME_MODE_KEY = 'micropy_lab_theme_mode_v1';
const THEME_PALETTE_KEY = 'micropy_lab_theme_palette_v1';
const BOARD_STORAGE_KEY = 'micropy_lab_board_v1';

const LIGHT_THEME_COLORS: Record<ThemePalette, string> = {
  emerald: '#006C51',
  azure: '#0061A4',
  copper: '#8B5000',
  violet: '#6750A4',
};

function loadThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_MODE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'system';
}

function loadThemePalette(): ThemePalette {
  try {
    const raw = localStorage.getItem(THEME_PALETTE_KEY);
    if (raw === 'emerald' || raw === 'azure' || raw === 'copper' || raw === 'violet') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'emerald';
}

function loadBoardId(): Esp32BoardId {
  try {
    const raw = localStorage.getItem(BOARD_STORAGE_KEY);
    if (raw && ESP32_BOARDS.some((b) => b.id === raw)) {
      return raw as Esp32BoardId;
    }
  } catch {
    // Ignore storage errors
  }
  return 'esp32';
}

function loadInitialProgress(): CompletedModuleRecord[] {
  try {
    const rawV2 = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is CompletedModuleRecord =>
            typeof item === 'object' &&
            item !== null &&
            typeof item.lessonId === 'string' &&
            typeof item.completedAt === 'string'
        );
      }
    }
    const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      const parsedLegacy = JSON.parse(rawLegacy);
      if (Array.isArray(parsedLegacy)) {
        const now = new Date().toISOString();
        return parsedLegacy
          .filter((id): id is string => typeof id === 'string')
          .map((lessonId) => ({ lessonId, completedAt: now }));
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [activeLessonId, setActiveLessonId] = useState<string>(LESSONS[0].id);
  const [completedRecords, setCompletedRecords] = useState<CompletedModuleRecord[]>(
    loadInitialProgress
  );
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadThemeMode);
  const [themePalette, setThemePalette] = useState<ThemePalette>(loadThemePalette);
  const [selectedBoardId, setSelectedBoardId] = useState<Esp32BoardId>(loadBoardId);

  const [labCode, setLabCode] = useState<string | null>(null);
  const [labRunKey, setLabRunKey] = useState(0);
  const [activeEditorCode, setActiveEditorCode] = useState<string>(LAB_TEMPLATES[0].code);
  const [sharedEspState, setSharedEspState] = useState<Esp32State>(() =>
    createInitialEsp32State()
  );
  const [sharedInputs, setSharedInputs] = useState<HardwareInputs>({
    buttonPressed: false,
    potentiometer: 2048,
    dhtTemp: 24.5,
    dhtHumidity: 52,
  });
  const [isTutorOpen, setIsTutorOpen] = useState(false);

  const activeBoardSpec = useMemo(() => getBoardById(selectedBoardId), [selectedBoardId]);

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(completedRecords));
      localStorage.setItem(
        LEGACY_STORAGE_KEY,
        JSON.stringify(completedRecords.map((r) => r.lessonId))
      );
    } catch {
      // Ignore storage errors
    }
  }, [completedRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_MODE_KEY, themeMode);
      localStorage.setItem(THEME_PALETTE_KEY, themePalette);
    } catch {
      // Ignore storage errors
    }

    const root = document.documentElement;
    if (themePalette === 'emerald') {
      delete root.dataset.palette;
    } else {
      root.dataset.palette = themePalette;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const isDark = themeMode === 'dark' || (themeMode === 'system' && media.matches);
      root.classList.toggle('dark', isDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute(
          'content',
          isDark ? '#111412' : LIGHT_THEME_COLORS[themePalette]
        );
      }
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [themeMode, themePalette]);

  useEffect(() => {
    try {
      localStorage.setItem(BOARD_STORAGE_KEY, selectedBoardId);
    } catch {
      // Ignore storage errors
    }
  }, [selectedBoardId]);

  const handleMarkCompleted = (lessonId: string) => {
    const timestamp = new Date().toISOString();
    setCompletedRecords((prev) => {
      const filtered = prev.filter((r) => r.lessonId !== lessonId);
      return [...filtered, { lessonId, completedAt: timestamp }];
    });
  };

  const handleResetProgress = () => {
    setCompletedRecords([]);
  };

  const handleOpenLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    setActiveTab('lessons');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenInLab = (code: string) => {
    setLabCode(code);
    setActiveEditorCode(code);
    setLabRunKey((k) => k + 1);
    setActiveTab('lab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const completedIds = completedRecords.map((r) => r.lessonId);

  return (
    <div className="min-h-screen flex flex-col bg-md-surface text-md-on-surface transition-colors">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        themeMode={themeMode}
        themePalette={themePalette}
        onChangeThemeMode={setThemeMode}
        onChangeThemePalette={setThemePalette}
        onOpenTutor={() => setIsTutorOpen(true)}
      />

      <main className={activeTab === 'studio3d' ? 'flex-1 pb-16 lg:pb-0' : 'flex-1 pb-24 lg:pb-8'}>
        {activeTab === 'dashboard' && (
          <DashboardView
            completedRecords={completedRecords}
            onOpenLesson={handleOpenLesson}
            onResetProgress={handleResetProgress}
            onOpenLab={() => setActiveTab('lab')}
          />
        )}
        {activeTab === 'lessons' && (
          <LessonsView
            completedIds={completedIds}
            onMarkCompleted={handleMarkCompleted}
            onOpenInLab={handleOpenInLab}
            selectedLessonId={activeLessonId}
            onSelectLessonId={setActiveLessonId}
            selectedBoardId={selectedBoardId}
            onSelectBoard={setSelectedBoardId}
          />
        )}
        {activeTab === 'syntax' && <SyntaxView onTryInLab={handleOpenInLab} />}
        {activeTab === 'projects' && (
          <ProjectsView
            selectedBoardId={selectedBoardId}
            onSelectBoard={setSelectedBoardId}
            onOpenInLab={handleOpenInLab}
          />
        )}
        {activeTab === 'lab' && (
          <LabView
            externalCode={labCode}
            externalRunKey={labRunKey}
            selectedBoardId={selectedBoardId}
            onSelectBoard={setSelectedBoardId}
            sharedEspState={sharedEspState}
            onChangeSharedEspState={setSharedEspState}
            sharedInputs={sharedInputs}
            onChangeSharedInputs={setSharedInputs}
            onActiveCodeChange={setActiveEditorCode}
            onOpen3DWorkbench={() => setActiveTab('studio3d')}
          />
        )}
        {activeTab === 'studio3d' && (
          <ThreeWorkbenchView
            boardSpec={activeBoardSpec}
            selectedBoardId={selectedBoardId}
            onSelectBoard={setSelectedBoardId}
            espState={sharedEspState}
            inputs={sharedInputs}
            onChangeInputs={setSharedInputs}
            onOpenLab={() => setActiveTab('lab')}
          />
        )}
        {activeTab === 'pinout' && (
          <PinoutView
            selectedBoardId={selectedBoardId}
            onSelectBoard={setSelectedBoardId}
            onOpenInLab={handleOpenInLab}
          />
        )}
      </main>

      <GeminiChatDrawer
        isOpen={isTutorOpen}
        onClose={() => setIsTutorOpen(false)}
        boardSpec={activeBoardSpec}
        currentLabCode={activeEditorCode}
        onLoadCodeInLab={handleOpenInLab}
      />

      <OfflineIndicator />

      {activeTab !== 'studio3d' && (
        <footer className="hidden lg:block border-t border-md-outline-variant/50 bg-md-surface-container-low mt-8">
          <div className="max-w-[1440px] mx-auto px-6 py-5 flex items-center justify-between gap-3 text-xs text-md-on-surface-variant">
            <span>MicroPy Lab · Material 3 MicroPython &amp; ESP32 Studio</span>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="hover:text-md-on-surface transition-colors"
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('lessons')}
                className="hover:text-md-on-surface transition-colors"
              >
                Lessons
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('syntax')}
                className="hover:text-md-on-surface transition-colors"
              >
                Syntax &amp; Modules
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className="hover:text-md-on-surface transition-colors"
              >
                Projects
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('lab')}
                className="hover:text-md-on-surface transition-colors"
              >
                ESP32 Lab
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('studio3d')}
                className="hover:text-md-on-surface transition-colors"
              >
                3D Board
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pinout')}
                className="hover:text-md-on-surface transition-colors"
              >
                Pinout
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
