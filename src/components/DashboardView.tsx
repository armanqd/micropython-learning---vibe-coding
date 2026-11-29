import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  RotateCcw,
  BookOpen,
} from 'lucide-react';
import { LESSONS } from '../data/lessons';
import type { CompletedModuleRecord, Lesson } from '../types/micropython';

interface DashboardViewProps {
  completedRecords: CompletedModuleRecord[];
  onOpenLesson: (lessonId: string) => void;
  onResetProgress: () => void;
  onOpenLab: () => void;
}

const TRACKS: Lesson['track'][] = [
  'MicroPython Syntax',
  'ESP32 Digital & Analog',
  'Sensors, Displays & Wi-Fi',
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

export function DashboardView({
  completedRecords,
  onOpenLesson,
  onResetProgress,
  onOpenLab,
}: DashboardViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);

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

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {completedCount > 0 && (
            confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="m3-pressable min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-md-error hover:brightness-110 rounded-full transition-all whitespace-nowrap shrink-0"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="m3-pressable min-h-[44px] px-4 py-2 text-xs font-medium text-md-on-surface bg-md-surface border border-md-outline-variant hover:bg-md-surface-container rounded-full transition-colors whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="m3-pressable inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-medium text-md-on-surface bg-md-surface border border-md-outline-variant hover:bg-md-surface-container rounded-full transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Progress
              </button>
            )
          )}

          {/* M3 Filled Primary Action */}
          <button
            type="button"
            onClick={() => onOpenLesson(nextLesson.id)}
            className="m3-pressable inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-xs font-semibold text-md-on-primary bg-md-primary hover:brightness-110 rounded-full m3-elev-1 transition-all whitespace-nowrap shrink-0"
          >
            {completedCount === 0
              ? 'Start Lesson 01'
              : completedCount === totalLessons
                ? 'Review Lesson 01'
                : `Continue Lesson ${nextLesson.number}`}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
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
                : `${totalLessons - completedCount} module${totalLessons - completedCount === 1 ? '' : 's'} remaining across 3 tracks.`}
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-md-on-surface">
              Progress by Learning Track
            </h2>
            <button
              type="button"
              onClick={onOpenLab}
              className="m3-pressable min-h-[40px] px-4 py-1.5 rounded-full bg-md-secondary-container text-md-on-secondary-container text-xs font-semibold hover:brightness-95 transition-all whitespace-nowrap"
            >
              Open ESP32 Lab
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-md-on-surface">{trackName}</div>
                      <div className="text-xs text-md-on-surface-variant tabular-nums">
                        {doneInTrack} of {trackLessons.length} modules completed · {trackPct}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenLesson(firstIncomplete.id)}
                      className="m3-pressable min-h-[40px] px-4 py-1.5 text-xs font-semibold text-md-on-secondary-container bg-md-surface-container hover:bg-md-secondary-container rounded-full transition-colors whitespace-nowrap shrink-0"
                    >
                      {doneInTrack === trackLessons.length
                        ? 'Review Track'
                        : `Lesson ${firstIncomplete.number}`}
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
            {recentlyCompleted.length} completed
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
              className="m3-pressable inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-xs font-semibold text-md-on-primary bg-md-primary hover:brightness-110 rounded-full m3-elev-1 transition-all"
            >
              Start Lesson 01
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-md-outline-variant/40">
            {recentlyCompleted.map(({ lesson, completedAt }) => (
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

                <div className="flex items-center gap-3 shrink-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-md-primary">
                    <CheckCircle2 className="w-4 h-4" />
                    Completed
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenLesson(lesson.id)}
                    className="m3-pressable min-h-[40px] px-4 py-1.5 text-xs font-semibold text-md-on-surface bg-md-surface border border-md-outline-variant hover:bg-md-surface-container rounded-full transition-colors whitespace-nowrap"
                  >
                    Revisit
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Full Curriculum Status Table */}
      <section className="bg-md-card rounded-3xl border border-md-outline-variant/60 overflow-hidden">
        <div className="px-6 py-4 border-b border-md-outline-variant/40 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-md-on-surface">
            All Curriculum Modules
          </h2>
          <span className="text-xs text-md-on-surface-variant tabular-nums">
            {completedCount} of {totalLessons} verified
          </span>
        </div>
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
              {LESSONS.map((lesson) => {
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
                        className="m3-pressable min-h-[36px] px-4 py-1.5 text-xs font-semibold text-md-on-secondary-container bg-md-surface-container hover:bg-md-secondary-container rounded-full transition-colors whitespace-nowrap"
                      >
                        {isDone ? 'Revisit' : 'Start'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
