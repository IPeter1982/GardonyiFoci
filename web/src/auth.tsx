import { Auth0Provider, useAuth0 } from '@auth0/auth0-react';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { config } from './config';

/** What the app needs from a login provider. Auth0 in production, a fake one for local development. */
export type Auth = {
  isLoading: boolean;
  isAuthenticated: boolean;
  error?: string;
  login: (devEmail?: string) => void;
  logout: () => void;
  /** Headers that authenticate an API call. */
  authHeaders: () => Promise<Record<string, string>>;
};

const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const a = useContext(AuthContext);
  if (!a) throw new Error('useAuth outside AuthProvider');
  return a;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  if (config.devAuth) return <DevAuth>{children}</DevAuth>;
  return (
    <Auth0Provider
      domain={config.auth0Domain}
      clientId={config.auth0ClientId}
      authorizationParams={{ redirect_uri: window.location.origin, audience: config.auth0Audience || undefined }}
      // Keeps players signed in on mobile, where third-party cookies are blocked.
      cacheLocation="localstorage"
      useRefreshTokens
    >
      <Auth0Bridge>{children}</Auth0Bridge>
    </Auth0Provider>
  );
}

function Auth0Bridge({ children }: { children: ReactNode }) {
  const a0 = useAuth0();
  const value = useMemo<Auth>(
    () => ({
      isLoading: a0.isLoading,
      isAuthenticated: a0.isAuthenticated,
      error: a0.error?.message,
      login: () => void a0.loginWithRedirect(),
      logout: () => void a0.logout({ logoutParams: { returnTo: window.location.origin } }),
      authHeaders: async () => ({ Authorization: `Bearer ${await a0.getAccessTokenSilently()}` }),
    }),
    [a0],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const DEV_KEY = 'focikassza.devUser';

function readDevUser() {
  try {
    return localStorage.getItem(DEV_KEY);
  } catch {
    return null;
  }
}

function DevAuth({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState<string | null>(readDevUser);
  const value = useMemo<Auth>(
    () => ({
      isLoading: false,
      isAuthenticated: !!email,
      login: (devEmail) => {
        if (!devEmail) return;
        try {
          localStorage.setItem(DEV_KEY, devEmail);
        } catch {
          /* private mode */
        }
        setEmail(devEmail);
      },
      logout: () => {
        try {
          localStorage.removeItem(DEV_KEY);
        } catch {
          /* private mode */
        }
        setEmail(null);
      },
      authHeaders: async (): Promise<Record<string, string>> => (email ? { 'X-Dev-User': email } : {}),
    }),
    [email],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
