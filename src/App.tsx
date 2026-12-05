import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Cpu,
  FolderKanban,
  Grid3x3,
} from 'lucide-react';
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
import { SnackbarHost } from './components/SnackbarHost';
import { showSnackbar } from './utils/snackbar';
import { LESSONS } from './data/lessons';
import { LAB_TEMPLATES } from './data/labTemplates';
import { ESP32_BOARDS, getBoardById } from './data/esp32Boards';
import { DEFAULT_MOUNTED_WAVESHARE, WAVESHARE_COMPONENTS } from './data/waveshareComponents';
import {
  createInitialEsp32State,
  createInitialHardwareInputs,
} from './engine/micropythonInterpreter';
import {
  deleteVfsFile,
  loadVfsFiles,
  saveVfsFiles,
  upsertVfsFile,
} from './engine/virtualFs';
import type {
  AppTab,
  CompletedModuleRecord,
  Esp32BoardId,
  Esp32State,
  HardwareInputs,
  RecentLabSnippet,
  ThemeMode,
  ThemePalette,
  VfsFile,
  WaveshareComponentId,
} from './types/micropython';

const LEGACY_STORAGE_KEY = 'micropy_lab_completed_v1';
const PROGRESS_STORAGE_KEY = 'micropy_lab_progress_v2';
const RECENT_FILES_STORAGE_KEY = 'micropy_lab_recent_files_v1';
const THEME_MODE_KEY = 'micropy_lab_theme_mode_v1';
const THEME_PALETTE_KEY = 'micropy_lab_theme_palette_v1';
const BOARD_STORAGE_KEY = 'micropy_lab_board_v1';
const WAVESHARE_STORAGE_KEY = 'micropy_lab_waveshare_v2';

const LIGHT_THEME_COLORS: Record<ThemePalette, string> = {
  emerald: '#006C51',
  azure: '#0061A4',
  copper: '#8B5000',
  violet: '#6750A4',
};

const MOBILE_BOTTOM_TABS: Array<{
  id: AppTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'lessons', label: 'Lessons', icon: BookOpen },
  { id: 'lab', label: 'Lab', icon: Cpu },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'pinout', label: 'Pinout', icon: Grid3x3 },
];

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

function loadInitialWaveshare(): WaveshareComponentId[] {
  try {
    const raw = localStorage.getItem(WAVESHARE_STORAGE_KEY);
    if (!raw) return DEFAULT_MOUNTED_WAVESHARE;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const validIds = new Set<string>(WAVESHARE_COMPONENTS.map((c) => c.id));
      return parsed.filter((id): id is WaveshareComponentId => typeof id === 'string' && validIds.has(id));
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_MOUNTED_WAVESHARE;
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

function loadInitialRecentFiles(): RecentLabSnippet[] {
  try {
    const raw = localStorage.getItem(RECENT_FILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentLabSnippet =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.code === 'string' &&
          typeof item.boardId === 'string' &&
          typeof item.updatedAt === 'string' &&
          ESP32_BOARDS.some((b) => b.id === item.boardId)
      )
      .slice(0, 3);
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [activeLessonId, setActiveLessonId] = useState<string>(LESSONS[0].id);
  const [completedRecords, setCompletedRecords] = useState<CompletedModuleRecord[]>(
    loadInitialProgress
  );
  const [recentFiles, setRecentFiles] = useState<RecentLabSnippet[]>(loadInitialRecentFiles);
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadThemeMode);
  const [themePalette, setThemePalette] = useState<ThemePalette>(loadThemePalette);
  const [selectedBoardId, setSelectedBoardId] = useState<Esp32BoardId>(loadBoardId);
  const [mountedWaveshare, setMountedWaveshare] = useState<WaveshareComponentId[]>(loadInitialWaveshare);

  const [labCode, setLabCode] = useState<string | null>(() => loadInitialRecentFiles()[0]?.code ?? null);
  const [labRunKey, setLabRunKey] = useState(0);
  const [labAutoRun, setLabAutoRun] = useState(true);
  const [labSnippetId, setLabSnippetId] = useState<string | null>(
    () => loadInitialRecentFiles()[0]?.id ?? null
  );
  const [labSnippetTitle, setLabSnippetTitle] = useState<string | null>(
    () => loadInitialRecentFiles()[0]?.title ?? null
  );
  const [activeEditorCode, setActiveEditorCode] = useState<string>(
    () => loadInitialRecentFiles()[0]?.code ?? LAB_TEMPLATES[0].code
  );
  const [sharedEspState, setSharedEspState] = useState<Esp32State>(() =>
    createInitialEsp32State()
  );
  const [sharedInputs, setSharedInputs] = useState<HardwareInputs>(() =>
    createInitialHardwareInputs()
  );
  const [vfsFiles, setVfsFiles] = useState<VfsFile[]>(loadVfsFiles);
  const [isTutorOpen, setIsTutorOpen] = useState(false);
  const [requestedSyntaxEntry, setRequestedSyntaxEntry] = useState<{
    id: string;
    key: number;
  } | null>(null);

  const activeBoardSpec = useMemo(() => getBoardById(selectedBoardId), [selectedBoardId]);

  useEffect(() => {
    saveVfsFiles(vfsFiles);
  }, [vfsFiles]);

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

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_FILES_STORAGE_KEY, JSON.stringify(recentFiles));
    } catch {
      // Ignore storage errors
    }
  }, [recentFiles]);

  useEffect(() => {
    try {
      localStorage.setItem(WAVESHARE_STORAGE_KEY, JSON.stringify(mountedWaveshare));
    } catch {
      // Ignore storage errors
    }
  }, [mountedWaveshare]);

  const handleToggleWaveshare = (id: WaveshareComponentId) => {
    setMountedWaveshare((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveRecentSnippet = (snippet: {
    id: string;
    title: string;
    code: string;
    boardId: Esp32BoardId;
  }) => {
    const trimmed = snippet.code.trim();
    if (!trimmed) return;
    const entry: RecentLabSnippet = {
      id: snippet.id,
      title: snippet.title,
      code: snippet.code,
      boardId: snippet.boardId,
      updatedAt: new Date().toISOString(),
    };
    setRecentFiles((prev) => {
      const filtered = prev.filter(
        (item) => item.id !== snippet.id && item.code.trim() !== trimmed
      );
      return [entry, ...filtered].slice(0, 3);
    });
    setLabCode(snippet.code);
    setLabSnippetId(snippet.id);
    setLabSnippetTitle(snippet.title);
  };

  const handleClearRecentFiles = () => {
    setRecentFiles([]);
    setLabCode(null);
    setLabSnippetId(null);
    setLabSnippetTitle(null);
  };

  const handleMarkCompleted = (lessonId: string) => {
    const timestamp = new Date().toISOString();
    setCompletedRecords((prev) => {
      const filtered = prev.filter((r) => r.lessonId !== lessonId);
      return [...filtered, { lessonId, completedAt: timestamp }];
    });
    const lesson = LESSONS.find((l) => l.id === lessonId);
    showSnackbar({
      message: lesson ? `Completed ${lesson.title}` : 'Lesson progress saved',
      tone: 'success',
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
    setLabSnippetId(null);
    setLabSnippetTitle(null);
    setLabAutoRun(true);
    setActiveEditorCode(code);
    setLabRunKey((k) => k + 1);
    setActiveTab('lab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResumeRecentFile = (snippet: RecentLabSnippet) => {
    setSelectedBoardId(snippet.boardId);
    setLabCode(snippet.code);
    setLabSnippetId(snippet.id);
    setLabSnippetTitle(snippet.title);
    setLabAutoRun(false);
    setActiveEditorCode(snippet.code);
    setLabRunKey((k) => k + 1);
    setActiveTab('lab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSyntaxEntry = (entryId: string) => {
    setRequestedSyntaxEntry((prev) => ({ id: entryId, key: (prev?.key ?? 0) + 1 }));
    setActiveTab('syntax');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const completedIds = completedRecords.map((r) => r.lessonId);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-md-surface text-md-on-surface transition-colors">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        themeMode={themeMode}
        themePalette={themePalette}
        onChangeThemeMode={setThemeMode}
        onChangeThemePalette={setThemePalette}
        onOpenTutor={() => setIsTutorOpen(true)}
      />

      <main className="flex-1 w-full min-w-0 pb-safe lg:pb-0">
        <div className={activeTab === 'studio3d' ? 'pb-16 lg:pb-0' : 'pb-24 lg:pb-8'}>
          {activeTab === 'dashboard' && (
            <DashboardView
              completedRecords={completedRecords}
              recentFiles={recentFiles}
              onOpenLesson={handleOpenLesson}
              onResetProgress={handleResetProgress}
              onOpenLab={() => setActiveTab('lab')}
              onResumeRecentFile={handleResumeRecentFile}
              onClearRecentFiles={handleClearRecentFiles}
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
              mountedWaveshare={mountedWaveshare}
              onToggleWaveshare={handleToggleWaveshare}
              vfsFiles={vfsFiles}
              onUpsertVfsFile={(path, content, append) =>
                setVfsFiles((prev) => upsertVfsFile(prev, path, content, append))
              }
              onDeleteVfsFile={(path) =>
                setVfsFiles((prev) => deleteVfsFile(prev, path))
              }
              onOpenSyntaxEntry={handleOpenSyntaxEntry}
            />
          )}
          {activeTab === 'syntax' && (
            <SyntaxView
              onTryInLab={handleOpenInLab}
              requestedEntry={requestedSyntaxEntry}
            />
          )}
          {activeTab === 'projects' && (
            <ProjectsView
              selectedBoardId={selectedBoardId}
              onSelectBoard={setSelectedBoardId}
              onOpenInLab={handleOpenInLab}
              recentFiles={recentFiles}
              onResumeRecentFile={handleResumeRecentFile}
            />
          )}
          {activeTab === 'lab' && (
            <LabView
              externalCode={labCode}
              externalRunKey={labRunKey}
              externalAutoRun={labAutoRun}
              externalSnippetId={labSnippetId}
              externalSnippetTitle={labSnippetTitle}
              selectedBoardId={selectedBoardId}
              onSelectBoard={setSelectedBoardId}
              sharedEspState={sharedEspState}
              onChangeSharedEspState={setSharedEspState}
              sharedInputs={sharedInputs}
              onChangeSharedInputs={setSharedInputs}
              onActiveCodeChange={setActiveEditorCode}
              onSaveRecentSnippet={handleSaveRecentSnippet}
              mountedWaveshare={mountedWaveshare}
              onToggleWaveshare={handleToggleWaveshare}
              onOpen3DWorkbench={() => setActiveTab('studio3d')}
              vfsFiles={vfsFiles}
              onUpsertVfsFile={(path, content, append) =>
                setVfsFiles((prev) => upsertVfsFile(prev, path, content, append))
              }
              onDeleteVfsFile={(path) =>
                setVfsFiles((prev) => deleteVfsFile(prev, path))
              }
              onOpenSyntaxEntry={handleOpenSyntaxEntry}
            />
          )}
          {activeTab === 'studio3d' && (
            <ThreeWorkbenchView
              boardSpec={activeBoardSpec}
              selectedBoardId={selectedBoardId}
              onSelectBoard={setSelectedBoardId}
              espState={sharedEspState}
              onChangeEspState={setSharedEspState}
              inputs={sharedInputs}
              onChangeInputs={setSharedInputs}
              mountedWaveshare={mountedWaveshare}
              onToggleWaveshare={handleToggleWaveshare}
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
        </div>
      </main>

      {/* Fixed Mobile Material 3 NavigationBar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-md-surface-container border-t border-md-outline-variant/35 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {MOBILE_BOTTOM_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-current={active ? 'page' : undefined}
                className="m3-pressable flex flex-col items-center justify-center min-h-[48px] py-1 focus-visible:outline-none"
              >
                <span
                  className={`w-16 h-8 rounded-full flex items-center justify-center transition-all duration-200 ${
                    active
                      ? 'bg-md-secondary-container text-md-on-secondary-container'
                      : 'text-md-on-surface-variant'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                </span>
                <span
                  className={`text-[11px] mt-0.5 leading-tight tracking-[0.01em] whitespace-nowrap ${
                    active
                      ? 'font-semibold text-md-on-surface'
                      : 'font-medium text-md-on-surface-variant'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <GeminiChatDrawer
        isOpen={isTutorOpen}
        onClose={() => setIsTutorOpen(false)}
        boardSpec={activeBoardSpec}
        currentLabCode={activeEditorCode}
        onLoadCodeInLab={handleOpenInLab}
      />

      <OfflineIndicator />
      <SnackbarHost />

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
