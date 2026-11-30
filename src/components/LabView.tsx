import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Play, Square, RotateCcw, Download, Check, Terminal, Cpu, Cable, Bug, Box, Layers } from 'lucide-react';
import { LAB_TEMPLATES } from '../data/labTemplates';
import { getBoardById } from '../data/esp32Boards';
import {
  createInitialEsp32State,
  MicroPythonEngine,
  type DebugResumeAction,
} from '../engine/micropythonInterpreter';
import type {
  DebugPauseState,
  Esp32BoardId,
  Esp32State,
  HardwareInputs,
  SerialLine,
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
  onOpen3DWorkbench?: () => void;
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
  onOpen3DWorkbench,
}: LabViewProps) {
  const boardSpec = useMemo(() => getBoardById(selectedBoardId), [selectedBoardId]);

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
  const [localEspState, setLocalEspState] = useState<Esp32State>(() => createInitialEsp32State());
  const espState = sharedEspState ?? localEspState;
  const setEspState = onChangeSharedEspState ?? setLocalEspState;

  const [localInputs, setLocalInputs] = useState<HardwareInputs>({
    buttonPressed: false,
    potentiometer: 2048,
    dhtTemp: 24.5,
    dhtHumidity: 52,
  });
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
  const [rightPane, setRightPane] = useState<'hardware' | 'wiring'>('hardware');
  const [breakpoints, setBreakpoints] = useState<Set<number>>(() => new Set());
  const breakpointsRef = useRef<Set<number>>(breakpoints);
  breakpointsRef.current = breakpoints;

  const [isDebuggerOpen, setIsDebuggerOpen] = useState(false);
  const [isDebugging, setIsDebugging] = useState(false);
  const [pauseState, setPauseState] = useState<DebugPauseState | null>(null);
  const debugResumeRef = useRef<((action: DebugResumeAction) => void) | null>(null);

  const stopFlagRef = useRef(false);
  const engineRef = useRef<MicroPythonEngine | null>(null);
  const latestStateRef = useRef<Esp32State>(espState);
  latestStateRef.current = espState;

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

    const freshState = createInitialEsp32State();
    setEspState(freshState);
    latestStateRef.current = freshState;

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
      },
      onPrint: (txt) => appendSerial('stdout', txt),
      shouldStop: () => stopFlagRef.current,
      startPaused: debugOptions?.startPaused,
      getBreakpoints: () => breakpointsRef.current,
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
  };

  const handleSelectTemplate = (tplId: string) => {
    const tpl = LAB_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    handleStop();
    setBreakpoints(new Set());
    setSelectedTplId(tpl.id);
    setCode(tpl.code);
    const nextId = `tpl-${tpl.id}`;
    sessionSnippetIdRef.current = nextId;
    sessionSnippetTitleRef.current = tpl.title;
    flushRecentSave(tpl.code, nextId, tpl.title);
  };

  const handleCodeEdit = (nextCode: string) => {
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

  const handleDownloadPy = () => {
    const baseName = activeTemplate
      ? activeTemplate.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '')
      : 'esp32_main';
    const filename = `${baseName || 'main'}.py`;
    const blob = new Blob([code], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    appendSerial('system', `Saved script as ${filename}`);
  };

  const handleEvalRepl = async (cmd: string) => {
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
        },
        onPrint: (txt) => appendSerial('stdout', txt),
        shouldStop: () => false,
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
    handleResetBoard();
    appendSerial('system', 'MPY: soft reboot');
    emitBootBanner();
  };

  const handleInterruptFromMonitor = () => {
    if (!isRunning) return;
    handleStop();
    appendSerial('stderr', 'Traceback (most recent call last):');
    appendSerial('stderr', 'KeyboardInterrupt: interrupted via Ctrl-C');
  };

  const activeTemplate = LAB_TEMPLATES.find((t) => t.id === selectedTplId);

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

        {/* Example Preset Filter Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {LAB_TEMPLATES.map((tpl) => {
            const active = selectedTplId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`m3-pressable inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-md-secondary-container text-md-on-secondary-container border-md-secondary-container'
                    : 'bg-md-card text-md-on-surface-variant border-md-outline-variant hover:bg-md-surface-container'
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

      {/* Two-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {!isRunning ? (
                <>
                  <button
                    type="button"
                    onClick={() => void executeCode(code)}
                    title="Run Code"
                    aria-label="Run Code"
                    className="m3-pressable inline-flex items-center justify-center min-w-[42px] min-h-[42px] text-md-on-primary bg-md-primary hover:brightness-110 rounded-full m3-elev-1 transition-all shrink-0"
                  >
                    <Play className="w-4 h-4" />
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
                  className="m3-pressable inline-flex items-center justify-center min-w-[42px] min-h-[42px] text-white bg-md-error hover:brightness-110 rounded-full m3-elev-1 transition-all shrink-0"
                >
                  <Square className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={handleResetBoard}
                title="Reset Board"
                aria-label="Reset Board"
                className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface bg-md-card border border-md-outline-variant hover:bg-md-surface-container rounded-full transition-colors shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleDownloadPy}
                title="Download .py"
                aria-label="Download MicroPython .py file"
                className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-secondary-container bg-md-secondary-container hover:brightness-95 rounded-full transition-all shrink-0"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsDebuggerOpen((v) => !v)}
                aria-pressed={isDebuggerOpen}
                title="Toggle Debugger Panel"
                aria-label="Toggle Debugger Panel"
                className={`m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full border transition-colors shrink-0 ${
                  isDebuggerOpen
                    ? 'bg-md-secondary-container text-md-on-secondary-container border-md-primary'
                    : 'bg-md-card text-md-on-surface border-md-outline-variant hover:bg-md-surface-container'
                }`}
              >
                <Layers className="w-4 h-4 text-md-primary" />
              </button>

              <button
                type="button"
                onClick={() => setIsMonitorOpen(true)}
                title="Serial Monitor"
                aria-label="Open Serial Monitor"
                className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface bg-md-card border border-md-outline-variant hover:bg-md-surface-container rounded-full transition-colors shrink-0"
              >
                <Terminal className="w-4 h-4 text-md-primary" />
              </button>
            </div>

            <span className="text-[11px] font-mono text-md-on-surface-variant tabular-nums shrink-0">
              {pauseState
                ? `PAUSED L${pauseState.lineNumber}`
                : isDebugging
                  ? 'DEBUG'
                  : isRunning
                    ? 'RUNNING'
                    : 'IDLE'}
            </span>
          </div>

          <CodeEditor
            value={code}
            onChange={handleCodeEdit}
            readOnly={isRunning}
            minHeightClass="min-h-[340px]"
            ariaLabel="ESP32 Lab MicroPython editor"
            breakpoints={breakpoints}
            onToggleBreakpoint={handleToggleBreakpoint}
            activeDebugLine={pauseState?.lineNumber ?? null}
            enableSyntaxAssist
            boardSpec={boardSpec}
          />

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

        <div className="lg:col-span-6 min-w-0 space-y-4">
          {/* Segmented Switch: Live Hardware vs Wiring Guide */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex max-w-full items-center gap-1 p-1 bg-md-surface-container rounded-xl">
              <button
                type="button"
                onClick={() => setRightPane('hardware')}
                title="Virtual Board & Peripherals"
                aria-label="Virtual Board and Peripherals"
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  rightPane === 'wiring'
                    ? 'bg-md-card text-md-on-surface m3-elev-1'
                    : 'text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                <Cable className="w-3.5 h-3.5 text-md-primary" />
                <span>Wiring</span>
              </button>
            </div>

            {onOpen3DWorkbench && (
              <button
                type="button"
                onClick={onOpen3DWorkbench}
                title="Inspect in 3D Workbench"
                aria-label="Inspect in 3D Workbench"
                className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-full bg-md-secondary-container text-md-on-secondary-container hover:brightness-95 transition-all shrink-0"
              >
                <Box className="w-4 h-4" />
              </button>
            )}
          </div>

          {rightPane === 'hardware' ? (
            <div className="space-y-5">
              <VirtualPeripheralPanel
                espState={espState}
                serialLines={serialLines}
                isRunning={isRunning}
                hasExecuted={hasExecuted}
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
                boardSpec={boardSpec}
              />
            </div>
          ) : (
            <WiringGuidePanel
              board={boardSpec}
              onTryInLab={(wiringCode) => {
                setSelectedTplId('custom');
                setCode(wiringCode);
                setRightPane('hardware');
                void executeCode(wiringCode);
              }}
            />
          )}
        </div>
      </div>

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
      />
    </div>
  );
}
