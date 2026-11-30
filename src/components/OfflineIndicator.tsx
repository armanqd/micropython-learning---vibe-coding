import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-4 max-w-[calc(100vw-2rem)] z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-md-on-surface text-md-surface text-xs font-medium m3-elev-3"
    >
      <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
      <span>Offline Mode · Cached lessons &amp; ESP32 simulator active</span>
    </div>
  );
}
