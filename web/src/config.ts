export const config = {
  auth0Domain: import.meta.env.VITE_AUTH0_DOMAIN ?? '',
  auth0ClientId: import.meta.env.VITE_AUTH0_CLIENT_ID ?? '',
  auth0Audience: import.meta.env.VITE_AUTH0_AUDIENCE ?? '',
  apiUrl: (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, ''),
};

export const isConfigured = Boolean(config.auth0Domain && config.auth0ClientId && config.apiUrl);
