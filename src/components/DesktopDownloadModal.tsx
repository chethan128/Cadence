import { useMemo, useState } from 'react';
import { Check, Download, MonitorDown, Package, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  DESKTOP_PLATFORMS,
  detectDesktopPlatform,
  downloadVerifiedDesktopZip,
  type DesktopPlatform,
} from '../utils/desktopPackage';

interface DesktopDownloadModalProps {
  open: boolean;
  onClose: () => void;
}

const PLATFORM_ORDER: DesktopPlatform[] = ['windows', 'macos', 'linux'];

export function DesktopDownloadModal({ open, onClose }: DesktopDownloadModalProps) {
  const detectedPlatform = useMemo(
    () =>
      typeof navigator !== 'undefined'
        ? detectDesktopPlatform(navigator.userAgent)
        : 'windows',
    []
  );
  const [selectedPlatform, setSelectedPlatform] = useState<DesktopPlatform>(detectedPlatform);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { isInstallable, install } = usePWAInstall();

  if (!open) return null;

  const activeMeta = DESKTOP_PLATFORMS[selectedPlatform];

  const handlePlatformDownload = async (platform: DesktopPlatform) => {
    const meta = DESKTOP_PLATFORMS[platform];
    setDownloadingKey(platform);
    setErrorMessage(null);
    try {
      const res = await downloadVerifiedDesktopZip({
        downloadPath: meta.downloadPath,
        fileName: meta.fileName,
        origin: window.location.origin,
        fallbackPlatform: platform,
      });
      const sizeLabel =
        res.byteSize >= 1024 * 1024
          ? `${(res.byteSize / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(res.byteSize / 1024))} KB`;
      setStatusMessage(`Downloaded verified archive ${res.fileName} (${sizeLabel}).`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to download desktop archive.');
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleElectronDownload = async () => {
    setDownloadingKey('electron');
    setErrorMessage(null);
    try {
      const res = await downloadVerifiedDesktopZip({
        downloadPath: '/downloads/cadence-desktop-electron.zip',
        fileName: 'Cadence-Electron-Desktop.zip',
        origin: window.location.origin,
      });
      const sizeLabel = `${(res.byteSize / (1024 * 1024)).toFixed(1)} MB`;
      setStatusMessage(
        `Downloaded verified archive ${res.fileName} (${sizeLabel}) — extract and run Start-Cadence for your OS.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to download Electron kit.');
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleBrowserInstall = async () => {
    const accepted = await install();
    if (accepted) {
      setStatusMessage('Cadence installed as a standalone desktop window.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-desktop-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="download-desktop-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Download Cadence Desktop App
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Download a self-contained offline desktop app for Windows, macOS, or Linux, or download the Electron bundle.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
          >
            {errorMessage}
          </div>
        )}

        {/* Platform selector tabs */}
        <div className="space-y-3">
          <div
            role="tablist"
            aria-label="Choose operating system"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            {PLATFORM_ORDER.map((platform) => {
              const meta = DESKTOP_PLATFORMS[platform];
              const isSelected = selectedPlatform === platform;
              return (
                <button
                  key={platform}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedPlatform(platform)}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {meta.label}
                  {platform === detectedPlatform ? ' (Detected)' : ''}
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {activeMeta.label} Desktop App Package
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeMeta.summary}
                </p>
              </div>
              <button
                type="button"
                disabled={downloadingKey === selectedPlatform}
                onClick={() => void handlePlatformDownload(selectedPlatform)}
                className="px-4 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {downloadingKey === selectedPlatform
                    ? 'Preparing ZIP...'
                    : `Download for ${activeMeta.label} (.zip)`}
                </span>
              </button>
            </div>

            <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
              {activeMeta.instructions.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </div>

        {/* Full Offline Electron Bundle */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Package className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Full Offline Electron Desktop Kit</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete production build + Electron shell + builder config for offline launch or packaging (.exe / .dmg / .AppImage).
            </p>
          </div>
          <button
            type="button"
            disabled={downloadingKey === 'electron'}
            onClick={() => void handleElectronDownload()}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>
              {downloadingKey === 'electron' ? 'Preparing ZIP...' : 'Download Electron Kit (.zip)'}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          {isInstallable ? (
            <button
              type="button"
              onClick={() => void handleBrowserInstall()}
              className="px-4 py-2 text-xs font-medium text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <MonitorDown className="w-3.5 h-3.5 shrink-0" />
              <span>Or Install Instantly in Browser</span>
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Works on Windows 10/11, macOS 11+, and Linux desktops.
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
