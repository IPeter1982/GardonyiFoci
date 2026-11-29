export const config = {
  auth0Domain: import.meta.env.VITE_AUTH0_DOMAIN ?? '',
  auth0ClientId: import.meta.env.VITE_AUTH0_CLIENT_ID ?? '',
  auth0Audience: import.meta.env.VITE_AUTH0_AUDIENCE ?? '',
  apiUrl: (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, ''),
  /** Local development without Auth0; the API must run with Dev:FakeAuth=true. */
  devAuth: import.meta.env.VITE_DEV_AUTH === '1',
};

export const isConfigured = Boolean(config.apiUrl && (config.devAuth || (config.auth0Domain && config.auth0ClientId)));
