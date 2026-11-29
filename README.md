# Focikassza

Mobile web app for tracking payments of the Thursday football group. Players sign in with Google or Facebook (Auth0); organizers record who paid by cash or Revolut for each session.

| Folder | What |
|---|---|
| `api/` | ASP.NET Core (.NET 10) Web API, EF Core + PostgreSQL, Auth0 JWT |
| `web/` | React + Vite + TypeScript, mobile-first |
| `docs/design/Main.dc.html` | Clickable design prototype (source of truth for the UI) |

The player roster is seeded from `api/src/FociKassza.Api/Seed/Tagok.txt` the first time the database is empty. The default season is "2026 ősz" with a 1500 Ft base fee.

## Local development

Requirements: .NET 10 SDK, Node 22, PostgreSQL 16+ (or Docker).

```bash
# database
docker run -d --name focikassza-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=focikassza -p 5432:5432 postgres:16

# api  (http://localhost:5057, migrations run on startup)
cd api/src/FociKassza.Api
dotnet user-secrets init
dotnet user-secrets set "Auth0:Domain" "your-tenant.eu.auth0.com"
dotnet user-secrets set "Auth0:Audience" "https://api.focikassza"
dotnet user-secrets set "Admin:Emails" "you@example.com"
dotnet run

# web  (http://localhost:5173)
cd web
cp .env.example .env.local   # fill in the Auth0 values
npm install
npm run dev
```

**Without Auth0 (local only):** run the API with `Dev__FakeAuth=true` (Development environment only) and the web with `VITE_DEV_AUTH=1` in `.env.local`. The login screen then asks for an email; emails in `Admin:Emails` become admins. This switch is ignored outside Development.

Tests: `cd api && dotnet test`. The API integration tests run only when `FOCIKASSZA_TEST_DB` is set to a Postgres connection string (e.g. `Host=localhost;Username=postgres;Password=postgres;Database=postgres`); each run creates and drops its own database. Web build check: `cd web && npm run build && npm run lint`.

**First deploy: follow [docs/DEPLOY.md](docs/DEPLOY.md) step by step.** The sections below are the short reference.

## Auth0 setup

1. **APIs → Create API.** Name `Focikassza API`, identifier `https://api.focikassza` (this is the audience), signing RS256.
2. **Applications → Create Application → Single Page Application.** In its settings add both `http://localhost:5173` and the Railway web URL (e.g. `https://focikassza-web.up.railway.app`) to *Allowed Callback URLs*, *Allowed Logout URLs* and *Allowed Web Origins*. Under *Refresh Token Rotation* turn rotation on, and on the API enable *Allow Offline Access*.
3. **Authentication → Social.** Enable *Google* and *Facebook* and switch them on for this application. Auth0's built-in dev keys work for testing only; for real use create your own Google OAuth client and Meta app and paste their keys.
4. **Actions → Library → Create Action (Login / Post Login)**, then add it to the Login flow. The API uses these claims to know who signed in and to make the first admin:

   ```js
   exports.onExecutePostLogin = async (event, api) => {
     const ns = 'https://focikassza.app/';
     if (event.authorization) {
       api.accessToken.setCustomClaim(ns + 'email', event.user.email);
       api.accessToken.setCustomClaim(ns + 'name', event.user.name);
     }
   };
   ```

## Railway setup

One Railway project with three services:

1. **PostgreSQL**: *New → Database → PostgreSQL*.
2. **api**: *New → GitHub repo* (or `railway up` from `api/` until the repo is on GitHub), *Root Directory* `/api`. Variables:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `Auth0__Domain` = `your-tenant.eu.auth0.com`
   - `Auth0__Audience` = `https://api.focikassza`
   - `Admin__Emails` = the organizer email(s), comma separated
   - `Cors__Origins` = the web service URL, e.g. `https://focikassza-web.up.railway.app`
   
   *Settings → Networking → Generate Domain.* Health check: `/health`.
3. **web**: same repo, *Root Directory* `/web`. Variables (used at build time):
   - `VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID`, `VITE_AUTH0_AUDIENCE`
   - `VITE_API_URL` = the api service URL

   *Generate Domain*, then add that URL to Auth0 (step 2) and to `Cors__Origins`.

## API

All routes need a signed-in user. *Member* = admin or a player whose login an admin approved; *Admin* = organizer. Amounts are whole forints; methods are `"Cash"` or `"Revolut"`. Sessions on or before today (Budapest time) count as played; only played sessions create debt.

| Method & route | Who | What |
|---|---|---|
| `GET /api/me` | anyone | Own account, role and link status |
| `GET /api/players` | anyone | Active roster (for picking your own name) |
| `GET /api/season` / `PUT /api/season` | member / admin | Current season; change name and base fee (applies to future sessions only) |
| `GET /api/sessions` | member | Season sessions with totals, plus `today` |
| `POST /api/sessions` | admin | New session (`date`; time defaults to the last session's slot) |
| `GET /api/sessions/{id}` | member | Session with attendance rows, expected amounts and statuses |
| `PUT /api/sessions/{id}` | admin | Date, time, `feeOverride` (special session) and `specialReason` |
| `DELETE /api/sessions/{id}` | admin | Only when no payment is recorded |
| `POST /api/sessions/{id}/attendance` | admin | Add players (`playerIds`) |
| `PUT /api/sessions/{id}/attendance/{playerId}` | admin | `paidAmount`, `method`, `customFee` (half/free), `note` |
| `DELETE /api/sessions/{id}/attendance/{playerId}` | admin | "Nem volt ott"; returns `previous` for undo |
| `PUT /api/sessions/{id}/attendance` | admin | Replace the whole list (undo) |
| `POST /api/sessions/{id}/mark-all-paid` | admin | "Mind készpénz"; returns `previous` for undo |
| `POST /api/sessions/{id}/import/preview` | admin | Parse a pasted Facebook guest list: `Match` / `Fuzzy` / `New` per name |
| `POST /api/sessions/{id}/import` | admin | Add confirmed names; creates new players and remembers confirmed spellings as aliases |
| `POST /api/me/link` / `DELETE /api/me/link` | anyone | Claim your own name (pending until approved) / cancel |
| `GET /api/admin/users` | admin | Logins, pending requests first |
| `POST /api/admin/users/{id}/approve` · `/unlink` | admin | Approve or reject a name request |
| `PUT /api/admin/users/{id}/player` · `/role` | admin | Link a login to a player; make or remove an organizer (one must remain) |
| `GET/POST /api/admin/players`, `PUT /api/admin/players/{id}` | admin | Roster: add, rename (old name kept as alias), hide |
| `GET /api/summary` | member | Season totals, cash/Revolut split, per-session rows, debtors |
| `GET /api/players/table` | member | Player × session status table with debts |

## Roadmap

1. ✅ Skeleton: API + DB + roster seed, Auth0 login, mobile shell with bottom menu, Railway config
2. ✅ Sessions, attendance and payments API (fee, custom fee, debts, summary) with tests
3. ✅ Organizer screens from the design: Alkalmak, Alkalom, Összesítő, Játékosok, panels, undo
4. ✅ Facebook "Ott lesz" import with exact / fuzzy / new matching and saved aliases
5. ✅ Player login linking (pick own name → admin approves), admin management, read-only player view
6. ✅ Installable app (PWA: manifest, icons, service worker), production Docker images checked, deploy guide
