# PetroVision 360: web frontend

React app for PetroVision 360, the AI safety monitoring platform for refineries.
It talks to the [PetroVision API](https://github.com/mohamed-diaa-24/PetroVision) (ASP.NET Core).

**Done so far:** sign-up (3 steps), the "request submitted" screen, sign-in, forgot / reset password, and session handling.

## Run it

### With Docker (recommended)

This repo sits next to the backend repo, and the backend's `docker-compose.yml` builds it:

```
D:\Projects\PetroVision            <- backend (run docker compose here)
D:\Projects\PetroVision-frontEnd   <- this repo
```

```bash
cd ../PetroVision
docker compose up --build frontend     # web + API + SQL Server (no camera / AI engine)
```

Open http://localhost:3000. Inside the image, nginx serves the build and forwards `/api` and `/hubs`
(WebSockets included) to the API, so the browser only talks to one origin and needs no CORS.

### Local development

Requires Node 22+ and the API on http://localhost:5187 (e.g. `docker compose up api`).

```bash
npm ci
npm run dev        # http://localhost:5173, proxies /api and /hubs to the API
```

To point at another API, copy `.env.example` to `.env` and set `VITE_DEV_API_TARGET`.

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and build to `dist/` |
| `npm test` | Unit and integration tests (Vitest + Testing Library) |
| `npm run lint` | ESLint, including the React Compiler rules |

Demo accounts from the API seed data: `1001` / `Manager@123` (manager), `4710` / `Agent@123` (agent).

**Password reset in development:** the API does not send real emails yet; it writes them to its log.
Get the 6-digit code with:

```bash
docker compose logs api | grep -A3 "password reset code"
```

## Structure

```
src/
  app/                 router, route guard, placeholder pages
  components/ui/       form controls, button, alert, icons (shared by every feature)
  features/auth/
    api/               typed API calls and server-error mapping
    schemas/           zod validation rules (mirror the backend DTOs)
    components/        auth layout, stepper, password checklist
    steps/             the three sign-up steps
    pages/             sign-up, submitted, sign-in, forgot / reset password
  lib/api/client.ts    fetch wrapper: every failure becomes an ApiError
  lib/auth/session.ts  JWT storage
  styles/              design tokens from Figma, global styles
docker/                nginx config used by the Docker image
```

## Validation

Client rules match the API exactly (`SignupRequestDto` and the database column sizes), so a form the
browser accepts is not rejected by the API for format reasons:

| Field | Rule |
|---|---|
| Full name | 3–100 characters; letters in any script, spaces, `'`, `.`, `-` |
| Work email | valid email, 150 characters at most |
| Password | 8+ characters with an uppercase letter, a lowercase letter and a number; 72 bytes at most (BCrypt ignores the rest) |
| Employee ID | 20 characters at most; letters, digits, `.`, `_`, `-` (no `@`, because sign-in treats `@` as an email) |
| Role | Safety Agent or Safety Manager (owner accounts cannot be requested) |
| Department | one of `GET /api/Departments` |

Fields are checked when the user leaves them, then live while they fix them. Each step is checked before
"Next". Errors the server returns (duplicate email or employee ID, removed department) send the user back
to the right step and field.

## Differences from the Figma design

The design was adapted to what the API supports:

- **No "Facility" fields.** The API has no facilities; users belong to a department.
- **Employee ID added to sign-up.** The API requires it, and users sign in with it.
- **"Upload evidence" became "Review & submit".** Sign-up does not accept files.
- **Success screen text.** New accounts wait for approval (by the department manager, or by the owner for
  managers), so the screen says so and links to sign-in instead of the dashboard.
- **Sign-in.** "Keep me signed in" is off by default (control-room computers are shared).
- **Forgot / reset password.** Not in the design; built with the same layout and controls.
