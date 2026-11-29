import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Auth0Provider } from '@auth0/auth0-react';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { config, isConfigured } from './config';
import './index.css';

const root = createRoot(document.getElementById('root')!);

if (!isConfigured) {
  root.render(
    <div className="setup-missing">
      <h1>Focikassza</h1>
      <p>Hiányzó beállítás: VITE_AUTH0_DOMAIN, VITE_AUTH0_CLIENT_ID, VITE_API_URL.</p>
    </div>,
  );
} else {
  root.render(
    <StrictMode>
      <Auth0Provider
        domain={config.auth0Domain}
        clientId={config.auth0ClientId}
        authorizationParams={{
          redirect_uri: window.location.origin,
          audience: config.auth0Audience || undefined,
        }}
        // Keeps players signed in on mobile, where third-party cookies are blocked.
        cacheLocation="localstorage"
        useRefreshTokens
      >
        <HashRouter>
          <App />
        </HashRouter>
      </Auth0Provider>
    </StrictMode>,
  );
}
