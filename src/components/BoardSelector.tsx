import { Cpu } from 'lucide-react';
import { ESP32_BOARDS } from '../data/esp32Boards';
import type { Esp32BoardId } from '../types/micropython';

interface BoardSelectorProps {
  selectedBoardId: Esp32BoardId;
  onSelectBoard: (id: Esp32BoardId) => void;
  variant?: 'chips' | 'select';
}

export function BoardSelector({
  selectedBoardId,
  onSelectBoard,
  variant = 'chips',
}: BoardSelectorProps) {
  if (variant === 'select') {
    return (
      <div className="inline-flex max-w-full min-w-0 items-center gap-2 bg-md-surface-container-high/80 hover:bg-md-surface-container-high rounded-full px-3.5 py-1.5 min-h-[40px] transition-colors">
        <Cpu className="w-4 h-4 text-md-primary shrink-0" />
        <label htmlFor="esp-board-select" className="sr-only">
          Select ESP32 Board
        </label>
        <select
          id="esp-board-select"
          value={selectedBoardId}
          onChange={(e) => onSelectBoard(e.target.value as Esp32BoardId)}
          className="min-w-0 max-w-full bg-transparent text-xs font-semibold text-md-on-surface focus:outline-none cursor-pointer pr-1 truncate"
        >
          {ESP32_BOARDS.map((b) => (
            <option key={b.id} value={b.id} className="bg-md-card text-md-on-surface">
              {b.name} ({b.maxFreqMhz} MHz)
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div
      className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-2 -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5"
      role="group"
      aria-label="ESP32 Board Family"
    >
      {ESP32_BOARDS.map((board) => {
        const active = board.id === selectedBoardId;
        return (
          <button
            key={board.id}
            type="button"
            onClick={() => onSelectBoard(board.id)}
            aria-pressed={active}
            className={`m3-pressable min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              active
                ? 'bg-md-secondary-container text-md-on-secondary-container'
                : 'bg-md-surface-container-low text-md-on-surface-variant border border-md-outline-variant/60 hover:bg-md-surface-container hover:text-md-on-surface'
            }`}
          >
            {board.name}
          </button>
        );
      })}
    </div>
  );
}
