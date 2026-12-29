import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

declare global {
  interface Window {
    __HOSTHUB_MOUNTED__?: boolean;
    __HOSTHUB_CLEAR_AND_RELOAD__?: () => void;
    __HOSTHUB_SHOW_RECOVERY__?: (reason?: string) => void;
  }
}

const isDevPreviewHost =
  typeof window !== 'undefined' &&
  (window.location.hostname.startsWith('ais-dev-') ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1');

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD && !isDevPreviewHost) {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          registration.update().catch(() => {});
        }
      },
      onRegisterError() {
        // Ignore service worker registration errors in restricted or iframe contexts
      },
    });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          reg.unregister().catch(() => {});
        }
      })
      .catch(() => {});
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    createRoot(rootEl).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>,
    );
    window.__HOSTHUB_MOUNTED__ = true;
    window.setTimeout(() => {
      try {
        window.sessionStorage.removeItem('hh_boot_recover_v1');
        window.sessionStorage.removeItem('hh_sw_reset_v1');
      } catch {
        // Storage may be blocked in strict private/iframe contexts
      }
    }, 2000);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to start HostHub.';
    window.__HOSTHUB_SHOW_RECOVERY__?.(message);
  }
}

