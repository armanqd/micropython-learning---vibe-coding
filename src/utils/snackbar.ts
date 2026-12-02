export type SnackbarTone = 'default' | 'success' | 'error';

export interface SnackbarOptions {
  message: string;
  tone?: SnackbarTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

export interface SnackbarEventPayload extends SnackbarOptions {
  id: string;
}

const SNACKBAR_EVENT = 'micropy:snackbar';

export function showSnackbar(options: SnackbarOptions | string): void {
  if (typeof window === 'undefined') return;
  const normalized: SnackbarOptions =
    typeof options === 'string' ? { message: options } : options;
  const payload: SnackbarEventPayload = {
    ...normalized,
    id: `sb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  };
  window.dispatchEvent(new CustomEvent<SnackbarEventPayload>(SNACKBAR_EVENT, { detail: payload }));
}

export function subscribeSnackbar(
  listener: (payload: SnackbarEventPayload) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<SnackbarEventPayload>;
    if (custom.detail?.message) {
      listener(custom.detail);
    }
  };
  window.addEventListener(SNACKBAR_EVENT, handler);
  return () => window.removeEventListener(SNACKBAR_EVENT, handler);
}
