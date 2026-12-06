import { useState } from 'react';
import { Download, MonitorDown } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { DesktopDownloadModal } from './DesktopDownloadModal';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className={
          compact
            ? 'w-full px-3 py-2 text-xs font-medium text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0'
            : 'px-4 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0'
        }
      >
        {isInstallable ? (
          <MonitorDown className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>Download Desktop App</span>
      </button>

      <DesktopDownloadModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
