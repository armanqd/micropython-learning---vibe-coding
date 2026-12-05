import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Square,
  RotateCcw,
  CheckCircle2,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  FileDown,
  Code2,
  ExternalLink,
} from 'lucide-react';
import { LESSONS } from '../data/lessons';
import {
  createInitialEsp32State,
  createInitialHardwareInputs,
  MicroPythonEngine,
} from '../engine/micropythonInterpreter';
import { getBoardById } from '../data/esp32Boards';
import { exportLessonToPdf } from '../utils/exportLessonPdf';
import { pwmBuzzerSynth } from '../utils/pwmAudio';
import type {
  Esp32BoardId,
  Esp32State,
  HardwareInputs,
  Lesson,
  LessonCheckResult,
  SerialLine,
  VfsFile,
  WaveshareComponentId,
} from '../types/micropython';
import { CodeEditor } from './CodeEditor';
import { SerialRepl } from './SerialRepl';
import { Esp32Board } from './Esp32Board';
import { BoardSelector } from './BoardSelector';

interface LessonsViewProps {
  completedIds: string[];
  onMarkCompleted: (lessonId: string) => void;
  onOpenInLab: (code: string) => void;
  selectedLessonId?: string;
  onSelectLessonId?: (lessonId: string) => void;
  selectedBoardId?: Esp32BoardId;
  onSelectBoard?: (id: Esp32BoardId) => void;
  mountedWaveshare?: WaveshareComponentId[];
  onToggleWaveshare?: (id: WaveshareComponentId) => void;
  vfsFiles?: VfsFile[];
  onUpsertVfsFile?: (path: string, content: string, append?: boolean) => void;
  onDeleteVfsFile?: (path: string) => void;
  onOpenSyntaxEntry?: (entryId: string) => void;
}

function nowTimeLabel(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

export function LessonsView({
  completedIds,
  onMarkCompleted,
  onOpenInLab,
  selectedLessonId,
  onSelectLessonId,
  selectedBoardId,
  onSelectBoard,
  mountedWaveshare,
  onToggleWaveshare,
  vfsFiles,
  onUpsertVfsFile,
  onDeleteVfsFile,
  onOpenSyntaxEntry,
}: LessonsViewProps) {
  const [internalSelectedId, setInternalSelectedId] = useState<string>(
    selectedLessonId ?? LESSONS[0].id
  );
  const [internalBoardId, setInternalBoardId] = useState<Esp32BoardId>('esp32');
  const effectiveBoardId = selectedBoardId ?? internalBoardId;
  const boardSpec = getBoardById(effectiveBoardId);
  const handleSelectBoard = (id: Esp32BoardId) => {
    setInternalBoardId(id);
    onSelectBoard?.(id);
  };
  const effectiveId = selectedLessonId ?? internalSelectedId;
  const setSelectedId = (id: string) => {
    setInternalSelectedId(id);
    onSelectLessonId?.(id);
  };
  const activeLesson = LESSONS.find((l) => l.id === effectiveId) ?? LESSONS[0];

  const [codeMap, setCodeMap] = useState<Record<string, string>>(() =>
    Object.fromEntries(LESSONS.map((l) => [l.id, l.starterCode]))
  );
  const [trackFilter, setTrackFilter] = useState<'All' | Lesson['track']>('All');
  const [showHint, setShowHint] = useState(false);
  const [checkResult, setCheckResult] = useState<LessonCheckResult | null>(null);

  const [espState, setEspState] = useState<Esp32State>(() => createInitialEsp32State());
  const [inputs, setInputs] = useState<HardwareInputs>(() => createInitialHardwareInputs());
  const inputsRef = useRef<HardwareInputs>(inputs);
  inputsRef.current = inputs;
  const vfsFilesRef = useRef<VfsFile[]>(vfsFiles ?? []);
  vfsFilesRef.current = vfsFiles ?? [];

  const [serialLines, setSerialLines] = useState<SerialLine[]>([]);
  const [stdoutHistory, setStdoutHistory] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const stopFlagRef = useRef(false);
  const engineRef = useRef<MicroPythonEngine | null>(null);
  const latestStateRef = useRef<Esp32State>(espState);
  latestStateRef.current = espState;

  useEffect(() => {
    pwmBuzzerSynth.sync(espState.buzzer.active, espState.buzzer.freq, espState.buzzer.duty);
  }, [espState.buzzer.active, espState.buzzer.freq, espState.buzzer.duty]);

  useEffect(() => {
    return () => {
      stopFlagRef.current = true;
      pwmBuzzerSynth.silence();
    };
  }, []);

  useEffect(() => {
    setShowHint(false);
    setCheckResult(null);
    setTrackFilter((current) =>
      current !== 'All' && activeLesson.track !== current ? 'All' : current
    );
  }, [activeLesson.id, activeLesson.track]);

  const appendSerial = (type: SerialLine['type'], text: string) => {
    setSerialLines((prev) => [
      ...prev.slice(-140),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type,
        text,
        timestamp: nowTimeLabel(),
      },
    ]);
  };

  const handleRun = async () => {
    if (isRunning) return;
    stopFlagRef.current = false;
    setIsRunning(true);
    setCheckResult(null);

    const freshState = createInitialEsp32State();
    setEspState(freshState);
    latestStateRef.current = freshState;
    const collectedOutputs: string[] = [];
    setStdoutHistory([]);

    appendSerial('system', `Running Lesson ${activeLesson.number} on ${boardSpec.name}...`);

    const engine = new MicroPythonEngine({
      initialState: freshState,
      boardSpec,
      getInputs: () => inputsRef.current,
      onStateChange: (next) => {
        latestStateRef.current = next;
        setEspState(next);
      },
      onPrint: (txt) => {
        collectedOutputs.push(txt);
        setStdoutHistory((prev) => [...prev, txt]);
        appendSerial('stdout', txt);
      },
      shouldStop: () => stopFlagRef.current,
      getVfsFiles: () => vfsFilesRef.current,
      onVfsWrite: onUpsertVfsFile,
      onVfsDelete: onDeleteVfsFile,
    });
    engineRef.current = engine;

    try {
      await engine.runScript(codeMap[activeLesson.id] ?? activeLesson.starterCode);
      appendSerial('system', 'Execution complete.');
      const res = activeLesson.verify({
        code: codeMap[activeLesson.id] ?? '',
        outputs: collectedOutputs,
        state: latestStateRef.current,
      });
      setCheckResult(res);
      if (res.passed) {
        onMarkCompleted(activeLesson.id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendSerial('stderr', msg);
    } finally {
      setIsRunning(false);
    }
  };

  const handleStop = () => {
    stopFlagRef.current = true;
  };

  const handleCheckSolution = () => {
    const res = activeLesson.verify({
      code: codeMap[activeLesson.id] ?? '',
      outputs: stdoutHistory,
      state: latestStateRef.current,
    });
    setCheckResult(res);
    if (res.passed) {
      onMarkCompleted(activeLesson.id);
    }
  };

  const handleEvalRepl = async (cmd: string) => {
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

  const handleExportPdf = () => {
    const fileName = exportLessonToPdf({
      lesson: activeLesson,
      currentCode: codeMap[activeLesson.id] ?? activeLesson.starterCode,
      boardSpec,
      espState: latestStateRef.current,
    });
    appendSerial('system', `Exported offline study guide: ${fileName}`);
  };

  const currentIdx = LESSONS.findIndex((l) => l.id === activeLesson.id);
  const prevLesson = currentIdx > 0 ? LESSONS[currentIdx - 1] : null;
  const nextLesson = currentIdx >= 0 && currentIdx < LESSONS.length - 1 ? LESSONS[currentIdx + 1] : null;
  const completedCount = completedIds.length;
  const trackOptions: Array<'All' | Lesson['track']> = [
    'All',
    'First Steps',
    'MicroPython Syntax',
    'ESP32 Digital & Analog',
    'Sensors, Displays & Wi-Fi',
    'Waveshare Displays & Sensors',
  ];
  const visibleLessons =
    trackFilter === 'All' ? LESSONS : LESSONS.filter((l) => l.track === trackFilter);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Intro & Progress Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-md-outline-variant/50">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-md-on-surface-variant">
            <span>Guided Curriculum</span>
            <span aria-hidden="true">·</span>
            <span>Beginner to Hardware</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{completedCount} of {LESSONS.length} completed</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-md-on-surface text-balance">
            Interactive MicroPython &amp; ESP32 Lessons
          </h1>
        </div>

        {/* M3 Linear Progress Indicator */}
        <div className="w-full md:w-72 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-md-on-surface-variant tabular-nums">
            <span>Course Mastery</span>
            <span className="font-mono font-semibold text-md-on-surface">
              {Math.round((completedCount / LESSONS.length) * 100)}%
            </span>
          </div>
          <div className="h-2.5 bg-md-track rounded-full overflow-hidden">
            <div
              className="h-full bg-md-primary rounded-full transition-all duration-300"
              style={{ width: `${(completedCount / LESSONS.length) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Track Filter Rail */}
      <div
        role="tablist"
        aria-label="Filter lessons by track"
        className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2 -mx-4 px-4 sm:mx-0 sm:px-0"
      >
        {trackOptions.map((track) => {
          const active = trackFilter === track;
          const count =
            track === 'All'
              ? LESSONS.length
              : LESSONS.filter((l) => l.track === track).length;
          return (
            <button
              key={track}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTrackFilter(track);
                if (track !== 'All') {
                  const firstInTrack = LESSONS.find((l) => l.track === track);
                  if (firstInTrack && activeLesson.track !== track) {
                    setSelectedId(firstInTrack.id);
                  }
                }
              }}
              className={`m3-pressable shrink-0 inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-md-secondary-container text-md-on-secondary-container font-semibold'
                  : 'bg-md-surface-container-low text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
              }`}
            >
              <span>{track === 'All' ? 'All Tracks' : track}</span>
              <span className="font-mono text-[11px] opacity-75 tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Horizontal Touch-Friendly Lesson Selector (Snap Rail on Mobile, Grid on Desktop) */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5 sm:grid sm:grid-cols-4 lg:grid-cols-6">
        {visibleLessons.map((lesson) => {
          const isSelected = lesson.id === activeLesson.id;
          const isDone = completedIds.includes(lesson.id);
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => setSelectedId(lesson.id)}
              aria-pressed={isSelected}
              className={`m3-pressable w-[156px] sm:w-auto shrink-0 snap-start text-left p-3.5 rounded-2xl transition-colors min-h-[76px] ${
                isSelected
                  ? 'bg-md-primary text-md-on-primary m3-elev-1'
                  : 'bg-md-surface-container-low text-md-on-surface hover:bg-md-surface-container'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums mb-1">
                <span className={isSelected ? 'text-md-primary-container' : 'text-md-on-surface-variant'}>
                  {lesson.number}
                </span>
                {isDone && (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-md-primary-container' : 'text-md-primary'
                    }`}
                    aria-label="Completed"
                  />
                )}
              </div>
              <div className="text-xs font-medium leading-snug line-clamp-2">
                {lesson.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 min-w-0 space-y-4">
          {/* M3 Outlined Lesson Card */}
          <div className="bg-md-card rounded-[24px] border border-md-outline-variant/50 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-md-on-surface-variant">
                  <span>{activeLesson.track}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{activeLesson.duration}</span>
                </div>
                <h2 className="font-display text-xl font-bold text-md-on-surface">
                  {activeLesson.number}. {activeLesson.title}
                </h2>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={!prevLesson}
                  onClick={() => prevLesson && setSelectedId(prevLesson.id)}
                  title={prevLesson ? `Previous: ${prevLesson.title}` : 'At first lesson'}
                  aria-label={prevLesson ? `Previous lesson: ${prevLesson.title}` : 'At first lesson'}
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface bg-md-surface-container hover:bg-md-surface-container-high disabled:opacity-40 rounded-full transition-colors shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!nextLesson}
                  onClick={() => nextLesson && setSelectedId(nextLesson.id)}
                  title={nextLesson ? `Next: ${nextLesson.title}` : 'At last lesson'}
                  aria-label={nextLesson ? `Next lesson: ${nextLesson.title}` : 'At last lesson'}
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface bg-md-surface-container hover:bg-md-surface-container-high disabled:opacity-40 rounded-full transition-colors shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  title="Export Lesson PDF"
                  aria-label="Export lesson as offline PDF"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface bg-md-surface-container hover:bg-md-surface-container-high rounded-full transition-colors shrink-0"
                >
                  <FileDown className="w-4 h-4 text-md-primary" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInLab(codeMap[activeLesson.id] ?? activeLesson.starterCode)}
                  title="Open in Full Lab"
                  aria-label="Open lesson code in Full Lab"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-secondary-container bg-md-secondary-container hover:brightness-95 rounded-full transition-all shrink-0"
                >
                  <ExternalLink className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-sm text-md-on-surface-variant leading-relaxed">{activeLesson.summary}</p>

            <div className="text-xs text-md-on-surface-variant font-mono flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-sans font-semibold text-md-on-surface">Concepts:</span>
              {activeLesson.concepts.map((c, idx) => (
                <span key={c} className="inline-flex items-center gap-2">
                  <span>{c}</span>
                  {idx < activeLesson.concepts.length - 1 && (
                    <span className="text-md-outline-variant" aria-hidden="true">/</span>
                  )}
                </span>
              ))}
            </div>

            <div className="pt-3 border-t border-md-outline-variant/40 space-y-2">
              <h3 className="text-xs font-semibold text-md-on-surface">Tasks</h3>
              <ol className="space-y-1.5 text-sm text-md-on-surface-variant list-decimal list-inside">
                {activeLesson.instructions.map((step, i) => (
                  <li key={i} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </div>

            {showHint && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
                <span className="font-semibold">Hint: </span>
                {activeLesson.hint}
              </div>
            )}

            {checkResult && (
              <div
                className={`flex items-center justify-between gap-3 p-4 rounded-2xl text-xs ${
                  checkResult.passed
                    ? 'bg-md-secondary-container/75 text-md-on-secondary-container'
                    : 'bg-md-error-container text-md-on-error-container'
                }`}
              >
                <div className="flex items-center gap-2">
                  {checkResult.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-md-primary shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-md-error shrink-0" />
                  )}
                  <span>
                    <strong className="font-semibold">
                      {checkResult.passed ? 'Passed: ' : 'Check Failed: '}
                    </strong>
                    {checkResult.feedback}
                  </span>
                </div>
                {checkResult.passed && nextLesson && (
                  <button
                    type="button"
                    onClick={() => setSelectedId(nextLesson.id)}
                    className="m3-pressable inline-flex items-center gap-1 min-h-[38px] px-4 py-1.5 text-xs font-semibold text-md-on-primary bg-md-primary hover:brightness-110 rounded-full transition-all whitespace-nowrap shrink-0"
                  >
                    Next Lesson
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* M3 Code Editor Action Row & Workspace */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {!isRunning ? (
                  <button
                    type="button"
                    onClick={handleRun}
                    title="Run & Verify"
                    aria-label="Run and Verify code"
                    className="m3-pressable inline-flex items-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-md-on-primary bg-md-primary hover:brightness-110 rounded-2xl m3-elev-1 transition-all shrink-0"
                  >
                    <Play className="w-4 h-4" />
                    <span>Run</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStop}
                    title="Stop Script"
                    aria-label="Stop Script"
                    className="m3-pressable inline-flex items-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-white bg-md-error hover:brightness-110 rounded-2xl m3-elev-1 transition-all shrink-0"
                  >
                    <Square className="w-4 h-4" />
                    <span>Stop</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCheckSolution}
                  title="Check Solution State"
                  aria-label="Check Solution State"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-secondary-container bg-md-secondary-container hover:brightness-95 rounded-full transition-all shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  title={showHint ? 'Hide Hint' : 'Show Hint'}
                  aria-label={showHint ? 'Hide Hint' : 'Show Hint'}
                  aria-pressed={showHint}
                  className={`m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full transition-colors shrink-0 ${
                    showHint
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                      : 'bg-md-surface-container text-amber-600 dark:text-amber-400 hover:bg-md-surface-container-high'
                  }`}
                >
                  <Lightbulb className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCodeMap((prev) => ({
                      ...prev,
                      [activeLesson.id]: activeLesson.solutionCode,
                    }))
                  }
                  title="Load Solution"
                  aria-label="Load Solution Code"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface bg-md-surface-container hover:bg-md-surface-container-high rounded-full transition-colors shrink-0"
                >
                  <Code2 className="w-4 h-4 text-md-primary" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodeMap((prev) => ({
                      ...prev,
                      [activeLesson.id]: activeLesson.starterCode,
                    }));
                    setCheckResult(null);
                  }}
                  title="Reset Starter Code"
                  aria-label="Reset lesson starter code"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface-variant bg-md-surface-container hover:bg-md-surface-container-high rounded-full transition-colors shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <CodeEditor
              value={codeMap[activeLesson.id] ?? activeLesson.starterCode}
              onChange={(next) =>
                setCodeMap((prev) => ({ ...prev, [activeLesson.id]: next }))
              }
              minHeightClass="h-[280px] sm:h-[300px]"
              ariaLabel={`Code editor for ${activeLesson.title}`}
              enableSyntaxAssist
              boardSpec={boardSpec}
              filenameLabel={`lesson_${activeLesson.number}.py`}
              onOpenSyntaxEntry={onOpenSyntaxEntry}
            />

            <SerialRepl
              lines={serialLines}
              onClear={() => setSerialLines([])}
              onEvalRepl={handleEvalRepl}
              isRunning={isRunning}
            />
          </div>
        </div>

        <div className="lg:col-span-5 min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-md-on-surface-variant">Target Board</span>
            <BoardSelector
              selectedBoardId={effectiveBoardId}
              onSelectBoard={handleSelectBoard}
              variant="select"
            />
          </div>
          <Esp32Board
            state={espState}
            inputs={inputs}
            onChangeInputs={setInputs}
            onChangeState={setEspState}
            boardSpec={boardSpec}
            mountedWaveshare={mountedWaveshare}
            onToggleWaveshare={onToggleWaveshare}
            compact
          />
        </div>
      </div>
    </div>
  );
}
