import { useMemo, useState } from 'react';
import {
  Search,
  Play,
  Download,
  Check,
  Copy,
  Cpu,
  Cable,
  Clock,
  FolderKanban,
  X,
  FileCode2,
  RotateCcw,
} from 'lucide-react';
import { getBoardById } from '../data/esp32Boards';
import {
  PROJECT_LIBRARY,
  type MicroPythonProject,
  type ProjectCategory,
  type ProjectDifficulty,
} from '../data/projectLibrary';
import type { Esp32BoardId, RecentLabSnippet } from '../types/micropython';
import { BoardSelector } from './BoardSelector';

interface ProjectsViewProps {
  selectedBoardId: Esp32BoardId;
  onSelectBoard: (id: Esp32BoardId) => void;
  onOpenInLab: (code: string) => void;
  recentFiles?: RecentLabSnippet[];
  onResumeRecentFile?: (snippet: RecentLabSnippet) => void;
}

const CATEGORIES: Array<'All' | ProjectCategory> = [
  'All',
  'Lighting & PWM',
  'Sensors & Telemetry',
  'Displays & UI',
  'Smart Home',
  'Wireless & IoT',
];

const DIFFICULTIES: Array<'All' | ProjectDifficulty> = [
  'All',
  'Beginner',
  'Intermediate',
  'Advanced',
];

export function ProjectsView({
  selectedBoardId,
  onSelectBoard,
  onOpenInLab,
  recentFiles = [],
  onResumeRecentFile,
}: ProjectsViewProps) {
  const board = useMemo(() => getBoardById(selectedBoardId), [selectedBoardId]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProjectCategory>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<'All' | ProjectDifficulty>('All');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(PROJECT_LIBRARY[0].id);
  const [copiedCode, setCopiedCode] = useState(false);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PROJECT_LIBRARY.filter((proj) => {
      if (selectedCategory !== 'All' && proj.category !== selectedCategory) return false;
      if (selectedDifficulty !== 'All' && proj.difficulty !== selectedDifficulty) return false;
      if (!q) return true;
      return (
        proj.title.toLowerCase().includes(q) ||
        proj.summary.toLowerCase().includes(q) ||
        proj.category.toLowerCase().includes(q) ||
        proj.components.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, selectedCategory, selectedDifficulty]);

  const filteredRecentFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return recentFiles;
    return recentFiles.filter((file) => {
      const boardName = getBoardById(file.boardId).name.toLowerCase();
      return file.title.toLowerCase().includes(q) || boardName.includes(q);
    });
  }, [recentFiles, searchQuery]);

  const activeProject: MicroPythonProject =
    filteredProjects.find((p) => p.id === selectedProjectId) ??
    filteredProjects[0] ??
    PROJECT_LIBRARY[0];

  const wiringRows = useMemo(() => activeProject.getWiring(board), [activeProject, board]);
  const mappedCode = useMemo(() => activeProject.getCode(board), [activeProject, board]);

  const handleDownloadProjectPy = () => {
    const slug = activeProject.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const blob = new Blob([mappedCode], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'project'}_${board.id}.py`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyProjectCode = async () => {
    try {
      await navigator.clipboard.writeText(mappedCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Header */}
      <div className="space-y-4 pb-5 border-b border-md-outline-variant/50">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-md-on-surface-variant">
              <span>Starter Blueprints</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{PROJECT_LIBRARY.length} Hardware Projects</span>
              <span aria-hidden="true">·</span>
              <span>Auto-Mapped to {board.name}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-md-on-surface text-balance">
              MicroPython &amp; ESP32 Project Library
            </h1>
          </div>

          <BoardSelector
            selectedBoardId={selectedBoardId}
            onSelectBoard={onSelectBoard}
            variant="select"
          />
        </div>

        {/* Search + Filter Controls */}
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-md-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && searchQuery) {
                  setSearchQuery('');
                }
              }}
              placeholder="Search projects or saved Lab files by title..."
              aria-label="Search projects or saved Lab files by title"
              className="w-full min-h-[46px] pl-11 pr-11 py-2 rounded-full bg-md-surface-container-high text-sm text-md-on-surface placeholder:text-md-on-surface-variant focus:outline-none focus:ring-2 focus:ring-md-primary transition-colors"
            />
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="Clear search"
                aria-label="Clear search"
                className="m3-pressable absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-9 h-9 rounded-full text-md-on-surface-variant hover:text-md-on-surface hover:bg-md-surface-container-highest transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1 p-1 bg-md-surface-container-high rounded-full self-start max-w-full">
            {DIFFICULTIES.map((diff) => {
              const active = selectedDifficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setSelectedDifficulty(diff)}
                  className={`min-h-[36px] px-3.5 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-md-card text-md-on-surface m3-elev-1'
                      : 'text-md-on-surface-variant hover:text-md-on-surface'
                  }`}
                >
                  {diff}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-2 -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`m3-pressable inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-md-secondary-container text-md-on-secondary-container'
                    : 'bg-md-surface-container-low text-md-on-surface-variant border border-md-outline-variant/60 hover:bg-md-surface-container hover:text-md-on-surface'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5" />}
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Saved Lab Files matching search */}
      {filteredRecentFiles.length > 0 && (
        <section className="bg-md-card rounded-[24px] border border-md-outline-variant/50 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-md-on-surface">
              Saved Lab Projects
            </h2>
            <span className="text-xs font-mono text-md-on-surface-variant tabular-nums">
              {filteredRecentFiles.length} saved
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {filteredRecentFiles.slice(0, 3).map((file) => {
              const fileBoard = getBoardById(file.boardId);
              const lineCount = file.code.split('\n').length;
              return (
                <div
                  key={file.id}
                  className="bg-md-surface-container-low rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2.5 min-w-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-md-secondary-container text-md-on-secondary-container flex items-center justify-center shrink-0">
                      <FileCode2 className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-md-on-surface truncate">
                        {file.title}
                      </div>
                      <div className="text-[11px] font-mono text-md-on-surface-variant tabular-nums truncate">
                        {fileBoard.name} · {lineCount}L
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onResumeRecentFile ? onResumeRecentFile(file) : onOpenInLab(file.code)
                    }
                    title={`Open ${file.title} in Lab`}
                    aria-label={`Open ${file.title} in ESP32 Lab`}
                    className="m3-pressable inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-full bg-md-primary text-md-on-primary hover:brightness-110 m3-elev-1 transition-all shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split: Project Cards + Active Blueprint Detail */}
      {filteredProjects.length === 0 ? (
        <div className="bg-md-card rounded-3xl border border-md-outline-variant/60 p-10 text-center space-y-3">
          <FolderKanban className="w-8 h-8 text-md-outline mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-md-on-surface">
              No matching blueprints found
            </h2>
            <p className="text-xs text-md-on-surface-variant">
              Reset filters to browse all {PROJECT_LIBRARY.length} ESP32 hardware projects.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setSelectedDifficulty('All');
            }}
            title="Reset project filters"
            aria-label="Reset project filters"
            className="m3-pressable inline-flex items-center justify-center min-w-[42px] min-h-[42px] rounded-full bg-md-primary text-md-on-primary hover:brightness-110 m3-elev-1 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Project Catalog Cards */}
          <div className="lg:col-span-5 min-w-0 space-y-3">
            {filteredProjects.map((proj) => {
              const selected = proj.id === activeProject.id;
              const recommended = proj.recommendedBoards.includes(board.id);
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => setSelectedProjectId(proj.id)}
                  className={`m3-pressable w-full text-left p-5 rounded-3xl border transition-colors space-y-2.5 ${
                    selected
                      ? 'bg-md-secondary-container/65 border-md-primary m3-elev-1'
                      : 'bg-md-card border-md-outline-variant/60 hover:bg-md-surface-container-low'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-md-on-surface-variant">
                    <span className="truncate">
                      {proj.category} · {proj.difficulty}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                      <Clock className="w-3 h-3" />
                      {proj.duration}
                    </span>
                  </div>

                  <h2 className="font-display text-base font-bold text-md-on-surface">
                    {proj.title}
                  </h2>

                  <p className="text-xs text-md-on-surface-variant leading-relaxed">
                    {proj.summary}
                  </p>

                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-md-on-surface-variant">
                    <span className="truncate">{proj.components.join(' · ')}</span>
                    <span
                      className={
                        recommended ? 'text-md-primary font-semibold shrink-0' : 'shrink-0'
                      }
                    >
                      {recommended ? `${board.name} Verified` : 'Adaptable Pinout'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Selected Project Workbench */}
          <div className="lg:col-span-7 min-w-0 bg-md-card rounded-3xl border border-md-outline-variant/60 p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-md-outline-variant/40">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-md-on-surface-variant">
                  <span>{activeProject.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProject.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{activeProject.duration}</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-md-on-surface">
                  {activeProject.title}
                </h2>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadProjectPy}
                  title="Download .py"
                  aria-label="Download project .py file"
                  className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full bg-md-surface-container text-md-on-surface border border-md-outline-variant hover:bg-md-surface-container-high transition-colors shrink-0"
                >
                  <Download className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenInLab(mappedCode)}
                  title="Open & Run in Lab"
                  aria-label="Open and run project in ESP32 Lab"
                  className="m3-pressable inline-flex items-center justify-center min-w-[42px] min-h-[42px] rounded-full bg-md-primary text-md-on-primary hover:brightness-110 m3-elev-1 transition-all shrink-0"
                >
                  <Play className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-sm text-md-on-surface-variant leading-relaxed">
              {activeProject.summary}
            </p>

            {/* Bill of Materials */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-md-on-surface">Required Components</div>
              <div className="text-xs font-mono text-md-on-surface-variant">
                {activeProject.components.join('  /  ')}
              </div>
            </div>

            {/* Pin Mapping Table for Selected ESP32 Board */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-md-on-surface">
                  <Cable className="w-3.5 h-3.5 text-md-primary" />
                  {board.name} Pin Mapping
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-mono text-md-on-surface-variant">
                  <Cpu className="w-3.5 h-3.5" />
                  {board.maxFreqMhz} MHz
                </span>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-md-outline-variant/50">
                <table className="w-full text-left text-xs">
                  <thead className="bg-md-surface-container-low text-md-on-surface-variant border-b border-md-outline-variant/40">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Component Pin</th>
                      <th className="py-2.5 px-4 font-semibold">{board.name} Pin</th>
                      <th className="py-2.5 px-4 font-semibold">Electrical Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-md-outline-variant/30">
                    {wiringRows.map((row) => (
                      <tr key={row.component}>
                        <td className="py-2.5 px-4 font-medium text-md-on-surface">
                          {row.component}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-md-primary">
                          {row.boardPin}
                        </td>
                        <td className="py-2.5 px-4 text-md-on-surface-variant">{row.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Build Steps */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-md-on-surface">Build &amp; Test Steps</div>
              <ol className="space-y-1.5 text-sm text-md-on-surface-variant list-decimal list-inside">
                {activeProject.steps.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </div>

            {/* Auto-Mapped MicroPython Code Preview */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 bg-slate-900/90 border-b border-slate-800">
                <span className="font-mono text-[11px] font-medium text-slate-400">
                  {board.name} · main.py
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyProjectCode()}
                  title={copiedCode ? 'Copied to Clipboard!' : 'Copy to Clipboard'}
                  aria-label="Copy project source to clipboard"
                  className="m3-pressable inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors shrink-0"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-300" />
                  )}
                </button>
              </div>
              <pre className="p-4 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto max-h-72">
                <code>{mappedCode}</code>
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
