import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  Play,
  Square,
  RotateCcw,
  Download,
  Upload,
  Check,
  Terminal,
  Cpu,
  Cable,
  Bug,
  Box,
  Layers,
  FileCode2,
  HardDrive,
  Gauge,
  AlertCircle,
  AlertTriangle,
  Code2,
  Plus,
  X,
  Activity,
  FolderOpen,
  Globe,
  Volume2,
  VolumeX,
  Usb,
  LayoutTemplate,
  Maximize2,
  Minimize2,
  Columns2,
} from 'lucide-react';
import { showSnackbar } from '../utils/snackbar';
import { LAB_TEMPLATES } from '../data/labTemplates';
import {
  CODE_SNIPPETS,
  buildCodeWithSnippet,
  type CodeSnippetItem,
  type SnippetCategory,
} from '../data/codeSnippets';
import { getBoardById } from '../data/esp32Boards';
import { DEFAULT_MOUNTED_WAVESHARE } from '../data/waveshareComponents';
import { lintMicroPythonCode } from '../engine/micropythonLinter';
import {
  createInitialEsp32State,
  createInitialHardwareInputs,
  MicroPythonEngine,
  type DebugResumeAction,
} from '../engine/micropythonInterpreter';
import {
  deleteVfsFile,
  loadVfsFiles,
  normalizeVfsPath,
  saveVfsFiles,
  upsertVfsFile,
} from '../engine/virtualFs';
import { pwmBuzzerSynth } from '../utils/pwmAudio';
import {
  Esp32WebSerialClient,
  isWebSerialSupported,
} from '../utils/webSerial';
import type {
  DebugPauseState,
  Esp32BoardId,
  Esp32State,
  HardwareInputs,
  LogicSample,
  SerialLine,
  VfsFile,
  WaveshareComponentId,
} from '../types/micropython';
import { CodeEditor } from './CodeEditor';
import { SerialRepl } from './SerialRepl';
import { Esp32Board } from './Esp32Board';
import { VirtualPeripheralPanel } from './VirtualPeripheralPanel';
import { BoardSelector } from './BoardSelector';
import { SerialMonitorOverlay } from './SerialMonitorOverlay';
import { WiringGuidePanel } from './WiringGuidePanel';
import { StepDebuggerPanel } from './StepDebuggerPanel';
import { DiagnosticPanel } from './DiagnosticPanel';
import { LogicAnalyzerPanel } from './LogicAnalyzerPanel';
import { FileBrowserPanel } from './FileBrowserPanel';
import { NetworkSimPanel } from './NetworkSimPanel';
import { LcdUiBuilderModal } from './LcdUiBuilderModal';

interface LabViewProps {
  externalCode: string | null;
  externalRunKey: number;
  externalAutoRun?: boolean;
  externalSnippetId?: string | null;
  externalSnippetTitle?: string | null;
  selectedBoardId: Esp32BoardId;
  onSelectBoard: (id: Esp32BoardId) => void;
  sharedEspState?: Esp32State;
  onChangeSharedEspState?: Dispatch<SetStateAction<Esp32State>>;
  sharedInputs?: HardwareInputs;
  onChangeSharedInputs?: Dispatch<SetStateAction<HardwareInputs>>;
  onActiveCodeChange?: (code: string) => void;
  onSaveRecentSnippet?: (snippet: {
    id: string;
    title: string;
    code: string;
    boardId: Esp32BoardId;
  }) => void;
  mountedWaveshare?: WaveshareComponentId[];
  onToggleWaveshare?: (id: WaveshareComponentId) => void;
  onOpen3DWorkbench?: () => void;
  vfsFiles?: VfsFile[];
  onUpsertVfsFile?: (path: string, content: string, append?: boolean) => void;
  onDeleteVfsFile?: (path: string) => void;
  onOpenSyntaxEntry?: (entryId: string) => void;
}

function inferSnippetTitle(code: string, fallbackTitle?: string | null): string {
  const firstComment = code
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith('#') && line.replace(/^#+\s*/, '').trim().length > 2);
  if (firstComment) {
    const cleaned = firstComment.replace(/^#+\s*/, '').trim();
    return cleaned.length > 42 ? `${cleaned.slice(0, 39)}...` : cleaned;
  }
  if (fallbackTitle && fallbackTitle.trim()) return fallbackTitle.trim();
  if (/waveshare_epd|EPD_1in54/i.test(code)) return 'Waveshare e-Paper Script';
  if (/\bRLCD\s*\(/i.test(code)) return 'Waveshare 4.2" RLCD Script';
  if (/\bQSPI_LCD\s*\(/i.test(code)) return 'Waveshare QSPI LCD Script';
  if (/\bRGB_LCD\s*\(/i.test(code)) return 'Waveshare RGB565 LCD Script';
  if (/\bMIPI_LCD\s*\(/i.test(code)) return 'Waveshare MIPI-DSI LCD Script';
  if (/\bSPI_LCD\s*\(|waveshare_lcd|st7789/i.test(code)) return 'Waveshare SPI LCD Script';
  if (/BME280|bme280/i.test(code)) return 'Waveshare BME280 Script';
  if (/\bRelay\s*\(/i.test(code)) return 'Waveshare Relay Script';
  if (/\bServo\s*\(/i.test(code)) return 'Waveshare Servo Script';
  if (/SSD1306/i.test(code)) return 'OLED Display Script';
  if (/NeoPixel/i.test(code)) return 'NeoPixel Strip Script';
  if (/\bPWM\b/.test(code)) return 'PWM Signal Script';
  if (/\bADC\b/.test(code)) return 'Analog ADC Reader';
  if (/WLAN/i.test(code)) return 'Wi-Fi Station Script';
  if (/\bPin\b/.test(code)) return 'GPIO Hardware Script';
  return 'ESP32 MicroPython Script';
}

function nowTimeLabel(): string {
  return new Date().toTimeString().slice(0, 8);
}

interface CodeStats {
  totalLines: number;
  activeLines: number;
  byteSize: number;
  estimatedMemoryKb: number;
  sramPct: number;
  moduleCount: number;
}

function estimateCodeStats(source: string, sramKb: number): CodeStats {
  const lines = source.length === 0 ? [] : source.split('\n');
  const totalLines = lines.length;
  const activeLines = lines.filter((line) => {
    const trimmed = line.trim();
    return trimmed.length > 0 && !trimmed.startsWith('#');
  }).length;
  const byteSize = new TextEncoder().encode(source).length;

  const importMatches = source.match(/^\s*(?:from\s+[\w.]+\s+import|import\s+[\w.,\s]+)/gm) ?? [];
  const moduleCount = importMatches.length;

  let driverKb = 0;
  if (/\b(?:network|WLAN)\b/.test(source)) driverKb += 28.0;
  if (/\b(?:waveshare_epd|epd1in54|EPD_1in54_V2)\b/i.test(source)) driverKb += 6.2;
  if (/\b(?:RGB_LCD|MIPI_LCD|rgb_lcd|mipi_dsi)\b/i.test(source)) driverKb += 42.0;
  if (/\b(?:waveshare_lcd|RLCD|SPI_LCD|QSPI_LCD|st7789|qspi_lcd)\b/i.test(source)) driverKb += 18.5;
  if (/\b(?:bme280|BME280)\b/i.test(source)) driverKb += 1.1;
  if (/\b(?:ssd1306|SSD1306)\b/i.test(source)) driverKb += 1.5;
  if (/\b(?:neopixel|NeoPixel)\b/i.test(source)) driverKb += 0.8;
  if (/\b(?:dht|DHT11|DHT22)\b/i.test(source)) driverKb += 0.4;
  if (/\b(?:I2C|SoftI2C|SPI)\b/.test(source)) driverKb += 0.6;
  if (/\b(?:uasyncio|asyncio)\b/.test(source)) driverKb += 3.2;
  if (/\b(?:ujson|json)\b/.test(source)) driverKb += 1.4;

  const peripheralInstances = source.match(/\b(?:Pin|PWM|ADC)\s*\(/g) ?? [];
  driverKb += peripheralInstances.length * 0.25;

  const blockNodes = (source.match(/^\s*(?:for|while|def|class)\b/gm) ?? []).length;
  const bytecodeKb = (byteSize * 1.6 + activeLines * 32 + blockNodes * 96) / 1024;

  const estimatedMemoryKb =
    source.trim().length === 0 ? 4.0 : 4.5 + bytecodeKb + driverKb + moduleCount * 0.45;
  const sramPct = sramKb > 0 ? Math.min(100, (estimatedMemoryKb / sramKb) * 100) : 0;

  return {
    totalLines,
    activeLines,
    byteSize,
    estimatedMemoryKb,
    sramPct,
    moduleCount,
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function LabView({
  externalCode,
  externalRunKey,
  externalAutoRun = true,
  externalSnippetId,
  externalSnippetTitle,
  selectedBoardId,
  onSelectBoard,
  sharedEspState,
  onChangeSharedEspState,
  sharedInputs,
  onChangeSharedInputs,
  onActiveCodeChange,
  onSaveRecentSnippet,
  mountedWaveshare = DEFAULT_MOUNTED_WAVESHARE,
  onToggleWaveshare,
  onOpen3DWorkbench,
  vfsFiles: propVfsFiles,
  onUpsertVfsFile: propUpsertVfsFile,
  onDeleteVfsFile: propDeleteVfsFile,
  onOpenSyntaxEntry,
}: LabViewProps) {
  const boardSpec = useMemo(() => getBoardById(selectedBoardId), [selectedBoardId]);

  const [localVfsFiles, setLocalVfsFiles] = useState<VfsFile[]>(loadVfsFiles);
  useEffect(() => {
    if (!propVfsFiles) {
      saveVfsFiles(localVfsFiles);
    }
  }, [localVfsFiles, propVfsFiles]);

  const vfsFiles = propVfsFiles ?? localVfsFiles;
  const vfsFilesRef = useRef<VfsFile[]>(vfsFiles);
  vfsFilesRef.current = vfsFiles;

  const upsertVfs = (path: string, content: string, append = false) => {
    if (propUpsertVfsFile) {
      propUpsertVfsFile(path, content, append);
    } else {
      setLocalVfsFiles((prev) => upsertVfsFile(prev, path, content, append));
    }
  };
  const deleteVfs = (path: string) => {
    if (propDeleteVfsFile) {
      propDeleteVfsFile(path);
    } else {
      setLocalVfsFiles((prev) => deleteVfsFile(prev, path));
    }
  };

  const initialMatchedTpl = useMemo(
    () =>
      externalCode
        ? LAB_TEMPLATES.find((t) => t.code.trim() === externalCode.trim())
        : LAB_TEMPLATES[0],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [selectedTplId, setSelectedTplId] = useState<string>(
    initialMatchedTpl ? initialMatchedTpl.id : 'custom'
  );
  const [code, setCode] = useState<string>(externalCode ?? LAB_TEMPLATES[0].code);
  const [activeWorkspaceFile, setActiveWorkspaceFile] = useState<string>('main.py');
  const [isAddingModuleFile, setIsAddingModuleFile] = useState(false);
  const [newModuleName, setNewModuleName] = useState('');
  const pyImportInputRef = useRef<HTMLInputElement>(null);

  const [localEspState, setLocalEspState] = useState<Esp32State>(() => createInitialEsp32State());
  const espState = sharedEspState ?? localEspState;
  const setEspState = onChangeSharedEspState ?? setLocalEspState;

  const [localInputs, setLocalInputs] = useState<HardwareInputs>(() =>
    createInitialHardwareInputs()
  );
  const inputs = sharedInputs ?? localInputs;
  const setInputs = onChangeSharedInputs ?? setLocalInputs;
  const inputsRef = useRef<HardwareInputs>(inputs);
  inputsRef.current = inputs;

  const sessionSnippetIdRef = useRef<string>(
    externalSnippetId ?? (initialMatchedTpl ? `tpl-${initialMatchedTpl.id}` : 'custom-scratch')
  );
  const sessionSnippetTitleRef = useRef<string>(
    externalSnippetTitle ?? initialMatchedTpl?.title ?? inferSnippetTitle(externalCode ?? LAB_TEMPLATES[0].code)
  );
  const dirtySnippetRef = useRef<boolean>(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestCodeRef = useRef<string>(code);
  latestCodeRef.current = code;
  const latestBoardRef = useRef<Esp32BoardId>(selectedBoardId);
  latestBoardRef.current = selectedBoardId;
  const onSaveRecentSnippetRef = useRef(onSaveRecentSnippet);
  onSaveRecentSnippetRef.current = onSaveRecentSnippet;

  const flushRecentSave = (overrideCode?: string, overrideId?: string, overrideTitle?: string) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const snippetCode = overrideCode ?? latestCodeRef.current;
    if (!snippetCode.trim()) return;
    dirtySnippetRef.current = false;
    onSaveRecentSnippetRef.current?.({
      id: overrideId ?? sessionSnippetIdRef.current,
      title: overrideTitle ?? sessionSnippetTitleRef.current,
      code: snippetCode,
      boardId: latestBoardRef.current,
    });
  };

  useEffect(() => {
    onActiveCodeChange?.(code);
  }, [code, onActiveCodeChange]);

  const [serialLines, setSerialLines] = useState<SerialLine[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [hasExecuted, setHasExecuted] = useState(false);
  const [isMonitorOpen, setIsMonitorOpen] = useState(false);
  const [isSerialConnected, setIsSerialConnected] = useState(true);
  const [baudRate, setBaudRate] = useState(115200);
  const [rightPane, setRightPane] = useState<
    'hardware' | 'wiring' | 'analyzer' | 'files' | 'net'
  >('hardware');
  const [breakpoints, setBreakpoints] = useState<Set<number>>(() => new Set());
  const breakpointsRef = useRef<Set<number>>(breakpoints);
  breakpointsRef.current = breakpoints;

  const [isDebuggerOpen, setIsDebuggerOpen] = useState(false);
  const [isDebugging, setIsDebugging] = useState(false);
  const [pauseState, setPauseState] = useState<DebugPauseState | null>(null);
  const [exportedPy, setExportedPy] = useState(false);
  const [isSnippetsOpen, setIsSnippetsOpen] = useState(false);
  const [snippetCategory, setSnippetCategory] = useState<'All' | SnippetCategory>('All');
  const [snippetSearch, setSnippetSearch] = useState('');
  const [externalCaret, setExternalCaret] = useState<{ pos: number; key: number } | null>(null);
  const editorCursorRef = useRef<number | null>(null);
  const debugResumeRef = useRef<((action: DebugResumeAction) => void) | null>(null);

  // Mobile Lab mode, Fullscreen Focus, Draggable Split & Live GPIO Link
  const [mobilePane, setMobilePane] = useState<'code' | 'split' | 'board'>('split');
  const [focusMode, setFocusMode] = useState<'none' | 'code' | 'hardware'>('none');
  const [splitPct, setSplitPct] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('micropy_lab_split_pct_v1'));
      if (Number.isFinite(saved) && saved >= 32 && saved <= 68) return saved;
    } catch {
      // Ignore storage errors
    }
    return 50;
  });
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const [cursorPins, setCursorPins] = useState<number[]>([]);
  const [selectedLinkedPin, setSelectedLinkedPin] = useState<number | null>(null);
  const [externalJumpPin, setExternalJumpPin] = useState<{ pin: number; key: number } | null>(null);

  // Audio PWM buzzer state
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => pwmBuzzerSynth.isMuted());

  // Live Logic Analyzer state
  const [logicSamples, setLogicSamples] = useState<LogicSample[]>([]);
  const [logicPaused, setLogicPaused] = useState(false);
  const logicPausedRef = useRef(logicPaused);
  logicPausedRef.current = logicPaused;
  const logicStartTimeRef = useRef<number>(Date.now());

  // MQTT incoming queue & Visual UI Builder
  const mqttInboxRef = useRef<Array<{ topic: string; payload: string }>>([]);
  const [isUiBuilderOpen, setIsUiBuilderOpen] = useState(false);

  // WebSerial real hardware connection
  const webSerialRef = useRef<Esp32WebSerialClient>(new Esp32WebSerialClient());
  const [hwConnected, setHwConnected] = useState(false);
  const [hwPortLabel, setHwPortLabel] = useState('');
  const [isFlashingHw, setIsFlashingHw] = useState(false);
  const hwSupported = useMemo(() => isWebSerialSupported(), []);

  useEffect(() => {
    try {
      localStorage.setItem('micropy_lab_split_pct_v1', String(Math.round(splitPct)));
    } catch {
      // Ignore storage errors
    }
  }, [splitPct]);

  useEffect(() => {
    if (focusMode === 'none') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusMode('none');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusMode]);

  useEffect(() => {
    if (!isDraggingSplit) return;
    const handleMove = (e: PointerEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(32, Math.min(68, pct)));
    };
    const handleUp = () => setIsDraggingSplit(false);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [isDraggingSplit]);

  const stopFlagRef = useRef(false);
  const engineRef = useRef<MicroPythonEngine | null>(null);
  const latestStateRef = useRef<Esp32State>(espState);
  latestStateRef.current = espState;

  const captureLogicSnapshot = (snapshotState: Esp32State) => {
    if (logicPausedRef.current) return;
    const pinsCopy: LogicSample['pins'] = {};
    for (const [k, st] of Object.entries(snapshotState.pins)) {
      pinsCopy[Number(k)] = {
        value: st.value,
        mode: st.mode,
        duty: st.pwmDuty,
        freq: st.pwmFreq,
      };
    }
    const sample: LogicSample = {
      t: Date.now() - logicStartTimeRef.current,
      pins: pinsCopy,
      buzzerFreq: snapshotState.buzzer.active ? snapshotState.buzzer.freq : 0,
      encoderPos: inputsRef.current.encoder.position,
    };
    setLogicSamples((prev) => [...prev.slice(-119), sample]);
  };

  useEffect(() => {
    pwmBuzzerSynth.sync(espState.buzzer.active, espState.buzzer.freq, espState.buzzer.duty);
  }, [espState.buzzer.active, espState.buzzer.freq, espState.buzzer.duty]);

  useEffect(() => {
    if (!isRunning || logicPaused) return;
    const timer = window.setInterval(() => {
      captureLogicSnapshot(latestStateRef.current);
    }, 120);
    return () => window.clearInterval(timer);
  }, [isRunning, logicPaused]);

  useEffect(() => {
    return () => {
      if (dirtySnippetRef.current) {
        flushRecentSave();
      } else if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      stopFlagRef.current = true;
      debugResumeRef.current?.('stop');
      debugResumeRef.current = null;
      pwmBuzzerSynth.silence();
      void webSerialRef.current.disconnect();
    };
  }, []);

  const appendSerial = (type: SerialLine['type'], text: string) => {
    setSerialLines((prev) => [
      ...prev.slice(-160),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type,
        text,
        timestamp: nowTimeLabel(),
      },
    ]);
  };

  const executeCode = async (
    sourceCode: string,
    debugOptions?: { debugMode?: boolean; startPaused?: boolean }
  ) => {
    pwmBuzzerSynth.unlock();
    flushRecentSave(sourceCode);
    stopFlagRef.current = true;
    debugResumeRef.current?.('stop');
    debugResumeRef.current = null;
    await new Promise((r) => setTimeout(r, 60));

    const debugMode = Boolean(debugOptions?.debugMode);
    stopFlagRef.current = false;
    setIsRunning(true);
    setIsDebugging(debugMode);
    setPauseState(null);
    setHasExecuted(true);
    logicStartTimeRef.current = Date.now();
    setLogicSamples([]);

    const freshState = createInitialEsp32State();
    setEspState(freshState);
    latestStateRef.current = freshState;

    const customModuleNames = new Set(
      vfsFilesRef.current
        .filter((f) => f.path.endsWith('.py'))
        .map((f) => f.path.split('/').pop()?.replace(/\.py$/, '') ?? '')
        .filter(Boolean)
    );

    const preLintErrors = lintMicroPythonCode(
      sourceCode,
      boardSpec,
      customModuleNames
    ).filter((d) => d.severity === 'error');
    if (preLintErrors.length > 0) {
      appendSerial(
        'stderr',
        `Pre-run lint: ${preLintErrors.length} syntax ${preLintErrors.length === 1 ? 'error' : 'errors'} detected (L${preLintErrors[0].line}: ${preLintErrors[0].message}).`
      );
    }

    appendSerial(
      'system',
      debugMode
        ? `Starting Step Debugger on virtual ${boardSpec.name}...`
        : `Executing MicroPython script on virtual ${boardSpec.name}...`
    );

    const engine = new MicroPythonEngine({
      initialState: freshState,
      boardSpec,
      getInputs: () => inputsRef.current,
      onStateChange: (next) => {
        latestStateRef.current = next;
        setEspState(next);
        captureLogicSnapshot(next);
      },
      onPrint: (txt) => appendSerial('stdout', txt),
      shouldStop: () => stopFlagRef.current,
      startPaused: debugOptions?.startPaused,
      getBreakpoints: () => breakpointsRef.current,
      getVfsFiles: () => vfsFilesRef.current,
      onVfsWrite: upsertVfs,
      onVfsDelete: deleteVfs,
      consumeMqttInbox: () => {
        const items = [...mqttInboxRef.current];
        mqttInboxRef.current = [];
        return items;
      },
      onDebugPause: debugMode
        ? (snapshot) =>
            new Promise<DebugResumeAction>((resolve) => {
              setPauseState(snapshot);
              debugResumeRef.current = resolve;
            })
        : undefined,
      onDebugResume: debugMode
        ? () => {
            setPauseState(null);
            debugResumeRef.current = null;
          }
        : undefined,
    });
    engineRef.current = engine;

    try {
      await engine.runScript(sourceCode);
      appendSerial('system', debugMode ? 'Debug session finished.' : 'Script exited normally.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendSerial('stderr', msg);
    } finally {
      setIsRunning(false);
      setIsDebugging(false);
      setPauseState(null);
      debugResumeRef.current = null;
    }
  };

  useEffect(() => {
    if (externalCode !== null && externalRunKey > 0) {
      const matchedTpl = LAB_TEMPLATES.find((t) => t.code.trim() === externalCode.trim());
      const nextId =
        externalSnippetId ??
        (matchedTpl ? `tpl-${matchedTpl.id}` : `ext-${externalCode.trim().slice(0, 48)}`);
      const nextTitle =
        externalSnippetTitle ?? matchedTpl?.title ?? inferSnippetTitle(externalCode);
      sessionSnippetIdRef.current = nextId;
      sessionSnippetTitleRef.current = nextTitle;
      setActiveWorkspaceFile('main.py');
      setCode(externalCode);
      setSelectedTplId(matchedTpl ? matchedTpl.id : 'custom');
      flushRecentSave(externalCode, nextId, nextTitle);
      if (externalAutoRun) {
        void executeCode(externalCode);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalRunKey]);

  const handleStop = () => {
    stopFlagRef.current = true;
    pwmBuzzerSynth.silence();
    debugResumeRef.current?.('stop');
    debugResumeRef.current = null;
    setPauseState(null);
    setIsDebugging(false);
  };

  const handleStartDebug = () => {
    setIsDebuggerOpen(true);
    const hasBps = breakpointsRef.current.size > 0;
    void executeCode(code, { debugMode: true, startPaused: !hasBps });
  };

  const handleDebugStep = () => {
    debugResumeRef.current?.('step');
  };

  const handleDebugContinue = () => {
    debugResumeRef.current?.('continue');
  };

  const handleToggleBreakpoint = (lineNumber: number) => {
    setIsDebuggerOpen(true);
    setBreakpoints((prev) => {
      const next = new Set(prev);
      if (next.has(lineNumber)) {
        next.delete(lineNumber);
      } else {
        next.add(lineNumber);
      }
      return next;
    });
  };

  const handleResetBoard = () => {
    handleStop();
    const fresh = createInitialEsp32State();
    setEspState(fresh);
    latestStateRef.current = fresh;
    engineRef.current = null;
    setHasExecuted(false);
    appendSerial('system', `Hardware reset (${boardSpec.name}): GPIO, OLED, NeoPixels, and Wi-Fi cleared.`);
    showSnackbar({ message: `Reset virtual ${boardSpec.name} hardware`, tone: 'default' });
  };

  const handleSelectTemplate = (tplId: string) => {
    const tpl = LAB_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    handleStop();
    setBreakpoints(new Set());
    setActiveWorkspaceFile('main.py');
    setSelectedTplId(tpl.id);
    setCode(tpl.code);
    const nextId = `tpl-${tpl.id}`;
    sessionSnippetIdRef.current = nextId;
    sessionSnippetTitleRef.current = tpl.title;
    flushRecentSave(tpl.code, nextId, tpl.title);
  };

  const activeEditorValue = useMemo(() => {
    if (activeWorkspaceFile === 'main.py') return code;
    return vfsFiles.find((f) => f.path === activeWorkspaceFile)?.content ?? '';
  }, [activeWorkspaceFile, code, vfsFiles]);

  const workspacePyModules = useMemo(
    () =>
      vfsFiles
        .filter((f) => f.path.endsWith('.py'))
        .map((f) => f.path.split('/').pop()?.replace(/\.py$/, '') ?? '')
        .filter(Boolean),
    [vfsFiles]
  );

  const handleCodeEdit = (nextCode: string) => {
    if (activeWorkspaceFile !== 'main.py') {
      upsertVfs(activeWorkspaceFile, nextCode);
      return;
    }
    setCode(nextCode);
    const matchedTpl = LAB_TEMPLATES.find((t) => t.id === selectedTplId);
    if (matchedTpl && nextCode.trim() !== matchedTpl.code.trim()) {
      sessionSnippetTitleRef.current = inferSnippetTitle(nextCode, `${matchedTpl.title} (Edited)`);
    } else if (!matchedTpl) {
      sessionSnippetTitleRef.current = inferSnippetTitle(nextCode, sessionSnippetTitleRef.current);
    }
    dirtySnippetRef.current = true;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      flushRecentSave(nextCode);
    }, 350);
  };

  const handleImportPyFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const cleanName = file.name.trim();
    if (cleanName === 'main.py' || activeWorkspaceFile === 'main.py' && cleanName.endsWith('.py') && !vfsFiles.some((f) => f.path === `/flash/${cleanName}`)) {
      setActiveWorkspaceFile('main.py');
      setSelectedTplId('custom');
      handleCodeEdit(text);
      appendSerial('system', `Imported ${cleanName} into main.py (${text.length} bytes).`);
      showSnackbar({ message: `Imported ${cleanName} into main.py`, tone: 'success' });
    } else {
      const targetPath = normalizeVfsPath(`/flash/${cleanName.endsWith('.py') ? cleanName : `${cleanName}.py`}`);
      upsertVfs(targetPath, text);
      setActiveWorkspaceFile(targetPath);
      appendSerial('system', `Imported module ${targetPath} (${text.length} bytes).`);
      showSnackbar({ message: `Added module ${cleanName}`, tone: 'success' });
    }
    e.target.value = '';
  };

  const handleCreateModuleFile = () => {
    const cleaned = newModuleName
      .trim()
      .replace(/^\/?(flash\/)?/, '')
      .replace(/[^a-zA-Z0-9_.-]/g, '_');
    if (!cleaned) return;
    const withExt = cleaned.endsWith('.py') ? cleaned : `${cleaned}.py`;
    const fullPath = `/flash/${withExt}`;
    if (!vfsFiles.some((f) => f.path === fullPath)) {
      upsertVfs(
        fullPath,
        `# ${withExt} — MicroPython project module\n\ndef hello():\n    return "Hello from ${withExt}"\n`
      );
    }
    setActiveWorkspaceFile(fullPath);
    setNewModuleName('');
    setIsAddingModuleFile(false);
    appendSerial('system', `Created project file ${fullPath}`);
    showSnackbar({ message: `Created ${withExt}`, tone: 'success' });
  };

  const activeTemplate = LAB_TEMPLATES.find((t) => t.id === selectedTplId);
  const codeStats = useMemo(
    () => estimateCodeStats(activeEditorValue, boardSpec.sramKb),
    [activeEditorValue, boardSpec.sramKb]
  );
  const lintSummary = useMemo(() => {
    const items = lintMicroPythonCode(
      activeEditorValue,
      boardSpec,
      new Set(workspacePyModules)
    );
    return {
      errors: items.filter((d) => d.severity === 'error').length,
      warnings: items.filter((d) => d.severity === 'warning').length,
    };
  }, [activeEditorValue, boardSpec, workspacePyModules]);

  const exportFilename = useMemo(() => {
    const rawTitle =
      activeTemplate?.title ?? inferSnippetTitle(code, sessionSnippetTitleRef.current);
    const slug = rawTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    return `${slug || 'esp32_main'}.py`;
  }, [activeTemplate, code]);

  const handleInsertSnippet = (snippet: CodeSnippetItem) => {
    if (isRunning) return;
    const { nextCode, nextCursorPos } = buildCodeWithSnippet(
      code,
      snippet,
      boardSpec,
      editorCursorRef.current
    );
    setSelectedTplId('custom');
    handleCodeEdit(nextCode);
    setExternalCaret({ pos: nextCursorPos, key: Date.now() });
    appendSerial('system', `Inserted snippet: ${snippet.title} (${snippet.getPinsLabel(boardSpec)})`);
    showSnackbar({ message: `Inserted "${snippet.title}"`, tone: 'success' });
  };

  const filteredSnippets = useMemo(() => {
    const q = snippetSearch.trim().toLowerCase();
    return CODE_SNIPPETS.filter((s) => {
      if (snippetCategory !== 'All' && s.category !== snippetCategory) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [snippetCategory, snippetSearch]);

  const handleDownloadPy = () => {
    if (!code.trim()) return;
    const filename = exportFilename;
    const blob = new Blob([code], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setExportedPy(true);
    window.setTimeout(() => setExportedPy(false), 1800);
    appendSerial('system', `Exported editor code as ${filename} (${formatBytes(codeStats.byteSize)})`);
    showSnackbar({ message: `Exported ${filename}`, tone: 'success' });
  };

  const handleEvalRepl = async (cmd: string) => {
    if (hwConnected && webSerialRef.current.isConnected()) {
      appendSerial('repl-in', `[USB] >>> ${cmd}`);
      try {
        await webSerialRef.current.writeRaw(`${cmd}\r\n`);
      } catch (err) {
        appendSerial('stderr', err instanceof Error ? err.message : String(err));
      }
      return;
    }

    if (!isSerialConnected) {
      appendSerial('stderr', 'Serial port disconnected. Connect USB serial before sending REPL commands.');
      return;
    }
    appendSerial('repl-in', `>>> ${cmd}`);
    if (!engineRef.current) {
      engineRef.current = new MicroPythonEngine({
        initialState: latestStateRef.current,
        boardSpec,
        getInputs: () => inputsRef.current,
        onStateChange: (next) => {
          latestStateRef.current = next;
          setEspState(next);
          captureLogicSnapshot(next);
        },
        onPrint: (txt) => appendSerial('stdout', txt),
        shouldStop: () => false,
        getVfsFiles: () => vfsFilesRef.current,
        onVfsWrite: upsertVfs,
        onVfsDelete: deleteVfs,
        consumeMqttInbox: () => {
          const items = [...mqttInboxRef.current];
          mqttInboxRef.current = [];
          return items;
        },
      });
    }
    try {
      const out = await engineRef.current.evalReplLine(cmd);
      if (out !== null) appendSerial('repl-out', out);
    } catch (err) {
      appendSerial('stderr', err instanceof Error ? err.message : String(err));
    }
  };

  const emitBootBanner = () => {
    appendSerial('system', `ESP-ROM:${boardSpec.id} (${boardSpec.architecture}) · ${boardSpec.maxFreqMhz} MHz`);
    appendSerial('system', `rst:0x1 (POWERON_RESET), boot:0x8 (SPI_FAST_FLASH_BOOT)`);
    appendSerial('repl-out', `MicroPython v1.24.1 on ${boardSpec.name} (${boardSpec.sramKb} KB SRAM)`);
    appendSerial('system', 'Type "help()" for more information.');
  };

  const handleToggleSerialConnect = () => {
    if (isSerialConnected) {
      stopFlagRef.current = true;
      setIsSerialConnected(false);
      appendSerial('system', `Closed serial connection to ${boardSpec.name}.`);
    } else {
      setIsSerialConnected(true);
      appendSerial('system', `Opened ${boardSpec.usb} at ${baudRate} baud (8N1).`);
      emitBootBanner();
    }
  };

  const handleChangeBaudRate = (nextBaud: number) => {
    setBaudRate(nextBaud);
    appendSerial('system', `Serial UART baud rate set to ${nextBaud} bps.`);
  };

  const handleSoftResetFromMonitor = () => {
    if (hwConnected && webSerialRef.current.isConnected()) {
      void webSerialRef.current.sendSoftReset().catch((err) => {
        appendSerial('stderr', err instanceof Error ? err.message : String(err));
      });
      appendSerial('system', '[USB] Sent Ctrl-D soft reset to physical ESP32.');
      return;
    }
    handleResetBoard();
    appendSerial('system', 'MPY: soft reboot');
    emitBootBanner();
  };

  const handleInterruptFromMonitor = () => {
    if (hwConnected && webSerialRef.current.isConnected()) {
      void webSerialRef.current.sendCtrlC().catch((err) => {
        appendSerial('stderr', err instanceof Error ? err.message : String(err));
      });
      appendSerial('system', '[USB] Sent Ctrl-C interrupt to physical ESP32.');
      return;
    }
    if (!isRunning) return;
    handleStop();
    appendSerial('stderr', 'Traceback (most recent call last):');
    appendSerial('stderr', 'KeyboardInterrupt: interrupted via Ctrl-C');
  };

  const handleConnectRealHardware = async () => {
    try {
      const label = await webSerialRef.current.connect(
        baudRate,
        (line) => appendSerial('repl-out', `[USB] ${line}`),
        () => {
          setHwConnected(false);
          setHwPortLabel('');
          appendSerial('system', 'Physical ESP32 USB serial port disconnected.');
          showSnackbar({ message: 'USB ESP32 disconnected', tone: 'default' });
        }
      );
      setHwConnected(true);
      setHwPortLabel(label);
      appendSerial('system', `Connected physical board (${label}) at ${baudRate} baud.`);
      showSnackbar({ message: `Connected USB board (${label})`, tone: 'success' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect via WebSerial.';
      appendSerial('stderr', msg);
      showSnackbar({ message: msg, tone: 'error' });
    }
  };

  const handleDisconnectRealHardware = async () => {
    await webSerialRef.current.disconnect();
    setHwConnected(false);
    setHwPortLabel('');
    appendSerial('system', 'Disconnected physical ESP32 WebSerial port.');
    showSnackbar({ message: 'Disconnected USB port', tone: 'default' });
  };

  const handleFlashRealHardware = async () => {
    try {
      if (!webSerialRef.current.isConnected()) {
        await handleConnectRealHardware();
      }
      if (!webSerialRef.current.isConnected()) return;
      setIsFlashingHw(true);
      const targetName =
        activeWorkspaceFile === 'main.py'
          ? 'main.py'
          : activeWorkspaceFile.replace(/^\/flash\//, '');
      await webSerialRef.current.uploadScriptToBoard(targetName, activeEditorValue, true);
      appendSerial('system', `Flashed ${targetName} (${activeEditorValue.length} B) to ESP32 flash via paste-mode.`);
      showSnackbar({ message: `Flashed ${targetName} to physical ESP32`, tone: 'success' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebSerial upload failed.';
      appendSerial('stderr', msg);
      showSnackbar({ message: msg, tone: 'error' });
    } finally {
      setIsFlashingHw(false);
    }
  };

  const handleToggleAudioMute = () => {
    pwmBuzzerSynth.unlock();
    const nextMuted = !isAudioMuted;
    pwmBuzzerSynth.setMuted(nextMuted);
    setIsAudioMuted(nextMuted);
    if (!nextMuted && espState.buzzer.active) {
      pwmBuzzerSynth.sync(true, espState.buzzer.freq, espState.buzzer.duty);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Header & Board Target Selector */}
      <div className="space-y-4 pb-5 border-b border-md-outline-variant/50">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-md-on-surface-variant">
              <span>Interactive Sandbox</span>
              <span aria-hidden="true">·</span>
              <span>{boardSpec.name} ({boardSpec.maxFreqMhz} MHz)</span>
              <span aria-hidden="true">·</span>
              <span>Live Peripherals &amp; REPL</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-md-on-surface text-balance">
              ESP32 Interactive Code &amp; Hardware Lab
            </h1>
          </div>

          <BoardSelector
            selectedBoardId={selectedBoardId}
            onSelectBoard={onSelectBoard}
            variant="select"
          />
        </div>

        {/* Example Preset Filter Chips (Horizontal M3 Rail on mobile) */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar lg:flex-wrap items-center gap-2 -mx-4 px-4 lg:mx-0 lg:px-0 py-0.5">
          {LAB_TEMPLATES.map((tpl) => {
            const active = selectedTplId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl.id)}
                aria-pressed={active}
                className={`m3-pressable inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-md-secondary-container text-md-on-secondary-container'
                    : 'bg-md-surface-container-low text-md-on-surface-variant border border-md-outline-variant/60 hover:bg-md-surface-container hover:text-md-on-surface'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5" />}
                {tpl.title}
              </button>
            );
          })}
        </div>
      </div>

      {activeTemplate && (
        <p className="text-sm text-md-on-surface-variant">{activeTemplate.description}</p>
      )}

      {/* Mobile Lab Pane Switcher (Code | Split | Board) + Live Linked GPIO Chip */}
      <div className="lg:hidden flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Mobile Lab view mode"
          className="flex-1 grid grid-cols-3 p-1 bg-md-surface-container-high rounded-full"
        >
          {([
            { id: 'code', label: 'Code', icon: Code2 },
            { id: 'split', label: 'Split', icon: Columns2 },
            { id: 'board', label: 'Board', icon: Cpu },
          ] as const).map((mode) => {
            const Icon = mode.icon;
            const active = mobilePane === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobilePane(mode.id)}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-md-card text-md-on-surface m3-elev-1'
                    : 'text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-md-primary" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        {mobilePane === 'board' && (
          <button
            type="button"
            onClick={() => (isRunning ? handleStop() : void executeCode(code))}
            className={`m3-pressable inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-2xl text-xs font-semibold m3-elev-1 shrink-0 ${
              isRunning
                ? 'bg-md-error text-white'
                : 'bg-md-primary text-md-on-primary'
            }`}
          >
            {isRunning ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isRunning ? 'Stop' : 'Run'}</span>
          </button>
        )}
      </div>

      {/* Resizable Split / Focus Workbench */}
      <div
        ref={splitContainerRef}
        style={
          focusMode === 'none'
            ? ({
                '--lab-left-w': `calc(${splitPct}% - 8px)`,
                '--lab-right-w': `calc(${100 - splitPct}% - 8px)`,
              } as CSSProperties)
            : undefined
        }
        className={`flex flex-col lg:flex-row items-stretch gap-5 lg:gap-0 ${
          isDraggingSplit ? 'select-none' : ''
        }`}
      >
        <div
          id="lab-left-pane"
          className={`min-w-0 space-y-3 ${
            mobilePane === 'board' ? 'hidden lg:block' : 'block'
          } ${
            focusMode === 'hardware'
              ? 'lg:hidden'
              : focusMode === 'code'
                ? 'lg:w-full'
                : 'lg:w-[var(--lab-left-w)] lg:shrink-0 lg:pr-2'
          }`}
        >
          {/* Tier 1: Primary Run/Stop Extended M3 Pill + Core Tonal Icon Actions + Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {!isRunning ? (
                <>
                  <button
                    type="button"
                    onClick={() => void executeCode(code)}
                    title="Run main.py"
                    aria-label="Run Code"
                    className="m3-pressable inline-flex items-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-md-on-primary bg-md-primary hover:brightness-110 rounded-2xl m3-elev-1 transition-all whitespace-nowrap shrink-0"
                  >
                    <Play className="w-4 h-4" />
                    <span>Run</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStartDebug}
                    title="Step Debug"
                    aria-label="Start Step Debugger"
                    className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-secondary-container bg-md-secondary-container hover:brightness-95 rounded-full transition-all shrink-0"
                  >
                    <Bug className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleStop}
                  title="Stop Script"
                  aria-label="Stop Script"
                  className="m3-pressable inline-flex items-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-white bg-md-error hover:brightness-110 rounded-2xl m3-elev-1 transition-all whitespace-nowrap shrink-0"
                >
                  <Square className="w-4 h-4" />
                  <span>Stop</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleResetBoard}
                title="Reset Board"
                aria-label="Reset Board"
                className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface-variant bg-md-surface-container hover:bg-md-surface-container-high hover:text-md-on-surface rounded-full transition-colors shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleToggleAudioMute}
                title={isAudioMuted ? 'Unmute PWM Piezo Audio' : 'Mute PWM Piezo Audio'}
                aria-label={isAudioMuted ? 'Unmute PWM Piezo Audio' : 'Mute PWM Piezo Audio'}
                className={`m3-pressable inline-flex items-center justify-center gap-1 min-w-[40px] min-h-[40px] px-2.5 rounded-full text-xs font-mono transition-colors shrink-0 ${
                  !isAudioMuted && espState.buzzer.active
                    ? 'bg-teal-600 text-white'
                    : 'bg-md-surface-container text-md-on-surface-variant hover:bg-md-surface-container-high hover:text-md-on-surface'
                }`}
              >
                {isAudioMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4 text-md-primary" />
                )}
                {espState.buzzer.active && !isAudioMuted && (
                  <span className="text-[11px] font-semibold">{espState.buzzer.freq}Hz</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsDebuggerOpen((v) => !v)}
                aria-pressed={isDebuggerOpen}
                title="Toggle Debugger Panel"
                aria-label="Toggle Debugger Panel"
                className={`m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full transition-colors shrink-0 ${
                  isDebuggerOpen
                    ? 'bg-md-secondary-container text-md-on-secondary-container'
                    : 'bg-md-surface-container text-md-on-surface-variant hover:bg-md-surface-container-high hover:text-md-on-surface'
                }`}
              >
                <Layers className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsMonitorOpen(true)}
                title="Serial Monitor"
                aria-label="Open Serial Monitor"
                className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface-variant bg-md-surface-container hover:bg-md-surface-container-high hover:text-md-on-surface rounded-full transition-colors shrink-0"
              >
                <Terminal className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {lintSummary.errors > 0 ? (
                <span
                  title={`${lintSummary.errors} syntax error${lintSummary.errors === 1 ? '' : 's'} detected`}
                  className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-md-error tabular-nums"
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{lintSummary.errors} ERR</span>
                </span>
              ) : lintSummary.warnings > 0 ? (
                <span
                  title={`${lintSummary.warnings} lint warning${lintSummary.warnings === 1 ? '' : 's'} detected`}
                  className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{lintSummary.warnings} WARN</span>
                </span>
              ) : null}

              <span className="text-[11px] font-mono text-md-on-surface-variant tabular-nums">
                {pauseState
                  ? `PAUSED L${pauseState.lineNumber}`
                  : isDebugging
                    ? 'DEBUG'
                    : isRunning
                      ? 'RUNNING'
                      : 'IDLE'}
              </span>
            </div>
          </div>

          {/* Tier 2: Horizontal Scrollable Utility Assist Chips */}
          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 py-0.5">
            <button
              type="button"
              onClick={() => setIsSnippetsOpen((v) => !v)}
              aria-expanded={isSnippetsOpen}
              title="Code Snippets Library"
              aria-label="Toggle Code Snippets Library"
              className={`m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                isSnippetsOpen
                  ? 'bg-md-secondary-container text-md-on-secondary-container'
                  : 'bg-md-surface-container-low text-md-on-surface hover:bg-md-surface-container'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 text-md-primary" />
              <span>Snippets</span>
            </button>

            <button
              type="button"
              onClick={() => setIsUiBuilderOpen(true)}
              title="Visual Waveshare LCD UI Builder"
              aria-label="Open Visual Waveshare LCD UI Builder"
              className="m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl bg-md-surface-container-low text-md-on-surface hover:bg-md-surface-container transition-colors whitespace-nowrap shrink-0"
            >
              <LayoutTemplate className="w-3.5 h-3.5 text-[#0B4EA2] dark:text-sky-400" />
              <span>UI Builder</span>
            </button>

            <button
              type="button"
              onClick={() => pyImportInputRef.current?.click()}
              disabled={isRunning}
              title="Import .py file from device"
              aria-label="Import .py file from device"
              className="m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-md-on-surface bg-md-surface-container-low hover:bg-md-surface-container disabled:opacity-45 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-md-primary" />
              <span>Import .py</span>
            </button>
            <input
              ref={pyImportInputRef}
              type="file"
              accept=".py,text/x-python"
              onChange={(e) => void handleImportPyFile(e)}
              className="hidden"
            />

            <button
              type="button"
              onClick={handleDownloadPy}
              disabled={!activeEditorValue.trim()}
              title={`Export editor code as ${exportFilename}`}
              aria-label={`Export editor code as ${exportFilename}`}
              className="m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-md-on-surface bg-md-surface-container-low hover:bg-md-surface-container disabled:opacity-45 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              {exportedPy ? (
                <>
                  <Check className="w-3.5 h-3.5 text-md-primary" />
                  <span>Saved .py</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-md-primary" />
                  <span>Export .py</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleFlashRealHardware()}
              disabled={isFlashingHw}
              title={
                hwSupported
                  ? 'Connect & flash active script to real ESP32 via WebSerial USB'
                  : 'WebSerial requires Chrome/Edge over HTTPS or USB OTG'
              }
              aria-label="Flash active script to real ESP32 via WebSerial"
              className={`m3-pressable inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                hwConnected
                  ? 'bg-emerald-600 text-white'
                  : 'bg-md-surface-container-low text-md-on-surface hover:bg-md-surface-container'
              }`}
            >
              <Usb className="w-3.5 h-3.5" />
              <span>{isFlashingHw ? 'Flashing...' : hwConnected ? 'Flash USB' : 'USB Flash'}</span>
            </button>

            <button
              type="button"
              onClick={() => setFocusMode((m) => (m === 'code' ? 'none' : 'code'))}
              title={focusMode === 'code' ? 'Exit Code Focus Mode (Esc)' : 'Fullscreen Code Focus'}
              aria-label={focusMode === 'code' ? 'Exit Code Focus Mode' : 'Fullscreen Code Focus'}
              aria-pressed={focusMode === 'code'}
              className={`hidden lg:inline-flex m3-pressable items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                focusMode === 'code'
                  ? 'bg-md-secondary-container text-md-on-secondary-container'
                  : 'bg-md-surface-container-low text-md-on-surface hover:bg-md-surface-container'
              }`}
            >
              {focusMode === 'code' ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-md-primary" />
                  <span>Exit Focus</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-md-primary" />
                  <span>Focus Code</span>
                </>
              )}
            </button>
          </div>

          {/* Code Snippets Library Drawer */}
          {isSnippetsOpen && (
            <section
              aria-label="MicroPython Code Snippets Library"
              className="bg-md-card rounded-[24px] border border-md-outline-variant/50 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Code2 className="w-4 h-4 text-md-primary shrink-0" />
                  <h2 className="font-display text-sm font-semibold text-md-on-surface truncate">
                    Code Snippets
                  </h2>
                  <span className="text-[11px] font-mono text-md-on-surface-variant shrink-0">
                    ({boardSpec.name})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSnippetsOpen(false)}
                  title="Close Code Snippets"
                  aria-label="Close Code Snippets"
                  className="m3-pressable inline-flex items-center justify-center w-9 h-9 rounded-full text-md-on-surface-variant hover:text-md-on-surface hover:bg-md-surface-container transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
                <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1">
                  {(['All', 'GPIO & PWM', 'Buses & Sensors', 'Displays & Net', 'Waveshare'] as const).map(
                    (cat) => {
                      const active = snippetCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSnippetCategory(cat)}
                          className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-md-secondary-container text-md-on-secondary-container'
                              : 'bg-md-surface-container-low text-md-on-surface-variant hover:text-md-on-surface'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    }
                  )}
                </div>

                <input
                  type="text"
                  value={snippetSearch}
                  onChange={(e) => setSnippetSearch(e.target.value)}
                  placeholder="Filter snippets..."
                  aria-label="Filter code snippets"
                  className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-md-surface-container-high text-xs text-md-on-surface placeholder:text-md-on-surface-variant focus:outline-none focus:ring-2 focus:ring-md-primary sm:w-44"
                />
              </div>

              {filteredSnippets.length === 0 ? (
                <div className="py-4 text-center text-xs text-md-on-surface-variant">
                  No snippets match "{snippetSearch.trim()}".
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-0.5">
                  {filteredSnippets.map((snip) => {
                    const wifiDisabled = Boolean(snip.requiresWifi && !boardSpec.wifi);
                    return (
                      <div
                        key={snip.id}
                        className="bg-md-surface-container-low rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 min-w-0"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-md-on-surface truncate">
                              {snip.title}
                            </span>
                            <span className="text-[10px] font-mono text-md-primary shrink-0">
                              {snip.getPinsLabel(boardSpec)}
                            </span>
                          </div>
                          <p className="text-[11px] text-md-on-surface-variant truncate">
                            {wifiDisabled
                              ? `${boardSpec.name} has no Wi-Fi radio`
                              : snip.summary}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleInsertSnippet(snip)}
                          disabled={isRunning}
                          title={`Insert ${snip.title} at cursor`}
                          aria-label={`Insert ${snip.title} snippet`}
                          className="m3-pressable inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-full bg-md-primary text-md-on-primary hover:brightness-110 disabled:opacity-40 transition-all shrink-0"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Multi-file MicroPython Project Workspace Strip */}
          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 px-0.5">
            <button
              type="button"
              onClick={() => setActiveWorkspaceFile('main.py')}
              className={`min-h-[34px] px-3 py-1 rounded-xl font-mono text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeWorkspaceFile === 'main.py'
                  ? 'bg-md-primary text-md-on-primary'
                  : 'bg-md-surface-container-low text-md-on-surface-variant hover:text-md-on-surface'
              }`}
            >
              main.py
            </button>
            {vfsFiles
              .filter((f) => f.storage === 'flash' && f.path.endsWith('.py'))
              .map((file) => {
                const shortName = file.path.replace(/^\/flash\//, '');
                const active = activeWorkspaceFile === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setActiveWorkspaceFile(file.path)}
                    className={`min-h-[34px] px-3 py-1 rounded-xl font-mono text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-md-secondary-container text-md-on-secondary-container'
                        : 'bg-md-surface-container-low text-md-on-surface-variant hover:text-md-on-surface'
                    }`}
                  >
                    {shortName}
                  </button>
                );
              })}

            {isAddingModuleFile ? (
              <div className="inline-flex items-center gap-1 shrink-0">
                <input
                  type="text"
                  value={newModuleName}
                  onChange={(e) => setNewModuleName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateModuleFile();
                    if (e.key === 'Escape') setIsAddingModuleFile(false);
                  }}
                  placeholder="helper.py"
                  aria-label="New Python module filename"
                  className="h-[34px] w-28 px-2.5 rounded-xl bg-md-surface-container-high font-mono text-[11px] text-md-on-surface focus:outline-none focus:ring-2 focus:ring-md-primary"
                />
                <button
                  type="button"
                  onClick={handleCreateModuleFile}
                  className="min-h-[34px] px-2.5 rounded-xl bg-md-primary text-md-on-primary text-[11px] font-semibold"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingModuleFile(false)}
                  aria-label="Cancel new module"
                  className="min-h-[34px] px-2 rounded-xl text-md-on-surface-variant hover:bg-md-surface-container"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsAddingModuleFile(true)}
                className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 rounded-xl bg-md-surface-container-low text-[11px] font-medium text-md-on-surface-variant hover:text-md-on-surface hover:bg-md-surface-container whitespace-nowrap shrink-0"
              >
                <Plus className="w-3 h-3" />
                <span>New .py</span>
              </button>
            )}
          </div>

          <CodeEditor
            value={activeEditorValue}
            onChange={handleCodeEdit}
            readOnly={isRunning}
            minHeightClass={
              focusMode === 'code'
                ? 'h-[58vh] min-h-[420px]'
                : mobilePane === 'split'
                  ? 'h-[260px] lg:h-[400px]'
                  : 'h-[420px] lg:h-[400px]'
            }
            ariaLabel="ESP32 Lab MicroPython editor"
            breakpoints={activeWorkspaceFile === 'main.py' ? breakpoints : undefined}
            onToggleBreakpoint={
              activeWorkspaceFile === 'main.py' ? handleToggleBreakpoint : undefined
            }
            activeDebugLine={
              activeWorkspaceFile === 'main.py' ? (pauseState?.lineNumber ?? null) : null
            }
            enableSyntaxAssist
            boardSpec={boardSpec}
            onCursorChange={(pos) => {
              editorCursorRef.current = pos;
            }}
            onCursorPinsChange={(pins) => {
              setCursorPins(pins);
              if (pins.length > 0) setSelectedLinkedPin(null);
            }}
            highlightedPin={selectedLinkedPin}
            externalJumpPin={externalJumpPin}
            externalCaret={externalCaret}
            filenameLabel={
              activeWorkspaceFile === 'main.py'
                ? 'main.py'
                : activeWorkspaceFile.replace(/^\/flash\//, '')
            }
            extraModules={workspacePyModules}
            onOpenSyntaxEntry={onOpenSyntaxEntry}
          />

          {/* Compact Real-Time Code & Memory Info Panel */}
          <section
            aria-label="Active code statistics"
            className="bg-md-surface-container-low rounded-2xl px-4 py-3 space-y-2.5"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-md-surface-container text-md-primary flex items-center justify-center shrink-0">
                  <FileCode2 className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-md-on-surface-variant font-medium">
                    Lines
                  </div>
                  <div className="text-xs font-mono font-semibold text-md-on-surface tabular-nums truncate">
                    {codeStats.totalLines}{' '}
                    <span className="text-[10px] font-normal text-md-on-surface-variant">
                      ({codeStats.activeLines} active)
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-md-surface-container text-md-primary flex items-center justify-center shrink-0">
                  <HardDrive className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-md-on-surface-variant font-medium">
                    Script Size
                  </div>
                  <div className="text-xs font-mono font-semibold text-md-on-surface tabular-nums truncate">
                    {formatBytes(codeStats.byteSize)}{' '}
                    <span className="text-[10px] font-normal text-md-on-surface-variant">
                      · {codeStats.moduleCount} imp
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-md-surface-container text-md-primary flex items-center justify-center shrink-0">
                  <Gauge className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-md-on-surface-variant font-medium">
                    Est. Memory
                  </div>
                  <div className="text-xs font-mono font-semibold text-md-on-surface tabular-nums truncate">
                    ~{codeStats.estimatedMemoryKb.toFixed(1)} KB
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-md-surface-container text-md-primary flex items-center justify-center shrink-0">
                  <Cpu className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-md-on-surface-variant font-medium">
                    SRAM Load
                  </div>
                  <div className="text-xs font-mono font-semibold text-md-on-surface tabular-nums truncate">
                    {codeStats.sramPct.toFixed(1)}%{' '}
                    <span className="text-[10px] font-normal text-md-on-surface-variant">
                      / {boardSpec.sramKb}K
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="h-1.5 bg-md-track rounded-full overflow-hidden"
              title={`Estimated ${codeStats.estimatedMemoryKb.toFixed(1)} KB of ${boardSpec.sramKb} KB ${boardSpec.name} SRAM`}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  codeStats.sramPct > 75
                    ? 'bg-md-error'
                    : codeStats.sramPct > 45
                      ? 'bg-amber-500'
                      : 'bg-md-primary'
                }`}
                style={{ width: `${Math.max(2, codeStats.sramPct)}%` }}
              />
            </div>
          </section>

          {(isDebuggerOpen || isDebugging || breakpoints.size > 0) && (
            <StepDebuggerPanel
              isRunning={isRunning}
              isDebugging={isDebugging}
              pauseState={pauseState}
              breakpoints={breakpoints}
              onStartDebug={handleStartDebug}
              onStep={handleDebugStep}
              onContinue={handleDebugContinue}
              onStop={handleStop}
              onToggleBreakpoint={handleToggleBreakpoint}
              onClearBreakpoints={() => setBreakpoints(new Set())}
            />
          )}

          <SerialRepl
            lines={serialLines}
            onClear={() => setSerialLines([])}
            onEvalRepl={handleEvalRepl}
            isRunning={isRunning}
            onOpenMonitor={() => setIsMonitorOpen(true)}
            baudRate={baudRate}
          />
        </div>

        {/* Draggable Split-Pane Divider (Desktop / Tablet lg+) */}
        {focusMode === 'none' && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize code and hardware panes"
            aria-valuemin={32}
            aria-valuemax={68}
            aria-valuenow={Math.round(splitPct)}
            tabIndex={0}
            onPointerDown={(e) => {
              e.preventDefault();
              setIsDraggingSplit(true);
            }}
            onDoubleClick={() => setSplitPct(50)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setSplitPct((p) => Math.max(32, p - 2));
              if (e.key === 'ArrowRight') setSplitPct((p) => Math.min(68, p + 2));
            }}
            title="Drag to resize panes · Double-click to reset 50/50"
            className="hidden lg:flex w-4 shrink-0 cursor-col-resize items-center justify-center group focus:outline-none"
          >
            <div
              className={`w-1 h-14 rounded-full transition-all ${
                isDraggingSplit
                  ? 'bg-md-primary h-24 w-1.5'
                  : 'bg-md-outline-variant/70 group-hover:bg-md-primary group-hover:h-20'
              }`}
            />
          </div>
        )}

        <div
          id="lab-right-pane"
          className={`min-w-0 space-y-4 ${
            mobilePane === 'code' ? 'hidden lg:block' : 'block'
          } ${
            focusMode === 'code'
              ? 'lg:hidden'
              : focusMode === 'hardware'
                ? 'lg:w-full'
                : 'lg:w-[var(--lab-right-w)] lg:shrink-0 lg:pl-2'
          }`}
        >
          {/* Segmented Switch: Hardware, Wiring, Logic Analyzer, VFS Files, Wi-Fi/MQTT Net */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1 p-1 bg-md-surface-container-high rounded-full min-w-0">
              <button
                type="button"
                onClick={() => setRightPane('hardware')}
                title="Virtual Board & Peripherals"
                aria-label="Virtual Board and Peripherals"
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  rightPane === 'hardware'
                    ? 'bg-md-card text-md-on-surface m3-elev-1'
                    : 'text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 text-md-primary" />
                <span>Board</span>
              </button>
              <button
                type="button"
                onClick={() => setRightPane('wiring')}
                title="Wiring Guide"
                aria-label="Wiring Guide"
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  rightPane === 'wiring'
                    ? 'bg-md-card text-md-on-surface m3-elev-1'
                    : 'text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                <Cable className="w-3.5 h-3.5 text-md-primary" />
                <span>Wiring</span>
              </button>
              <button
                type="button"
                onClick={() => setRightPane('analyzer')}
                title="Live GPIO Logic Analyzer & PWM Plotter"
                aria-label="Live GPIO Logic Analyzer"
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  rightPane === 'analyzer'
                    ? 'bg-md-card text-md-on-surface m3-elev-1'
                    : 'text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                <Activity className="w-3.5 h-3.5 text-md-primary" />
                <span>Analyzer</span>
              </button>
              <button
                type="button"
                onClick={() => setRightPane('files')}
                title="MicroSD & Flash File Browser"
                aria-label="MicroSD and Flash File Browser"
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  rightPane === 'files'
                    ? 'bg-md-card text-md-on-surface m3-elev-1'
                    : 'text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5 text-md-primary" />
                <span>Files</span>
              </button>
              <button
                type="button"
                onClick={() => setRightPane('net')}
                title="Wi-Fi, MQTT & HTTP Simulator"
                aria-label="Wi-Fi, MQTT and HTTP Simulator"
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  rightPane === 'net'
                    ? 'bg-md-card text-md-on-surface m3-elev-1'
                    : 'text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-md-primary" />
                <span>Net</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setFocusMode((m) => (m === 'hardware' ? 'none' : 'hardware'))}
                title={focusMode === 'hardware' ? 'Exit Hardware Focus (Esc)' : 'Fullscreen Hardware Focus'}
                aria-label={focusMode === 'hardware' ? 'Exit Hardware Focus' : 'Fullscreen Hardware Focus'}
                aria-pressed={focusMode === 'hardware'}
                className={`hidden lg:inline-flex m3-pressable items-center justify-center min-w-[40px] min-h-[40px] rounded-full transition-colors shrink-0 ${
                  focusMode === 'hardware'
                    ? 'bg-md-primary text-md-on-primary'
                    : 'bg-md-surface-container text-md-on-surface-variant hover:bg-md-surface-container-high hover:text-md-on-surface'
                }`}
              >
                {focusMode === 'hardware' ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              {onOpen3DWorkbench && (
                <button
                  type="button"
                  onClick={onOpen3DWorkbench}
                  title="Inspect in 3D Workbench"
                  aria-label="Inspect in 3D Workbench"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full bg-md-secondary-container text-md-on-secondary-container hover:brightness-95 transition-all shrink-0"
                >
                  <Box className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {rightPane === 'hardware' && (
            <div className="space-y-5">
              <VirtualPeripheralPanel
                espState={espState}
                serialLines={serialLines}
                isRunning={isRunning}
                hasExecuted={hasExecuted}
                mountedWaveshare={mountedWaveshare}
              />
              <DiagnosticPanel
                boardSpec={boardSpec}
                espState={espState}
                code={code}
                serialLines={serialLines}
                isRunning={isRunning}
                isPaused={Boolean(pauseState)}
              />
              <Esp32Board
                state={espState}
                inputs={inputs}
                onChangeInputs={setInputs}
                onChangeState={setEspState}
                boardSpec={boardSpec}
                mountedWaveshare={mountedWaveshare}
                onToggleWaveshare={onToggleWaveshare}
                highlightedPins={cursorPins}
                selectedPin={selectedLinkedPin}
                onSelectPin={(pin) => {
                  setSelectedLinkedPin(pin);
                  setExternalJumpPin({ pin, key: Date.now() });
                  if (mobilePane === 'board') {
                    setMobilePane('split');
                  }
                  showSnackbar({ message: `Highlighted GPIO ${pin} in editor`, tone: 'default' });
                }}
                onRunWaveshareSample={(sampleCode, title) => {
                  const nextId = `ws-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                  sessionSnippetIdRef.current = nextId;
                  sessionSnippetTitleRef.current = title;
                  setActiveWorkspaceFile('main.py');
                  setSelectedTplId('custom');
                  setCode(sampleCode);
                  void executeCode(sampleCode);
                  showSnackbar({ message: `Running ${title} demo`, tone: 'success' });
                }}
              />
            </div>
          )}

          {rightPane === 'wiring' && (
            <WiringGuidePanel
              board={boardSpec}
              onTryInLab={(wiringCode) => {
                setActiveWorkspaceFile('main.py');
                setSelectedTplId('custom');
                setCode(wiringCode);
                setRightPane('hardware');
                void executeCode(wiringCode);
              }}
            />
          )}

          {rightPane === 'analyzer' && (
            <LogicAnalyzerPanel
              samples={logicSamples}
              espState={espState}
              boardSpec={boardSpec}
              paused={logicPaused}
              onTogglePause={() => setLogicPaused((p) => !p)}
              onClear={() => setLogicSamples([])}
            />
          )}

          {rightPane === 'files' && (
            <FileBrowserPanel
              files={vfsFiles}
              onCreateFile={(path, content) => {
                upsertVfs(path, content);
                appendSerial('system', `Created file ${path}`);
              }}
              onImportLocalFile={(path, content) => {
                upsertVfs(path, content);
                appendSerial('system', `Imported file ${path} (${content.length} bytes)`);
              }}
              onDeleteFile={(path) => {
                deleteVfs(path);
                if (activeWorkspaceFile === path) {
                  setActiveWorkspaceFile('main.py');
                }
                appendSerial('system', `Deleted file ${path}`);
              }}
              onOpenPyInEditor={(file) => {
                setActiveWorkspaceFile(file.path);
              }}
            />
          )}

          {rightPane === 'net' && (
            <NetworkSimPanel
              espState={espState}
              boardSpec={boardSpec}
              onInjectMqttMessage={(topic, payload) => {
                mqttInboxRef.current.push({ topic, payload });
                setEspState((prev) => ({
                  ...prev,
                  mqttLog: [
                    ...prev.mqttLog.slice(-19),
                    {
                      id: `mq-${Date.now()}`,
                      direction: 'sub',
                      topic,
                      payload,
                      timestamp: nowTimeLabel(),
                    },
                  ],
                }));
                appendSerial('system', `[Broker -> MQTT] ${topic}: ${payload}`);
              }}
            />
          )}
        </div>
      </div>

      <LcdUiBuilderModal
        isOpen={isUiBuilderOpen}
        onClose={() => setIsUiBuilderOpen(false)}
        onApplyCode={(uiCode, runImmediately) => {
          setIsUiBuilderOpen(false);
          setActiveWorkspaceFile('main.py');
          setSelectedTplId('custom');
          handleCodeEdit(uiCode);
          appendSerial('system', 'Generated Waveshare UI script from Visual UI Builder.');
          if (runImmediately) {
            setRightPane('hardware');
            void executeCode(uiCode);
          }
        }}
      />

      <SerialMonitorOverlay
        isOpen={isMonitorOpen}
        onClose={() => setIsMonitorOpen(false)}
        lines={serialLines}
        onClear={() => setSerialLines([])}
        onEvalRepl={handleEvalRepl}
        onInterrupt={handleInterruptFromMonitor}
        onSoftReset={handleSoftResetFromMonitor}
        isRunning={isRunning}
        isConnected={isSerialConnected}
        onToggleConnect={handleToggleSerialConnect}
        baudRate={baudRate}
        onChangeBaudRate={handleChangeBaudRate}
        boardSpec={boardSpec}
        hwSupported={hwSupported}
        hwConnected={hwConnected}
        hwPortLabel={hwPortLabel}
        isFlashingHw={isFlashingHw}
        onConnectHardware={() => void handleConnectRealHardware()}
        onDisconnectHardware={() => void handleDisconnectRealHardware()}
        onFlashHardware={() => void handleFlashRealHardware()}
      />
    </div>
  );
}
