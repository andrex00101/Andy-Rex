import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import {
  applySwUpdate,
  getPwaSnapshot,
  subscribePwa,
  triggerPwaInstall,
} from '../pwa/pwaState';

export function usePWAInstall() {
  const snap = useSyncExternalStore(subscribePwa, getPwaSnapshot, getPwaSnapshot);
  return {
    isInstallable: snap.installable,
    isInstalled: snap.installed,
    isIOS: snap.isIOS,
    offlineReady: snap.offlineReady,
    needRefresh: snap.needRefresh,
    swControlled: snap.swControlled,
    install: triggerPwaInstall,
    applyUpdate: applySwUpdate,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return isOnline;
}

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, needRefresh, install, applyUpdate } =
    usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  useEffect(() => {
    if (!showIOSModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSModal]);

  if (needRefresh) {
    return (
      <button
        type="button"
        onClick={() => void applyUpdate()}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        {compact ? 'Update' : 'Update App Ready'}
      </button>
    );
  }

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        {compact ? 'Install' : 'Install Offline App'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSModal(true)}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Install on iOS
        </button>

        {showIOSModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-heading"
          >
            <div className="w-full max-w-sm rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <h3
                  id="ios-install-heading"
                  className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
                >
                  Install Offline on iOS
                </h3>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setShowIOSModal(false)}
                  aria-label="Close iOS install guide"
                  className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari.
                <br />
                2. Choose <strong>Add to Home Screen</strong>.
                <br />
                3. Launch anytime—100% offline with IndexedDB saves.
              </p>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { swControlled, offlineReady } = usePWAInstall();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-4 left-4 z-40 flex items-center gap-2 rounded-md bg-neutral-900 dark:bg-neutral-100 text-neutral-100 dark:text-neutral-900 px-3 py-1.5 text-xs font-medium shadow-md border border-neutral-700 dark:border-neutral-300"
    >
      <WifiOff className="w-3.5 h-3.5" />
      <span>
        {swControlled || offlineReady
          ? 'Offline Mode Verified · Local Engine & IndexedDB Ready'
          : 'Network Offline · Local Saves Active (Service Worker not yet active)'}
      </span>
    </div>
  );
};
