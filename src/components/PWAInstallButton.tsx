import { useState } from 'react';
import { Check, Copy, Download, Package, Smartphone, Terminal, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const APK_BUILD_SCRIPT = `#!/usr/bin/env bash
set -euo pipefail
npm install
npm run build
if [ ! -d "android" ]; then
  npx cap add android
fi
npx cap sync android
cd android && ./gradlew assembleDebug
echo "APK ready at android/app/build/outputs/apk/debug/app-debug.apk"
`;

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [activeMode, setActiveMode] = useState<'webapk' | 'apk'>('apk');
  const [copiedCmd, setCopiedCmd] = useState(false);

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText('npm run apk:build');
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadBuildScript = () => {
    const blob = new Blob([APK_BUILD_SCRIPT], { type: 'text/x-shellscript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'build-micropy-apk.sh';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable && !isInstalled) {
            setActiveMode('webapk');
          }
          setShowGuide(true);
        }}
        title="Install Android APK / App"
        aria-label="Install Android APK or WebAPK"
        className="m3-pressable inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface transition-colors shrink-0"
      >
        <Smartphone className="w-[18px] h-[18px]" />
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-dialog-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="m3-sheet-enter w-full sm:max-w-lg bg-md-surface-container-low rounded-t-[28px] sm:rounded-[28px] p-6 pb-safe m3-elev-3 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-8 h-1 bg-md-outline/40 rounded-full mx-auto sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 id="install-dialog-title" className="font-display text-lg font-bold text-md-on-surface">
                  Install MicroPy Lab on Android
                </h2>
                <p className="text-xs text-md-on-surface-variant">
                  Install directly on Android via Chrome WebAPK or compile a sideloadable APK with Capacitor &amp; Gradle.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container-high transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* M3 Segmented Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-md-surface-container-highest rounded-full">
              <button
                type="button"
                onClick={() => setActiveMode('apk')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-full text-xs font-semibold transition-colors ${
                  activeMode === 'apk'
                    ? 'bg-md-card text-md-on-surface m3-elev-1'
                    : 'text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                <Package className="w-3.5 h-3.5 text-md-primary" />
                Android APK Build
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('webapk')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-full text-xs font-semibold transition-colors ${
                  activeMode === 'webapk'
                    ? 'bg-md-card text-md-on-surface m3-elev-1'
                    : 'text-md-on-surface-variant hover:text-md-on-surface'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 text-md-primary" />
                Instant WebAPK
              </button>
            </div>

            {activeMode === 'apk' ? (
              <div className="space-y-3">
                <div className="bg-md-surface-container rounded-2xl p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-md-on-surface">Capacitor Android Project</span>
                    <span className="font-mono text-[11px] font-semibold text-md-primary">
                      com.micropylab.esp32
                    </span>
                  </div>
                  <p className="text-md-on-surface-variant leading-relaxed">
                    Capacitor config (<code className="font-mono">capacitor.config.ts</code>), APK build script (<code className="font-mono">scripts/build-apk.sh</code>), and GitHub Actions APK CI (<code className="font-mono">.github/workflows/build-android-apk.yml</code>) are ready. Since Android SDK/Gradle are not installed in this cloud preview container, run on a machine with Android Studio / JDK 21 or trigger the CI workflow to output <code className="font-mono">app-debug.apk</code>.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#121619] text-[#E6ECE8] p-3 flex items-center justify-between gap-2 font-mono text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">npm run apk:build</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyCommand()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-sans font-semibold shrink-0"
                  >
                    {copiedCmd ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedCmd ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadBuildScript}
                    className="m3-pressable flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full bg-md-primary text-md-on-primary text-xs font-semibold"
                  >
                    <Download className="w-4 h-4" />
                    Download build-micropy-apk.sh
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {isInstallable && !isInstalled && (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="m3-pressable w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full bg-md-primary text-md-on-primary text-sm font-semibold m3-elev-1"
                  >
                    <Download className="w-4 h-4" />
                    Install Directly to Android
                  </button>
                )}

                {isIOS ? (
                  <ol className="space-y-2 text-xs text-md-on-surface list-decimal list-inside bg-md-surface-container-low rounded-2xl p-4">
                    <li>Tap the <strong>Share</strong> icon in the Safari toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> to launch MicroPy Lab full-screen.</li>
                  </ol>
                ) : (
                  <ol className="space-y-2 text-xs text-md-on-surface list-decimal list-inside bg-md-surface-container-low rounded-2xl p-4">
                    <li>Open the browser menu (<strong>⋮</strong>) in Chrome on Android.</li>
                    <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                    <li>Chrome packages MicroPy Lab as an Android WebAPK with offline lessons, simulator, and 3D workbench.</li>
                  </ol>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="m3-pressable w-full min-h-[42px] rounded-full bg-md-surface-container text-md-on-surface text-xs font-semibold hover:bg-md-surface-container-high transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
