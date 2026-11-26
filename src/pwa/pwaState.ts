export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaStateSnapshot {
  installable: boolean;
  installed: boolean;
  isIOS: boolean;
  offlineReady: boolean;
  needRefresh: boolean;
  swControlled: boolean;
}

type Listener = () => void;

const listeners = new Set<Listener>();
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
let isIOS = false;
let offlineReady = false;
let needRefresh = false;
let updateSwFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;

function computeSnapshot(): PwaStateSnapshot {
  const swControlled =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker.controller);
  return {
    installable: Boolean(deferredPrompt) && !installed,
    installed,
    isIOS,
    offlineReady: offlineReady || swControlled,
    needRefresh,
    swControlled,
  };
}

let cachedSnapshot: PwaStateSnapshot = computeSnapshot();

function refreshSnapshot(): void {
  const next = computeSnapshot();
  if (
    cachedSnapshot.installable !== next.installable ||
    cachedSnapshot.installed !== next.installed ||
    cachedSnapshot.isIOS !== next.isIOS ||
    cachedSnapshot.offlineReady !== next.offlineReady ||
    cachedSnapshot.needRefresh !== next.needRefresh ||
    cachedSnapshot.swControlled !== next.swControlled
  ) {
    cachedSnapshot = next;
  }
}

function notify(): void {
  refreshSnapshot();
  for (const fn of listeners) fn();
}

export function initPwaListeners(
  registerSwHook?: (callbacks: {
    onOfflineReady: () => void;
    onNeedRefresh: (updateFn: (reloadPage?: boolean) => Promise<void>) => void;
  }) => void
): void {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  installed =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  isIOS = /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
  refreshSnapshot();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    notify();
  });

  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    notify();
  });

  if (registerSwHook) {
    registerSwHook({
      onOfflineReady: () => {
        offlineReady = true;
        notify();
      },
      onNeedRefresh: (fn) => {
        updateSwFn = fn;
        needRefresh = true;
        notify();
      },
    });
  }
}

export async function consumeInstallPrompt(
  promptEvent: BeforeInstallPromptEvent | null
): Promise<{ consumed: boolean; outcome: 'accepted' | 'dismissed' | 'unavailable' }> {
  if (!promptEvent) return { consumed: false, outcome: 'unavailable' };
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    return { consumed: true, outcome };
  } catch {
    return { consumed: true, outcome: 'dismissed' };
  }
}

export async function triggerPwaInstall(): Promise<boolean> {
  const evt = deferredPrompt;
  // Consume one-shot browser prompt unconditionally so it is never re-invoked cleanly
  deferredPrompt = null;
  notify();

  const res = await consumeInstallPrompt(evt);
  if (res.outcome === 'accepted') {
    installed = true;
    notify();
    return true;
  }
  return false;
}

export async function applySwUpdate(): Promise<void> {
  if (!updateSwFn) return;
  needRefresh = false;
  notify();
  await updateSwFn(true);
}

export function getPwaSnapshot(): PwaStateSnapshot {
  return cachedSnapshot;
}

export function subscribePwa(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
