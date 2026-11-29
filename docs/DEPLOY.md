# Focikassza – first deploy (Auth0 + Railway)

About 30 minutes. Do the steps in order: some values from one step are needed in the next. Write the values marked 📋 down.

## 1. Railway: project, database, two empty services

1. Sign in at railway.com → **New Project → Deploy PostgreSQL**. This creates the database service ("Postgres").
2. In the same project: **Create → Empty Service**, name it `api`. Again: **Empty Service**, name it `web`.
3. Open `api` → **Settings → Networking → Generate Domain**. 📋 API URL, e.g. `https://api-production-1234.up.railway.app`.
4. Open `web` → **Settings → Networking → Generate Domain**. 📋 WEB URL, e.g. `https://web-production-5678.up.railway.app`.

## 2. Auth0

1. Sign in at manage.auth0.com. Pick a region close to Hungary (EU) if you create a new tenant. 📋 Domain, e.g. `focikassza.eu.auth0.com` (shown under *Settings*).
2. **Applications → APIs → Create API**
   - Name: `Focikassza API`
   - Identifier: `https://api.focikassza` 📋 (this is the *audience*; it is just a name, not a real URL)
   - Signing algorithm: RS256
   - Open the API → **Settings → Access Settings**: turn on **Allow Offline Access** (keeps people logged in on their phones). Save.
3. **Applications → Applications → Create Application → Single Page Web Applications**, name `Focikassza`.
   - 📋 Client ID (Settings tab).
   - *Allowed Callback URLs*, *Allowed Logout URLs*, *Allowed Web Origins*: `https://<WEB URL>, http://localhost:5173` (both, comma separated, no trailing slash).
   - *Refresh Token Rotation*: on. Save.
4. **Authentication → Social**
   - **Google**: enable it; on the *Applications* tab switch on `Focikassza`. Auth0's dev keys work for a first test, but for real use create an OAuth client in Google Cloud Console and paste its Client ID/secret (Auth0 shows the redirect URL to use).
   - **Facebook**: create a Meta app at developers.facebook.com (type *Consumer*, add *Facebook Login*), paste its App ID/secret into Auth0, tick the **email** permission, switch on `Focikassza` on the *Applications* tab. Put the Meta app in *Live* mode, otherwise only you can log in.
5. **Actions → Library → Create Action → Build from scratch**, trigger *Login / Post Login*, name `Add email to token`. Code:

   ```js
   exports.onExecutePostLogin = async (event, api) => {
     const ns = 'https://focikassza.app/';
     if (event.authorization) {
       api.accessToken.setCustomClaim(ns + 'email', event.user.email);
       api.accessToken.setCustomClaim(ns + 'name', event.user.name);
     }
   };
   ```
   **Deploy**, then **Actions → Triggers → post-login**: drag it into the flow and **Apply**.

## 3. Railway variables

`api` → **Variables** (Raw editor):

```
DATABASE_URL=${{Postgres.DATABASE_URL}}
Auth0__Domain=<Auth0 domain, without https://>
Auth0__Audience=https://api.focikassza
Admin__Emails=<your login email>
Cors__Origins=https://<WEB URL>
```

`web` → **Variables**:

```
VITE_AUTH0_DOMAIN=<Auth0 domain>
VITE_AUTH0_CLIENT_ID=<Client ID>
VITE_AUTH0_AUDIENCE=https://api.focikassza
VITE_API_URL=https://<API URL>
```

(The `web` values are baked in at build time: after changing them, redeploy `web`.)

## 4. Deploy

**With GitHub** (once the repo is pushed): in each service **Settings → Source → Connect Repo**, choose the repo and set *Root Directory* to `/api` or `/web`. Every push to `main` then deploys.

**Without GitHub** (now): install the Railway CLI (`npm i -g @railway/cli`), then from the repo folder:

```bash
railway login
railway link                                   # pick the Focikassza project
railway up api --path-as-root --service api    # uploads only the api/ folder
railway up web --path-as-root --service web
```

## 5. Check

1. `https://<API URL>/health` shows `{"status":"ok"}`. (On first start the API creates the tables and loads the 47 players from Tagok.txt.)
2. Open the WEB URL on your phone, log in with the email you put in `Admin__Emails`. You land on the home page as organizer.
3. Gear icon → **Fiókok** → tap your own account → choose your name.
4. Install it: Android/Chrome menu → *Add to Home screen*; iPhone/Safari → Share → *Add to Home Screen*.
5. Send the link to the group. Each player logs in, picks their name, you approve them on the **Fiókok** page.

## If something fails

| Symptom | Fix |
|---|---|
| Login page says "Callback URL mismatch" | The WEB URL in Auth0 step 3 must match exactly (https, no slash at the end) |
| "A szerver nem érhető el" after login | Check `VITE_API_URL` and `Cors__Origins`, then redeploy `web` |
| API returns 401 for everyone | `Auth0__Domain` / `Auth0__Audience` don't match the Auth0 API identifier |
| You are not admin | The Auth0 Action is missing (no email in the token) or `Admin__Emails` differs. As a fallback put your Auth0 user ID (e.g. `google-oauth2|123…`, shown in Auth0 → User Management → Users) in `Admin__Subs` |
| Facebook login works only for you | Meta app is still in *Development* mode |
