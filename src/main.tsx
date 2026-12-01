import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { ToastProvider } from './components/Toast.tsx';
import './index.css';

const RELOAD_GUARD_KEY = 'absensi_last_reloaded_build';

let swRegistration: ServiceWorkerRegistration | undefined;
let reloadingForSw = false;

function safeSessionGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore restricted iframe / private browsing storage errors
  }
}

async function checkLatestBuildVersion() {
  if (typeof window === 'undefined' || !navigator.onLine || import.meta.env.DEV) return;
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return;
    const data = (await res.json()) as { buildId?: string };
    const serverBuildId = data?.buildId;
    if (
      serverBuildId &&
      typeof __APP_BUILD_ID__ !== 'undefined' &&
      serverBuildId !== __APP_BUILD_ID__
    ) {
      if (swRegistration) {
        await swRegistration.update().catch(() => {});
      }
      const alreadyReloaded = safeSessionGet(RELOAD_GUARD_KEY);
      if (alreadyReloaded !== serverBuildId && !reloadingForSw) {
        safeSessionSet(RELOAD_GUARD_KEY, serverBuildId);
        reloadingForSw = true;
        window.location.reload();
      }
    }
  } catch {
    // Ignore transient network errors while offline
  }
}

if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    // Unregister any stale dev service worker so dev preview always loads cleanly
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((reg) => {
          const scriptUrl =
            reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
          if (scriptUrl.includes('dev-sw.js') || scriptUrl.includes('sw.js')) {
            void reg.unregister().catch(() => {});
          }
        });
      })
      .catch(() => {});
  } else {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Only reload when an existing controller is replaced by a newer version
      if (!hadController || reloadingForSw) return;
      reloadingForSw = true;
      window.location.reload();
    });

    try {
      registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          swRegistration = registration;
          if (!registration) return;

          const triggerUpdate = () => {
            registration.update().catch(() => {});
            void checkLatestBuildVersion();
          };

          window.setInterval(triggerUpdate, 5 * 60 * 1000);
          window.addEventListener('online', triggerUpdate);
        },
        onRegisterError(err) {
          console.warn('Service worker registration skipped:', err);
        },
      });
    } catch (err) {
      console.warn('Service worker setup skipped:', err);
    }
  }
}

// Recover cleanly once if a stale cached chunk fails to load after deployment
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    const guardKey = 'sinyiur_preload_retry';
    if (!safeSessionGet(guardKey)) {
      safeSessionSet(guardKey, '1');
      window.location.reload();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <ToastProvider>
      <App />
    </ToastProvider>
  </ErrorBoundary>
);
