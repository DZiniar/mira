# Mira (demo1)

Landing page and auth shell for **Mira**, an AI agent for conversations that lead somewhere. First demo project in `workfinding`.

## Stack

- **React 19 + TypeScript + Vite**
- **MUI** — components, theme, layout
- **Allo** (`allo-font`) — interface typeface
- **better-auth** — email/password, Google/GitHub OAuth, demo (anonymous) sessions
- **Hono + Node** — API skeleton (`server/`), SQLite via `better-sqlite3`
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

Two ways in, both in the same dialog:

1. **Email/password or social sign-in** — `better-auth` email provider plus Google/GitHub when their credentials are set.
2. **Demo access** — `better-auth` anonymous plugin creates a throwaway session with no email or password. It can later be linked to a real account (the `onLinkAccount` hook is the place to move chat data).

Google/GitHub buttons only appear when `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (or the GitHub equivalents) are configured. Callback URL to register: `http://localhost:3000/api/auth/callback/google` (and `/github`).

## Structure

```
server/
  auth.ts             Better Auth config (email/password, OAuth, anonymous)
  app.ts              Hono app: CORS, auth mount, /api/me, chat routes
  config.ts           env parsing and provider availability
  index.ts            Node server entry
  migrate.ts          applies the Better Auth schema
  middleware/         session lookup + auth guard
  routes/chat.ts      chat API skeleton (threads, messages)
src/
  auth/               AuthProvider + useAuth (session state, sign out)
  components/         header, footer, chat mock, auth dialog, shared bits
  lib/                better-auth client, public config fetch
  sections/           landing sections (hero, features, how it works, FAQ, CTA)
  pages/              Landing page composition
  theme.ts            MUI theme: palette, typography (Allo), component defaults
  index.css           global resets, focus, motion preferences
```

## Status

Landing page is in place. The auth dialog supports sign-up, sign-in, Google/GitHub (when configured) and demo access; the header shows the signed-in user and demo badge. The Hono API exposes `/api/auth/*`, `/api/me` and a guarded chat skeleton. The agent runtime and real chat UI are next.
