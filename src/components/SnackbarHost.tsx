import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { subscribeSnackbar, type SnackbarEventPayload } from '../utils/snackbar';

export function SnackbarHost() {
  const [active, setActive] = useState<SnackbarEventPayload | null>(null);
  const timerRef = useRef<number | null>(null);

  const dismiss = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setActive(null);
  };

  useEffect(() => {
    return subscribeSnackbar((payload) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      setActive(payload);
      const duration = payload.durationMs ?? 3200;
      timerRef.current = window.setTimeout(() => {
        setActive(null);
        timerRef.current = null;
      }, duration);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!active) return null;

  const isError = active.tone === 'error';
  const isSuccess = active.tone === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[70] flex justify-center pointer-events-none"
    >
      <div
        className={`m3-sheet-enter pointer-events-auto w-full sm:w-auto sm:min-w-[300px] max-w-md rounded-2xl px-4 py-3 m3-elev-3 flex items-center justify-between gap-3 ${
          isError
            ? 'bg-md-error-container text-md-on-error-container'
            : 'bg-md-on-surface text-md-surface'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isError ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : isSuccess ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 dark:text-emerald-700" />
          ) : (
            <Info className="w-4 h-4 shrink-0 opacity-80" />
          )}
          <span className="text-xs sm:text-[13px] font-medium leading-snug truncate">
            {active.message}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {active.actionLabel && active.onAction && (
            <button
              type="button"
              onClick={() => {
                active.onAction?.();
                dismiss();
              }}
              className={`min-h-[32px] px-2.5 rounded-full text-xs font-bold transition-opacity hover:opacity-85 ${
                isError ? 'text-md-error' : 'text-md-primary-container dark:text-md-primary'
              }`}
            >
              {active.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss notification"
            className="min-w-[32px] min-h-[32px] rounded-full inline-flex items-center justify-center opacity-75 hover:opacity-100 transition-opacity"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
