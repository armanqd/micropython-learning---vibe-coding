import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Download,
  FileCode2,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { VfsFile } from '../types/micropython';

interface FileBrowserPanelProps {
  files: VfsFile[];
  onCreateFile: (path: string, content: string) => void;
  onImportLocalFile: (path: string, content: string) => void;
  onDeleteFile: (path: string) => void;
  onOpenPyInEditor: (file: VfsFile) => void;
}

export function FileBrowserPanel({
  files,
  onCreateFile,
  onImportLocalFile,
  onDeleteFile,
  onOpenPyInEditor,
}: FileBrowserPanelProps) {
  const [partitionFilter, setPartitionFilter] = useState<'all' | 'flash' | 'sd'>('all');
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? '');
  const [newPathInput, setNewPathInput] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const visibleFiles = useMemo(() => {
    return files
      .filter((f) => partitionFilter === 'all' || f.storage === partitionFilter)
      .sort((a, b) => a.path.localeCompare(b.path));
  }, [files, partitionFilter]);

  const selectedFile =
    files.find((f) => f.path === selectedPath) ?? visibleFiles[0] ?? null;

  const csvRows = useMemo(() => {
    if (!selectedFile || !selectedFile.path.toLowerCase().endsWith('.csv')) return null;
    const lines = selectedFile.content
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.map((line) => line.split(',').map((cell) => cell.trim()));
  }, [selectedFile]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    const text = await file.text();
    const targetDir = file.name.endsWith('.csv') ? '/sd' : '/flash';
    const fullPath = `${targetDir}/${file.name}`;
    onImportLocalFile(fullPath, text);
    setSelectedPath(fullPath);
    e.target.value = '';
  };

  const handleDownloadSelected = () => {
    if (!selectedFile) return;
    const name = selectedFile.path.split('/').pop() || 'file.txt';
    const blob = new Blob([selectedFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  };

  return (
    <div className="bg-md-card rounded-3xl border border-md-outline-variant/60 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-md-outline-variant/40">
        <div className="flex items-center gap-2 min-w-0">
          <HardDrive className="w-4 h-4 text-md-primary shrink-0" />
          <h3 className="font-display text-base font-semibold text-md-on-surface truncate">
            LittleFS (/flash) &amp; MicroSD (/sd) Browser
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className="min-h-[32px] px-2.5 rounded-xl bg-md-secondary-container text-md-on-secondary-container text-xs font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="min-h-[32px] px-2.5 rounded-xl bg-md-surface-container-low border border-md-outline-variant text-md-on-surface text-xs font-semibold inline-flex items-center gap-1 hover:bg-md-surface-container"
          >
            <Upload className="w-3.5 h-3.5 text-md-primary" />
            <span>Import</span>
          </button>
          <input
            ref={uploadInputRef}
            type="file"
            accept=".py,.csv,.json,.txt"
            onChange={(e) => void handleUpload(e)}
            className="hidden"
          />
        </div>
      </div>

      {showNewForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const raw = newPathInput.trim();
            if (!raw) return;
            const path = raw.startsWith('/') ? raw : `/flash/${raw}`;
            onCreateFile(
              path,
              path.endsWith('.py')
                ? '# New MicroPython module\n'
                : path.endsWith('.csv')
                  ? 'timestamp_ms,value\n'
                  : ''
            );
            setSelectedPath(path);
            setNewPathInput('');
            setShowNewForm(false);
          }}
          className="flex flex-wrap items-center gap-2 bg-md-surface-container-low p-2.5 rounded-2xl border border-md-outline-variant/50"
        >
          <input
            type="text"
            value={newPathInput}
            onChange={(e) => setNewPathInput(e.target.value)}
            placeholder="/flash/sensors.py or /sd/log.csv"
            className="flex-1 min-w-[160px] min-h-[34px] px-3 rounded-xl bg-md-card border border-md-outline-variant text-xs font-mono text-md-on-surface focus:outline-none focus:border-md-primary"
          />
          <button
            type="submit"
            className="min-h-[34px] px-3 rounded-xl bg-md-primary text-md-on-primary text-xs font-semibold"
          >
            Create File
          </button>
        </form>
      )}

      {/* Partition switcher */}
      <div className="flex flex-wrap items-center gap-1.5">
        {([
          { id: 'all' as const, label: `All (${files.length})` },
          { id: 'flash' as const, label: `/flash (${files.filter((f) => f.storage === 'flash').length})` },
          { id: 'sd' as const, label: `/sd (${files.filter((f) => f.storage === 'sd').length})` },
        ]).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPartitionFilter(tab.id)}
            className={`px-3 py-1 rounded-xl text-xs font-mono font-semibold border transition-colors ${
              partitionFilter === tab.id
                ? 'bg-md-primary text-md-on-primary border-md-primary'
                : 'bg-md-surface-container-low text-md-on-surface-variant border-md-outline-variant hover:text-md-on-surface'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* File List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-0.5">
        {visibleFiles.map((file) => {
          const active = selectedFile?.path === file.path;
          const isCsv = file.path.toLowerCase().endsWith('.csv');
          return (
            <button
              key={file.path}
              type="button"
              onClick={() => setSelectedPath(file.path)}
              className={`text-left px-3 py-2 rounded-xl border transition-colors flex items-center justify-between gap-2 min-w-0 ${
                active
                  ? 'bg-md-secondary-container text-md-on-secondary-container border-md-primary'
                  : 'bg-md-surface-container-low text-md-on-surface border-md-outline-variant/50 hover:bg-md-surface-container'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {isCsv ? (
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <FileCode2 className="w-4 h-4 text-md-primary shrink-0" />
                )}
                <span className="font-mono text-xs truncate">{file.path}</span>
              </div>
              <span className="font-mono text-[10px] opacity-75 shrink-0 tabular-nums">
                {file.content.length}B
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected File Preview */}
      {selectedFile && (
        <div className="rounded-2xl border border-md-outline-variant/60 bg-md-surface-container-low overflow-hidden">
          <div className="px-3.5 py-2 border-b border-md-outline-variant/40 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-md-on-surface truncate">
              {selectedFile.path}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {selectedFile.path.endsWith('.py') && (
                <button
                  type="button"
                  onClick={() => onOpenPyInEditor(selectedFile)}
                  className="px-2.5 py-1 rounded-lg bg-md-primary text-md-on-primary text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  <FolderOpen className="w-3 h-3" />
                  <span>Open in Editor</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadSelected}
                className="px-2 py-1 rounded-lg bg-md-card border border-md-outline-variant text-md-on-surface text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteFile(selectedFile.path)}
                title={`Delete ${selectedFile.path}`}
                aria-label={`Delete ${selectedFile.path}`}
                className="p-1.5 rounded-lg bg-md-card border border-md-outline-variant text-md-error hover:bg-md-error-container"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {csvRows && csvRows.length > 0 ? (
            <div className="max-h-52 overflow-auto">
              <table className="w-full text-left font-mono text-[11px] tabular-nums">
                <thead className="bg-md-card border-b border-md-outline-variant/50 text-md-on-surface-variant sticky top-0">
                  <tr>
                    {csvRows[0].map((hdr, idx) => (
                      <th key={idx} className="px-3 py-1.5 font-semibold whitespace-nowrap">
                        {hdr}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-md-outline-variant/30">
                  {csvRows.slice(1).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-md-card/60">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-1.5 text-md-on-surface whitespace-nowrap">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <pre className="p-3 font-mono text-[11px] text-slate-200 bg-slate-950 max-h-52 overflow-auto whitespace-pre-wrap break-words">
              <code>{selectedFile.content || '# (empty file)'}</code>
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
