# Mira (demo1)

Landing page and auth shell for **Mira**, an AI agent for conversations that lead somewhere. First demo project in `workfinding`.

## Stack

- **React 19 + TypeScript + Vite**
- **MUI** — components, theme, layout
- **Allo** (`allo-font`) — interface typeface
- **better-auth** — email/password, Google/GitHub OAuth, demo (anonymous) sessions
- **Hono + Node** — API skeleton (`backend/`), SQLite via `better-sqlite3`
- **assistant-ui** — chat UI (next step)

> Allo ships Latin-only glyphs, so this build uses English copy. For a Russian version, a Cyrillic fallback font is required — see `agent.md`.

## Commands

```bash
npm install
cp .env.example .env       # then fill BETTER_AUTH_SECRET
npm run auth:migrate       # create/update auth tables in ./data/auth.db
npm run dev                # Vite + API together
npm run dev:web            # frontend only (proxies /api to :3000)
npm run dev:server         # API only
npm run build              # type-check + production build
npm run lint               # oxlint
npm run preview            # preview production build
```

`npm run dev` runs the frontend on `:5173` and the API on `:3000`; Vite proxies `/api` to the API so cookies stay same-origin.

## Auth

Two ways in, on dedicated pages:

1. **`/login` and `/signup`** — `better-auth` email/password plus Google/GitHub when their credentials are set.
2. **`/demo`** — `better-auth` anonymous plugin creates a throwaway session with no email or password. It can later be linked to a real account (the `onLinkAccount` hook is the place to move chat data).

Google/GitHub buttons only appear when `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (or the GitHub equivalents) are configured. Callback URL to register: `http://localhost:3000/api/auth/callback/google` (and `/github`).

A thin indeterminate progress bar at the top of the viewport reacts to route changes, the initial session check and auth requests.

Admin access is an email allowlist for future admin APIs: set `ADMIN_EMAILS` (comma-separated). With no value, the demo account is an admin while demo access is enabled. The Admin section with workspace analytics is open to every signed-in account; `GET /api/me` only exposes the `isAdmin` flag, and `requireAdmin` guards future admin-only endpoints.

## Structure

```
backend/
  agent.ts            mock agent: statuses, canned replies, demo charts, token estimate
  auth.ts             Better Auth config (email/password, OAuth, anonymous)
  app.ts              Hono app: CORS, auth mount, /api/me, chat routes
  config.ts           env parsing and provider availability
  db.ts               shared SQLite connection for auth and chat
  chat-store.ts       chat schema, thread list/read, message writes
  index.ts            Node server entry
  migrate.ts          applies the Better Auth and chat schemas
  middleware/         session lookup, requireSession and requireAdmin guards
  routes/chat.ts      chat API: reply stream and conversation history
  routes/usage.ts     personal usage totals and chart series for the signed-in user
frontend/
  index.html          Vite entry document
  public/             static assets (favicon)
  vite.config.ts      Vite config; proxies /api to the backend
  src/
    auth/               AuthProvider + useAuth (session state, sign out)
    components/         landing header, footer, chat mock, top progress, auth form
    components/auth/    shared sign-in/sign-up form
    components/chat/    chat provider, thread UI, message actions, share/export, chart renderer
    components/dashboard/ sidebar, navigation with recent chats, mobile bar, workspace layout
    lib/                better-auth client, public config, progress hooks, chat transport, chart types, thread history
    sections/           landing sections (hero, features, how it works, FAQ, CTA)
    pages/              Landing page composition
    pages/auth/         /login, /signup, /demo + shared auth layout
    theme.ts            MUI theme: palette, typography (Allo), component defaults
    index.css           global resets, focus, motion preferences
```

The shared `package.json`, `.env` and `node_modules` stay at the project root (`demo1/`); backend and frontend are separate source folders, not separate packages.

## Routes

- `/` — landing
- `/login` — sign in (email/password, social, demo link)
- `/signup` — create an account
- `/demo` — start a demo session
- `/dashboard` — authenticated workspace (new chat); sidebar navigation with the latest conversations on desktop, drawer on mobile
- `/dashboard/chats/:threadId` — open a saved conversation
- `/dashboard/usage` — personal usage charts: conversations, messages and tokens
- `/dashboard/settings` — profile settings
- `/dashboard/admin/analytics` — workspace analytics (all signed-in users)
- `*` — redirect to `/`

## Status

Landing page is in place. Auth lives on dedicated pages: `/login`, `/signup` and `/demo` support email/password, Google/GitHub (when configured) and demo access; the header shows the signed-in user and demo badge. A top progress bar covers route changes and auth requests. The Hono API exposes `/api/auth/*`, `/api/me` and a guarded chat API. The workspace at `/dashboard` uses a sidebar layout with Chat and Settings, an account menu and a demo badge; conversations are saved per user in SQLite, and the latest three sit under Chat in the sidebar with a Show all toggle. The agent is mocked on the API: `backend/agent.ts` emits statuses, a canned reply and a token estimate over the same event stream a real model will use, so swapping in the runtime touches that file alone. Asking for a chart, graph, stats or usage yields a compact Analytics-style dashboard right in the reply — a KPI row, a bar chart and a topic donut rendered with MUI X Charts from the same sample numbers, entering one block after another; charts are stored with the message and come back on reload, in the shared conversation and (as `[Chart: …]` lines) in the Markdown export.
