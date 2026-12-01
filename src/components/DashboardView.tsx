import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  RotateCcw,
  BookOpen,
  Play,
  Check,
  X,
  Cpu,
  FileCode2,
  Trash2,
  Search,
} from 'lucide-react';
import { LESSONS } from '../data/lessons';
import { getBoardById } from '../data/esp32Boards';
import type { CompletedModuleRecord, Lesson, RecentLabSnippet } from '../types/micropython';

interface DashboardViewProps {
  completedRecords: CompletedModuleRecord[];
  recentFiles: RecentLabSnippet[];
  onOpenLesson: (lessonId: string) => void;
  onResetProgress: () => void;
  onOpenLab: () => void;
  onResumeRecentFile: (snippet: RecentLabSnippet) => void;
  onClearRecentFiles: () => void;
}

const TRACKS: Lesson['track'][] = [
  'MicroPython Syntax',
  'ESP32 Digital & Analog',
  'Sensors, Displays & Wi-Fi',
  'Waveshare Displays & Sensors',
];

function formatCompletedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Completed';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parseMinutes(duration: string): number {
  const match = duration.match(/(\d+)/);
  return match ? Number(match[1]) : 5;
}

function snippetPreviewLines(code: string): string {
  const lines = code
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  return lines.slice(0, 3).join('\n') || '# Empty MicroPython script';
}

export function DashboardView({
  completedRecords,
  recentFiles,
  onOpenLesson,
  onResetProgress,
  onOpenLab,
  onResumeRecentFile,
  onClearRecentFiles,
}: DashboardViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const completedMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const rec of completedRecords) {
      map.set(rec.lessonId, rec.completedAt);
    }
    return map;
  }, [completedRecords]);

  const totalLessons = LESSONS.length;
  const completedCount = LESSONS.filter((l) => completedMap.has(l.id)).length;
  const completionPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
  const remainingMinutes = LESSONS.filter((l) => !completedMap.has(l.id)).reduce(
    (sum, l) => sum + parseMinutes(l.duration),
    0
  );

  const nextLesson = LESSONS.find((l) => !completedMap.has(l.id)) ?? LESSONS[0];

  const recentlyCompleted = useMemo(() => {
    return [...completedRecords]
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
      .map((rec) => {
        const lesson = LESSONS.find((l) => l.id === rec.lessonId);
        return lesson ? { lesson, completedAt: rec.completedAt } : null;
      })
      .filter((item): item is { lesson: Lesson; completedAt: string } => item !== null);
  }, [completedRecords]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const filteredRecentFiles = useMemo(() => {
    if (!normalizedQuery) return recentFiles;
    return recentFiles.filter((file) => {
      const boardName = getBoardById(file.boardId).name.toLowerCase();
      return (
        file.title.toLowerCase().includes(normalizedQuery) ||
        boardName.includes(normalizedQuery)
      );
    });
  }, [recentFiles, normalizedQuery]);

  const filteredLessons = useMemo(() => {
    if (!normalizedQuery) return LESSONS;
    return LESSONS.filter(
      (lesson) =>
        lesson.title.toLowerCase().includes(normalizedQuery) ||
        lesson.number.toLowerCase().includes(normalizedQuery) ||
        lesson.track.toLowerCase().includes(normalizedQuery) ||
        lesson.concepts.some((c) => c.toLowerCase().includes(normalizedQuery))
    );
  }, [normalizedQuery]);

  const filteredRecentlyCompleted = useMemo(() => {
    if (!normalizedQuery) return recentlyCompleted;
    return recentlyCompleted.filter(
      ({ lesson }) =>
        lesson.title.toLowerCase().includes(normalizedQuery) ||
        lesson.number.toLowerCase().includes(normalizedQuery) ||
        lesson.track.toLowerCase().includes(normalizedQuery)
    );
  }, [recentlyCompleted, normalizedQuery]);

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (completionPct / 100) * ringCircumference;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Material 3 Large Top Header Area */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-md-outline-variant/50">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-md-on-surface-variant">
            <span>Learner Progress</span>
            <span aria-hidden="true">·</span>
            <span>MicroPython &amp; ESP32 Curriculum</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalLessons} modules</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-md-on-surface text-balance">
            Learning Dashboard
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {completedCount > 0 && (
            confirmReset ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  title="Confirm Reset Progress"
                  aria-label="Confirm Reset Progress"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-white bg-md-error hover:brightness-110 rounded-full transition-all shrink-0"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  title="Cancel Reset"
                  aria-label="Cancel Reset"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface bg-md-surface border border-md-outline-variant hover:bg-md-surface-container rounded-full transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                title="Reset Progress"
                aria-label="Reset Progress"
                className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-md-on-surface bg-md-surface border border-md-outline-variant hover:bg-md-surface-container rounded-full transition-colors shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )
          )}

          {/* M3 Filled Primary Action */}
          <button
            type="button"
            onClick={() => onOpenLesson(nextLesson.id)}
            title={
              completedCount === 0
                ? 'Start Lesson 01'
                : completedCount === totalLessons
                  ? 'Review Lesson 01'
                  : `Continue Lesson ${nextLesson.number}`
            }
            aria-label={
              completedCount === 0
                ? 'Start Lesson 01'
                : completedCount === totalLessons
                  ? 'Review Lesson 01'
                  : `Continue Lesson ${nextLesson.number}`
            }
            className="m3-pressable inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs font-semibold text-md-on-primary bg-md-primary hover:brightness-110 rounded-full m3-elev-1 transition-all whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{`Lesson ${nextLesson.number}`}</span>
          </button>
        </div>
      </div>

      {/* Dashboard Quick Search Bar (Lessons & Saved Lab Files) */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-md-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && searchQuery) {
                  setSearchQuery('');
                }
              }}
              placeholder="Search lessons or recent projects by title..."
              aria-label="Search lessons or recent projects by title"
              className="w-full min-h-[42px] pl-10 pr-11 py-2 rounded-full bg-md-card border border-md-outline-variant text-sm text-md-on-surface placeholder:text-md-on-surface-variant focus:outline-none focus:border-md-primary transition-colors"
            />
            {isSearching && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="Clear search"
                aria-label="Clear search"
                className="m3-pressable absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-full text-md-on-surface-variant hover:text-md-on-surface hover:bg-md-surface-container transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {isSearching && (
            <div className="text-xs font-mono text-md-on-surface-variant tabular-nums shrink-0">
              {filteredLessons.length} lesson{filteredLessons.length === 1 ? '' : 's'} ·{' '}
              {filteredRecentFiles.length} saved file{filteredRecentFiles.length === 1 ? '' : 's'}
            </div>
          )}
        </div>

        {isSearching && (
          <section
            aria-label="Search results"
            className="bg-md-card rounded-3xl border border-md-outline-variant/60 overflow-hidden"
          >
            {filteredRecentFiles.length === 0 && filteredLessons.length === 0 ? (
              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-md-on-surface">
                    No matching lessons or saved files
                  </p>
                  <p className="text-xs text-md-on-surface-variant">
                    Try another keyword from a lesson title or saved Lab project.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  title="Reset search"
                  aria-label="Reset search"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full bg-md-surface-container text-md-on-surface border border-md-outline-variant hover:bg-md-surface-container-high transition-colors shrink-0 self-start sm:self-center"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="divide-y divide-md-outline-variant/40">
                {filteredRecentFiles.map((file) => {
                  const boardSpec = getBoardById(file.boardId);
                  return (
                    <div
                      key={`search-file-${file.id}`}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-md-surface-container-low transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-md-secondary-container text-md-on-secondary-container flex items-center justify-center shrink-0">
                          <FileCode2 className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-md-on-surface truncate">
                            {file.title}
                          </div>
                          <div className="text-[11px] font-mono text-md-on-surface-variant truncate">
                            Saved File · {boardSpec.name} · {formatCompletedDate(file.updatedAt)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onResumeRecentFile(file)}
                        title={`Resume ${file.title} in Lab`}
                        aria-label={`Resume ${file.title} in ESP32 Lab`}
                        className="m3-pressable inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-full bg-md-primary text-md-on-primary hover:brightness-110 m3-elev-1 transition-all shrink-0"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}

                {filteredLessons.map((lesson) => {
                  const isDone = completedMap.has(lesson.id);
                  return (
                    <div
                      key={`search-lesson-${lesson.id}`}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-md-surface-container-low transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-md-surface-container text-md-primary font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          {lesson.number}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm font-semibold text-md-on-surface truncate">
                              {lesson.title}
                            </span>
                            {isDone && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-md-primary shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] text-md-on-surface-variant truncate">
                            {lesson.track} · {lesson.duration}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenLesson(lesson.id)}
                        title={isDone ? `Revisit ${lesson.title}` : `Start ${lesson.title}`}
                        aria-label={isDone ? `Revisit ${lesson.title}` : `Start ${lesson.title}`}
                        className="m3-pressable inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-full bg-md-surface-container text-md-on-secondary-container hover:bg-md-secondary-container transition-colors shrink-0"
                      >
                        {isDone ? (
                          <RotateCcw className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Top Row: M3 Filled Tonal Summary Card + M3 Outlined Track Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-5 bg-md-surface-container-low rounded-3xl p-6 flex flex-col justify-between gap-6 border border-md-outline-variant/40">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-md-on-surface">
              Overall Course Completion
            </h2>
            <p className="text-sm text-md-on-surface-variant">
              {completedCount === totalLessons
                ? 'All ESP32 and MicroPython modules completed.'
                : `${totalLessons - completedCount} module${totalLessons - completedCount === 1 ? '' : 's'} remaining across ${TRACKS.length} tracks.`}
            </p>
          </div>

          <div className="flex items-center gap-6">
            {/* M3 Circular Progress Indicator */}
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--md-track)"
                  strokeWidth="10"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--md-primary)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-bold text-md-on-surface tabular-nums">
                  {completionPct}%
                </span>
              </div>
            </div>

            <dl className="flex-1 grid grid-cols-2 gap-4 text-xs">
              <div className="pt-2 border-t border-md-outline-variant/50">
                <dt className="text-md-on-surface-variant">Completed</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-md-on-surface tabular-nums">
                  {completedCount} / {totalLessons}
                </dd>
              </div>
              <div className="pt-2 border-t border-md-outline-variant/50">
                <dt className="text-md-on-surface-variant">Time Left</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-md-on-surface tabular-nums">
                  {remainingMinutes} min
                </dd>
              </div>
            </dl>
          </div>

          {/* M3 Linear Progress Indicator */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-md-on-surface-variant tabular-nums">
              <span>Curriculum Progress</span>
              <span className="font-mono font-medium text-md-on-surface">{completionPct}%</span>
            </div>
            <div className="h-2.5 bg-md-track rounded-full overflow-hidden">
              <div
                className="h-full bg-md-primary rounded-full transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 bg-md-card rounded-3xl border border-md-outline-variant/60 p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-md-on-surface">
              Progress by Learning Track
            </h2>
            <button
              type="button"
              onClick={onOpenLab}
              title="Open ESP32 Lab"
              aria-label="Open ESP32 Lab"
              className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-full bg-md-secondary-container text-md-on-secondary-container hover:brightness-95 transition-all shrink-0"
            >
              <Cpu className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-md-outline-variant/40">
            {TRACKS.map((trackName) => {
              const trackLessons = LESSONS.filter((l) => l.track === trackName);
              const doneInTrack = trackLessons.filter((l) => completedMap.has(l.id)).length;
              const trackPct = Math.round((doneInTrack / trackLessons.length) * 100);
              const firstIncomplete =
                trackLessons.find((l) => !completedMap.has(l.id)) ?? trackLessons[0];

              return (
                <div key={trackName} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-sm font-semibold text-md-on-surface">{trackName}</div>
                      <div className="text-xs text-md-on-surface-variant tabular-nums">
                        {doneInTrack} of {trackLessons.length} modules completed · {trackPct}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenLesson(firstIncomplete.id)}
                      title={
                        doneInTrack === trackLessons.length
                          ? `Review ${trackName}`
                          : `Open Lesson ${firstIncomplete.number}`
                      }
                      aria-label={
                        doneInTrack === trackLessons.length
                          ? `Review ${trackName}`
                          : `Open Lesson ${firstIncomplete.number}`
                      }
                      className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] text-md-on-secondary-container bg-md-surface-container hover:bg-md-secondary-container rounded-full transition-colors shrink-0"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="h-2 bg-md-track rounded-full overflow-hidden">
                    <div
                      className="h-full bg-md-primary rounded-full transition-all duration-300"
                      style={{ width: `${trackPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Files (Last 3 Lab Snippets) */}
      <section className="bg-md-card rounded-3xl border border-md-outline-variant/60 overflow-hidden">
        <div className="px-6 py-4 border-b border-md-outline-variant/40 flex items-center justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <h2 className="font-display text-lg font-semibold text-md-on-surface">
              Recent Files
            </h2>
            <p className="text-xs text-md-on-surface-variant">
              Resume your last 3 MicroPython snippets from the ESP32 Lab
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-mono text-md-on-surface-variant tabular-nums">
              {isSearching ? `${filteredRecentFiles.length} / ${recentFiles.length}` : `${recentFiles.length} / 3`}
            </span>
            {recentFiles.length > 0 && (
              <button
                type="button"
                onClick={onClearRecentFiles}
                title="Clear recent files"
                aria-label="Clear recent files"
                className="m3-pressable inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-full text-md-on-surface-variant hover:text-md-on-surface hover:bg-md-surface-container transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {recentFiles.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <FileCode2 className="w-7 h-7 text-md-outline mx-auto" />
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm font-semibold text-md-on-surface">No recent Lab files yet</p>
              <p className="text-xs text-md-on-surface-variant leading-relaxed">
                Open the ESP32 Lab to edit or run a MicroPython script. Your last 3 snippets will appear here for one-tap resume.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLab}
              title="Open ESP32 Lab"
              aria-label="Open ESP32 Lab"
              className="m3-pressable inline-flex items-center justify-center min-w-[44px] min-h-[44px] text-md-on-primary bg-md-primary hover:brightness-110 rounded-full m3-elev-1 transition-all"
            >
              <Cpu className="w-4 h-4" />
            </button>
          </div>
        ) : filteredRecentFiles.length === 0 ? (
          <div className="p-6 text-center text-xs text-md-on-surface-variant">
            No saved Lab files match "{searchQuery.trim()}".
          </div>
        ) : (
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {filteredRecentFiles.slice(0, 3).map((file) => {
              const boardSpec = getBoardById(file.boardId);
              const lineCount = file.code.split('\n').length;
              return (
                <div
                  key={file.id}
                  className="bg-md-surface-container-low rounded-2xl border border-md-outline-variant/50 p-4 flex flex-col justify-between gap-3 min-w-0 hover:border-md-primary/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-md-secondary-container text-md-on-secondary-container flex items-center justify-center shrink-0">
                        <FileCode2 className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-md-on-surface truncate">
                          {file.title}
                        </h3>
                        <div className="text-[11px] text-md-on-surface-variant font-mono tabular-nums truncate">
                          {boardSpec.name} · {lineCount}L · {formatCompletedDate(file.updatedAt)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onResumeRecentFile(file)}
                      title={`Resume ${file.title} in Lab`}
                      aria-label={`Resume ${file.title} in ESP32 Lab`}
                      className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-full bg-md-primary text-md-on-primary hover:brightness-110 m3-elev-1 transition-all shrink-0"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                  </div>

                  <pre className="bg-slate-950 text-slate-200 rounded-xl border border-slate-800 px-3 py-2.5 font-mono text-[11px] leading-relaxed overflow-hidden whitespace-pre-wrap break-all">
                    <code>{snippetPreviewLines(file.code)}</code>
                  </pre>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Completed Modules */}
      <section className="bg-md-card rounded-3xl border border-md-outline-variant/60 overflow-hidden">
        <div className="px-6 py-4 border-b border-md-outline-variant/40 flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg font-semibold text-md-on-surface">
              Recently Completed Modules
            </h2>
            <p className="text-xs text-md-on-surface-variant">
              Verified lessons ordered from most recent to oldest
            </p>
          </div>
          <span className="text-xs font-mono text-md-on-surface-variant tabular-nums">
            {isSearching
              ? `${filteredRecentlyCompleted.length} of ${recentlyCompleted.length}`
              : `${recentlyCompleted.length} completed`}
          </span>
        </div>

        {recentlyCompleted.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <BookOpen className="w-7 h-7 text-md-outline mx-auto" />
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm font-semibold text-md-on-surface">No completed modules yet</p>
              <p className="text-xs text-md-on-surface-variant leading-relaxed">
                Run and verify any lesson in the curriculum to record your completion timestamp and track your ESP32 mastery here.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenLesson(LESSONS[0].id)}
              title="Start Lesson 01"
              aria-label="Start Lesson 01"
              className="m3-pressable inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-xs font-semibold text-md-on-primary bg-md-primary hover:brightness-110 rounded-full m3-elev-1 transition-all"
            >
              <Play className="w-4 h-4" />
              <span>Lesson 01</span>
            </button>
          </div>
        ) : filteredRecentlyCompleted.length === 0 ? (
          <div className="p-6 text-center text-xs text-md-on-surface-variant">
            No completed lessons match "{searchQuery.trim()}".
          </div>
        ) : (
          <ul className="divide-y divide-md-outline-variant/40">
            {filteredRecentlyCompleted.map(({ lesson, completedAt }) => (
              <li
                key={lesson.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-md-surface-container-low transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-md-on-surface-variant">
                    <span className="font-mono font-semibold text-md-primary tabular-nums">
                      Module {lesson.number}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{lesson.track}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {formatCompletedDate(completedAt)}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-md-on-surface">{lesson.title}</div>
                  <div className="text-xs text-md-on-surface-variant font-mono">
                    {lesson.concepts.join(' / ')}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-md-primary">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Completed</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenLesson(lesson.id)}
                    title={`Revisit ${lesson.title}`}
                    aria-label={`Revisit ${lesson.title}`}
                    className="m3-pressable inline-flex items-center justify-center min-w-[38px] min-h-[38px] text-md-on-surface bg-md-surface border border-md-outline-variant hover:bg-md-surface-container rounded-full transition-colors shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Full Curriculum Status Table */}
      <section className="bg-md-card rounded-3xl border border-md-outline-variant/60 overflow-hidden">
        <div className="px-6 py-4 border-b border-md-outline-variant/40 flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-md-on-surface">
            All Curriculum Modules
          </h2>
          <span className="text-xs text-md-on-surface-variant tabular-nums shrink-0">
            {isSearching
              ? `${filteredLessons.length} of ${totalLessons} shown`
              : `${completedCount} of ${totalLessons} verified`}
          </span>
        </div>
        {filteredLessons.length === 0 ? (
          <div className="p-6 text-center text-xs text-md-on-surface-variant">
            No curriculum lessons match "{searchQuery.trim()}".
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-md-surface-container-low text-md-on-surface-variant border-b border-md-outline-variant/40">
                <tr>
                  <th className="py-3 px-6 font-semibold">Module</th>
                  <th className="py-3 px-4 font-semibold">Title</th>
                  <th className="py-3 px-4 font-semibold">Track</th>
                  <th className="py-3 px-4 font-semibold">Est. Time</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-6 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-md-outline-variant/30">
                {filteredLessons.map((lesson) => {
                  const isDone = completedMap.has(lesson.id);
                  return (
                    <tr key={lesson.id} className="hover:bg-md-surface-container-low transition-colors">
                      <td className="py-3 px-6 font-mono font-semibold text-md-on-surface tabular-nums">
                        {lesson.number}
                      </td>
                      <td className="py-3 px-4 font-medium text-md-on-surface">{lesson.title}</td>
                      <td className="py-3 px-4 text-md-on-surface-variant">{lesson.track}</td>
                      <td className="py-3 px-4 font-mono text-md-on-surface-variant tabular-nums">
                        {lesson.duration}
                      </td>
                      <td className="py-3 px-4">
                        {isDone ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-md-primary">
                            <CheckCircle2 className="w-4 h-4" />
                            Completed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-md-on-surface-variant">
                            <Circle className="w-4 h-4" />
                            Not Started
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenLesson(lesson.id)}
                          title={isDone ? `Revisit ${lesson.title}` : `Start ${lesson.title}`}
                          aria-label={isDone ? `Revisit ${lesson.title}` : `Start ${lesson.title}`}
                          className="m3-pressable inline-flex items-center justify-center min-w-[36px] min-h-[36px] text-md-on-secondary-container bg-md-surface-container hover:bg-md-secondary-container rounded-full transition-colors shrink-0"
                        >
                          {isDone ? (
                            <RotateCcw className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
