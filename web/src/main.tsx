import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { ApiError } from './api';
import { AuthProvider } from './auth';
import { ToastProvider } from './components/Toast';
import { isConfigured } from './config';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    // Don't retry 4xx (not allowed, not found); retry network/5xx twice.
    queries: { staleTime: 15_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status < 500) },
  },
});

// Installable app + fast start. Only in production builds, so local development never serves stale files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

const root = createRoot(document.getElementById('root')!);

if (!isConfigured) {
  root.render(
    <div className="setup-missing">
      <h1>Focikassza</h1>
      <p>Hiányzó beállítás: VITE_API_URL és VITE_AUTH0_DOMAIN / VITE_AUTH0_CLIENT_ID (vagy VITE_DEV_AUTH=1).</p>
    </div>,
  );
} else {
  root.render(
    <StrictMode>
      <AuthProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <HashRouter>
              <App />
            </HashRouter>
          </ToastProvider>
        </QueryClientProvider>
      </AuthProvider>
    </StrictMode>,
  );
}
