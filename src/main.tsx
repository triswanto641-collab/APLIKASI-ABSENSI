import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { ToastProvider } from './components/Toast.tsx';
import './index.css';

const RELOAD_GUARD_KEY = 'absensi_last_reloaded_build';

let swRegistration: ServiceWorkerRegistration | undefined;
let reloadingForSw = false;

async function checkLatestBuildVersion() {
  if (typeof window === 'undefined' || !navigator.onLine) return;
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
      serverBuildId !== __APP_BUILD_ID__ &&
      !import.meta.env.DEV
    ) {
      if (swRegistration) {
        await swRegistration.update().catch(() => {});
      }
      const alreadyReloaded = sessionStorage.getItem(RELOAD_GUARD_KEY);
      if (alreadyReloaded !== serverBuildId && !reloadingForSw) {
        sessionStorage.setItem(RELOAD_GUARD_KEY, serverBuildId);
        reloadingForSw = true;
        window.location.reload();
      }
    }
  } catch {
    // Ignore transient network errors while offline
  }
}

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadingForSw) return;
    reloadingForSw = true;
    window.location.reload();
  });
}

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    swRegistration = registration;
    if (!registration) return;

    const triggerUpdate = () => {
      registration.update().catch(() => {});
      void checkLatestBuildVersion();
    };

    window.setInterval(triggerUpdate, 60 * 1000);
    window.addEventListener('focus', triggerUpdate);
    window.addEventListener('online', triggerUpdate);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        triggerUpdate();
      }
    });
  },
});

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <ToastProvider>
      <App />
    </ToastProvider>
  </ErrorBoundary>
);
