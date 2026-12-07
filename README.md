# PetroVision 360: web frontend

React app for PetroVision 360, the AI safety monitoring platform for refineries.
It talks to the [PetroVision API](https://github.com/mohamed-diaa-24/PetroVision) (ASP.NET Core).

**Done so far:** access requests (2 steps), sign-in, forgot / reset password, the app shell (sidebar, header) and the dashboard
for managers, agents and the owner, with live updates.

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
  app/                 router, route guard, app shell (sidebar, header), placeholder pages
  components/ui/       form controls, button, alert, icons (shared by every feature)
  features/auth/
    api/               typed API calls and server-error mapping
    schemas/           zod validation rules (mirror the backend DTOs)
    components/        auth layout, stepper, password checklist
    steps/             account details and request review
    pages/             sign-up, submitted, sign-in, forgot / reset password
  features/dashboard/
    api/               GET /api/Dashboard (+ /owner), acknowledge incident
    dashboardStore.ts  shared data: sidebar badges, incident banner and the page; live via SignalR
    insights.ts        card captions, safety summary, availability (unit tested)
    components/        cards, latest events, camera health, setup checklist, incident banner
    pages/             manager / agent dashboard, owner dashboard
  features/configuration/
    api/               /api/Cameras: list, add, edit, models, mute, remove, test connection
    schemas/           camera, model tuning and pause rules (mirror the backend DTOs and StreamUrlRules)
    useCameras.ts      list / one camera, reloaded on camera events
    components/        settings sections (detection, pause, camera, remove), connection test
    pages/             camera list, add camera, camera settings
  lib/api/client.ts    fetch wrapper: every failure becomes an ApiError
  lib/api/authorized.ts  adds the token; a 401 ends the session and returns to sign-in
  lib/auth/session.ts  JWT storage
  lib/realtime/        one SignalR connection to /hubs/events (auto-reconnect)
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

Fields are checked when the user leaves them, then live while they fix them. Each step is checked before
"Next". Errors the server returns (duplicate email or employee ID, removed department) send the user back
to the right step and field.

## Dashboard

| Who | What they see |
|---|---|
| Manager | Summary cards, latest events, camera health, safety summary, "needs your attention" (sign-up and camera requests, offline cameras). Until a camera runs a detection model: the setup checklist. |
| Agent | The same without "needs your attention" and the management menu (team log / configuration only with that permission). During setup: a waiting screen that opens by itself. |
| Owner | Every department: incidents needing attention, cameras online, manager requests, recent incidents. |

An incident nobody acknowledged shows a red banner on every page, with **Acknowledge**.

**Live updates:** the API pushes `AlertCreated`, `IncidentCreated`, `CameraStatusChanged`... over SignalR and the
dashboard reloads (one request per burst). If the connection drops it reconnects by itself and the page polls every
30 s meanwhile; the header shows Live / Reconnecting.

## Notifications

Every page shows a toast (top right) for what arrives over SignalR:

| Event | Toast |
|---|---|
| New incident (fall, fire) | Red, stays until closed or until someone acknowledges it |
| New alert | By level (smoke = red); a burst from one camera becomes one toast with a counter (×3) |
| Incident acknowledged, reassigned or closed | The new handler or closure notification. The operator who made the change is excluded. |
| Camera offline / back online | With the camera's name |
| PPE alerts paused / pause changed / resumed | Until when and why (muting an already muted camera shows its new end time) |

Hovering or focusing a toast keeps it. With the tab in the background the title counts what arrived:
"(2) Petro Vision 360". Rules: `src/app/shell/realtimeToasts.ts` (unit tested).

## Live monitoring

| Screen | What it does |
|---|---|
| `/live-monitoring` | The department's cameras, 9 per page, with a picture every 2 s and what needs attention (incident, warning, offline). Filters with counts, search; page, filter and search are in the address. |
| `/live-monitoring/:id` | The camera's annotated live video, its open incident (Acknowledge), the status of each model and its latest events. |

Kept light on purpose: the API pages, filters and counts in the database; a picture is fetched from the AI engine
at most once per camera per second whatever the number of viewers; a tile asks for pictures only while it is on
screen and the tab is in front; the live video stops while the tab is in the background; the page reloads on
SignalR events (a burst is one reload) instead of polling. Pictures and video carry a 10-minute media token, never
the session token.

## Alerts

Managers and agents can review department alerts at `/alerts`. Filters for date, detection type, camera,
status and severity are preserved in the URL. The server paginates the results and SignalR refreshes them.
The sidebar count tracks New alerts.

Alert details show the detection, its snapshot when available and the recorded handler. Staff can acknowledge a
new alert, dismiss it with a reason, or escalate it and open the linked incident.

Deploy the matching API with `GET /api/Alerts/page` and the `ProtectAlertWorkflow` migration before this frontend.

## Safety analytics

Managers see their department at `/analytics`. Owners can view the whole facility or select a department.
Choose a period of 7, 30 or 90 calendar days in UTC. Inspect an interval in the interactive chart,
switch between alerts and incidents, or export the selected window's daily counts to CSV.
Dismissing an alert is an operator decision. The response metric uses the earliest recorded handling.

## Notes and team activity

- **Notes** contains announcements, the department chat and shift handovers. Announcement publishing and pinning
  follow department permissions. Read receipts are saved to the API. Chat messages are saved by the server and
  refreshed through SignalR.
- **Team Logs** filters department activity by date, actor and action. Managers, owners and agents with
  `ViewTeamLogs` can open it. **My Activity** shows the signed-in user's actions.
- **Inbox** opens the manager's pending sign-up and camera approvals. Its read markers are saved in the browser.

Deploy the matching API and apply the `AddTeamChat` migration before deploying these pages.

## Incidents

Open **Incidents** in the sidebar, or follow an incident from the dashboard, live monitoring or a notification.
The register filters by status and type, pages on the server and refreshes on SignalR events.
Managers and agents see their department. Owners can follow incidents across departments in read-only mode.

Staff can report a camera incident, acknowledge it and close it with a resolution note.
Managers and agents with **Reassign incidents** can assign an open incident to an active colleague in the department.
The detail page shows the original report, resolution and evidence when available.

Deploy the matching API with `GET /api/Incidents/page` and the `PreserveIncidentReport` migration before this frontend.

## Configuration

For managers, and for agents with **Manage cameras** or **Edit model settings** (the same rules as the API).

| Screen | What it does |
|---|---|
| `/configuration` | Every camera with its status and which hazards it watches (PPE, falls, fire, smoke; PPE paused until when). Cameras that watch nothing are counted. |
| `/configuration/cameras/new` | Add a camera: name, location, stream URL (rtsp, rtsps, rtmp, http, https), optional AI live view, models. Test the connection first if you like. |
| `/configuration/cameras/:id` | Turn models on or off and tune them; pause PPE alerts (15 min to 12 h, with a reason); edit the camera; remove it (type its name). |

| Permission | Can |
|---|---|
| Manage cameras | add, edit, pause and remove cameras; sees stream passwords |
| Edit model settings | turn models on and off and tune them; sees the rest read-only, passwords masked |

Tuning limits are the API's: alert from 10–100 % confidence, quiet for 0–1440 minutes after an alert, keep
snapshots 1–365 days. The AI engine reads the settings every 30 seconds.

If someone else changes the camera while it is open, the page shows their change at once, keeps what you had
not saved yet, and says so.

## Management Team

For the department manager. The tab counters (and the dashboard card) count Pending requests only and update
live (`TeamRequestsChanged`), without polling.

| Screen | What it does |
|---|---|
| `/team/departments`, `/team/managers` | Facility owner manages departments and manager assignments. Empty departments can be deleted. Manager deactivation preserves history. |
| `/team/sign-ups` → `/team/sign-ups/:userId` | The owner receives unassigned requests and can approve them with a role and department, or send Safety Agent requests to the department manager. Managers can approve routed requests with chosen permissions or reject them with a reason. |
| `/team/agents` → `/team/agents/:id` | Active and Expired agents, online now or when last active. The profile edits permissions (saved only on **Save changes**), shows the last 5 actions and the incidents handled, and ends service (the account becomes Expired and is signed out; it can be reactivated). |
| `/team/camera-requests` → `/team/camera-requests/:id` | Agents' add / edit / remove camera requests by status. The review shows what changes (before and after), can test the stream, and approves or rejects with a reason. |
| `/team/permissions` | Every active agent's permissions in one table. Select agents and apply the Senior template (reassignment, team logs, announcements), edit, then save every changed row at once (all or nothing). |

Leaving a page with unsaved permission changes asks first. An agent whose permissions change is signed out
and signs in again with the new ones; saving the same permissions changes nothing.

## Differences from the Figma design

The design was adapted to what the API supports:

- **No "Facility" fields.** The API has no facilities; users belong to a department.
- **Employee ID added to sign-up.** The API requires it, and users sign in with it.
- **"Upload evidence" became "Review & submit".** Sign-up does not accept files.
- **Success screen text.** New accounts wait for approval (by the department manager, or by the owner for
  managers), so the screen says so and links to sign-in instead of the dashboard.
- **Sign-in.** "Keep me signed in" is off by default (control-room computers are shared).
- **Forgot / reset password.** Not in the design; built with the same layout and controls.
- **Dashboard.** "1 model failed" is not shown: the API has no such state (a camera is online or offline).
  The header has no Inbox yet. The owner dashboard has no design; it reuses the same cards and lists.
- **Configuration.** The design has no screen for it; it follows the setup checklist's wording and the
  settings layout used across the app.
- **Management Team.** Not built yet because the API does not support them: **Invite Agent** (invite links),
  **Request transfer** (moving an agent to another department, with the owner's approval) and the sign-up
  **Proof of role** file. Emails are shown in full: the manager needs them to reach the person.
