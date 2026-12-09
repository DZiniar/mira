# Mira

[![CI](https://github.com/DZiniar/mira/actions/workflows/ci.yml/badge.svg)](https://github.com/DZiniar/mira/actions/workflows/ci.yml)

**Mira** is an AI chat workspace: saved conversations, streaming agent replies with charts, and answers grounded in the documents of a project. React and MUI on the front, Hono and SQLite behind it, a Python LangGraph agent for the tools.

## Stack

- **React 19 + TypeScript + Vite**
- **MUI** — components, theme, layout
- **Allo** (`allo-font`) — interface typeface
- **better-auth** — email/password, Google/GitHub OAuth, demo (anonymous) sessions
- **Hono + Node** — API skeleton (`backend/`), SQLite via `better-sqlite3`
- **Python + LangGraph** — agent service (`agent-service/`), streams NDJSON over **OpenCode Go**
- **assistant-ui** — chat UI (next step)

> Allo ships Latin-only glyphs, so this build uses English copy. For a Russian version, a Cyrillic fallback font is required — see `agent.md`.

## Commands

```bash
npm install
cp .env.example .env       # then fill BETTER_AUTH_SECRET and OPENCODE_API_KEY
npm run auth:migrate       # create/update auth tables in ./data/auth.db
npm run seed:demo          # generate three demo SQLite databases (1000 users each)
npm run parse:files        # backfill Markdown copies for already uploaded project files
npm run dev                # Vite + API + agent service together
npm run dev:web            # frontend only (proxies /api to :3000)
npm run dev:server         # API only
npm run dev:agent          # Python agent service only (:8000, uv syncs on start)
npm run build              # type-check + production build
npm run lint               # oxlint
npm test                   # vitest (contracts, pricing, formatting, commands)
npm run test:watch         # vitest in watch mode
npm run preview            # preview production build
```

Python checks run inside `agent-service/`:

```bash
uv sync                    # install deps, including pytest and ruff
uv run ruff check .        # lint
uv run pytest              # calculator and service tests
```

`npm run dev` runs the frontend on `:5173`, the API on `:3000` and the Python agent service on `:8000`; Vite proxies `/api` to the API so cookies stay same-origin, and the API proxies chat replies to the agent service. Without `AGENT_SERVICE_URL` the API falls back to the mock agent in `backend/agent.ts`, so the demo still runs without a model key.

API load tests live in `k6/`: 15 k6 scenarios (smoke, per-endpoint load, mixed journey, spike, stress ramp, 4-hour soak) with thresholds and archived results. Install [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/), start the API, then run `npm run k6:smoke` or `npm run k6:all`. The latest run and its report are in [`k6/results/2026-12-06T2131Z/`](./k6/results/2026-12-06T2131Z/REPORT.md); scenario details are in [`k6/README.md`](./k6/README.md).

## Deploy

Production runs `web`, `api` and `agent` from `docker-compose.yml` on the VPS behind the shared host Caddy; `main` deploys after CI passes. Secrets live in OpenBao (MPL-2.0) and are rendered into `.env` by the deploy script. Host setup, secrets and rollback are in [`docs/deployment.md`](./docs/deployment.md).

## Tests and CI

`.github/workflows/ci.yml` runs on every push to `main` and every pull request:

1. **Detect changes** — `dorny/paths-filter` marks the web and agent sides, so a docs-only or one-sided change does not run both toolchains.
2. **Web** — `npm ci`, `npm run lint`, `npm test`, `npm run build` (type-check included) when `frontend/`, `backend/` or the root config changes.
3. **Agent** — `uv sync --locked`, `uv run ruff check .`, `uv run pytest` when `agent-service/` changes.
4. **Terraform** — `terraform fmt -check`, `init -backend=false`, `validate` when `infra/terraform/` changes.
5. **Ops** — `bash -n scripts/deploy.sh` and `docker compose config` for both compose files when the deploy script, compose files or OpenBao config change.
6. **CI** — one always-running gate that fails if any required job failed, safe to mark as a required check in branch protection. Skipped jobs count as passed.

Manual runs from the Actions tab force both sides to run. Dependabot checks npm, uv and GitHub Actions weekly.

## Auth

Two ways in, on dedicated pages:

1. **`/login` and `/signup`** — `better-auth` email/password plus Google/GitHub when their credentials are set.
2. **`/demo`** — `better-auth` anonymous plugin creates a throwaway session with no email or password. It can later be linked to a real account (the `onLinkAccount` hook is the place to move chat data).

Google/GitHub buttons only appear when `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (or the GitHub equivalents) are configured. Callback URL to register: `http://localhost:3000/api/auth/callback/google` (and `/github`).

A thin indeterminate progress bar at the top of the viewport reacts to route changes, the initial session check and auth requests.

Admin access is an email allowlist for future admin APIs: set `ADMIN_EMAILS` (comma-separated). With no value, the demo account is an admin while demo access is enabled. The Admin section with workspace analytics is open to every signed-in account; `GET /api/me` only exposes the `isAdmin` flag, and `requireAdmin` guards future admin-only endpoints.

## Structure

```
agent-service/
  pyproject.toml      Python deps (managed with uv)
  uv.lock             pinned versions
  mira_agent/
    app.py            FastAPI: /health and the NDJSON `POST /run` stream
    graph.py          LangGraph: selected agent's prompt, model, answer/tools nodes
    agents.py         agent profiles; tool registry and prompt assembly for custom agents
    tools.py          web tools: search_web (SearXNG JSON) and fetch_page
    calculator.py     safe arithmetic: calculate() walks the AST, never eval
    database_tools.py read-only SQL tools over the three demo databases
    document_tools.py project knowledge: catalog, keyword search, part reader
    config.py         env: OpenCode Go, SearXNG, demo SQL limits, timeouts
backend/
  agent.ts            agent seam: mock, or the Python service when configured
  agent-client.ts     NDJSON client for the Python service
  agent-protocol.ts   event and status shapes shared by the route and client
  auth.ts             Better Auth config (email/password, OAuth, anonymous)
  app.ts              Hono app: CORS, auth mount, /api/me, chat routes
  config.ts           env parsing and provider availability
  db.ts               shared SQLite connection for auth and chat
  chat-store.ts       chat schema, threads, usage, budgets, message writes
  project-store.ts    project and file schema, project list/create, project with chats and files
  user-agent-store.ts user-built agent schema, CRUD, limits and JSON field parsing
  file-storage.ts     converts uploads to Markdown; reads/removes only legacy originals
  markdown.ts         converts uploaded .txt/.md/.pdf/.docx files to Markdown
  index.ts            Node server entry
  migrate.ts          applies the Better Auth and chat schemas
  parse-project-files.ts  backfills Markdown copies for legacy uploads
  seed-demo-databases.ts  generates the three demo SQLite databases for the agent
  demo-data/          schema and seed generators for recruiting, commerce and support
  middleware/         session lookup, requireSession and requireAdmin guards
  routes/chat.ts      chat API: reply stream and conversation history
  routes/agents.ts    user-built agents: list, create, read, update, archive
  routes/projects.ts  project API: list, create, detail with chats, file upload/download/delete
  routes/usage.ts     personal usage, monthly budget and the CSV export
k6/
  README.md           suite overview, scenario table, thresholds, safety notes
  lib/common.js       sign-in helper, NDJSON parsing, shared payloads
  tests/01..15*.js    one scenario per file
  results/            archived run: REPORT.md, summary JSON, saturation chart
frontend/
  index.html          Vite entry document
  public/             static assets (favicon)
  vite.config.ts      Vite config; proxies /api to the backend
  src/
    auth/               AuthProvider + useAuth (session state, sign out)
    components/         landing header, footer, chat mock, top progress, auth form
    components/auth/    shared sign-in/sign-up form
    components/chat/    chat provider, thread UI, message actions, share/export, chart renderer
    components/documents/ agent marketplace card, quick-create dialog, tabbed agent settings, shared documents frame
    components/dashboard/ sidebar, navigation with recent chats, mobile bar, workspace layout
    lib/                better-auth client, public config, progress hooks, chat transport, chart types, thread history, agent tool/icon registries, user-agent API
    sections/           landing sections (hero, features, how it works, FAQ, CTA)
    pages/              Landing page composition
    pages/documents/    projects list, project detail, agent marketplace, documents placeholder
    pages/auth/         /login, /signup, /demo + shared auth layout
    theme.ts            MUI theme: palette, typography (Allo), component defaults
    index.css           global resets, focus, motion preferences
```

The shared `package.json`, `.env` and `node_modules` stay at the project root; backend and frontend are separate source folders, not separate packages. The Python agent service sits next to them in `agent-service/` with its own `pyproject.toml` and `uv.lock`, and reads the same root `.env`.

## Demo databases

`npm run seed:demo` writes three independent SQLite files to `./data/demo` (override with `DEMO_DB_DIR`) plus a `manifest.json` that describes each database, its purpose, tables, row counts and sample questions. Every database has exactly 1000 rows in `users` and all related records. The seed is deterministic apart from timestamps, which stay relative to the run time; it replaces existing files, so every run tells the same story.

| File | Purpose | `users` are | Main tables |
| --- | --- | --- | --- |
| `recruiting.db` | Job board / applicant tracking | candidates | `users`, `companies`, `jobs`, `applications`, `skills` |
| `commerce.db` | Online store | customers | `users`, `products`, `orders`, `order_items`, `reviews` |
| `support.db` | Customer support helpdesk | customers on a plan | `users`, `agents`, `tickets`, `messages` |

The databases use `journal_mode = DELETE`, so each one is a single portable file that an agent can open read-only with Python's `sqlite3` or any SQL client:

```bash
sqlite3 data/demo/recruiting.db ".tables"
sqlite3 data/demo/commerce.db "select category, count(*) from products group by 1"
```

The generator lives in `backend/demo-data/` (one module per database, shared names and dates in `common.ts`); `backend/seed-demo-databases.ts` is the CLI entry point. The Database Investigator agent reads `data/demo/manifest.json` through `list_databases`, inspects `sqlite_master` through `describe_schema`, and queries one database at a time through `run_sql`. SQL is single-statement and read-only (`SELECT` / `WITH`); connections open with `mode=ro` and `PRAGMA query_only`, results are capped by `DEMO_SQL_MAX_ROWS` / `DEMO_SQL_MAX_CHARS`, and long statements stop after `DEMO_SQL_TIMEOUT` seconds. The database agent has no web tools at all.

## Project files

Uploads accept `.txt`, `.md`, `.pdf` and `.docx` (up to `MAX_UPLOAD_MB`). Every upload is converted to Markdown and stored only in `project_files.markdown`; the original file is not kept, so the document lives as a `.md` file (a PDF or DOCX download arrives as `<name>.md`). The file row shows the size of the original upload. Mammoth keeps DOCX headings, lists and tables, PDF text is read page by page with a `---` between pages, and plain text is stored as-is. A file with no readable text (for example a scanned PDF) is rejected with `422` instead of leaving an empty row. `GET /api/projects/:projectId/files/:fileId/markdown` returns the document and the file row opens it in a preview dialog. `npm run parse:files` backfills Markdown for files uploaded before parsing existed, reading their originals from `UPLOAD_DIR`.

## Project knowledge

The Document Analyst answers only from the files of the project its conversation belongs to. On every message the Node API checks that the thread and project are the user's, loads the project's Markdown through `getProjectKnowledge` and sends it to the Python service in the `knowledge` field of `POST /run`; other agents receive `null`. The payload is capped by `AGENT_KNOWLEDGE_MAX_CHARS` (total Markdown characters) and `AGENT_KNOWLEDGE_MAX_FILES`; anything beyond the budget is left out and the agent is told the project was truncated.

In the service, `document_tools.py` splits each file into ~1000-character parts and exposes three tools: `list_documents` (catalog with part counts), `search_documents` (keyword-scored passages with file name and part number) and `read_document` (one part, read on demand). The prompt requires citations as `[file.md, part N]` and forbids answering outside the returned passages. There is no index to rebuild: each run sees the project's current files. The agent has no web tools and cannot see another project's documents. A conversation without a project, or a project without files, gets a plain "no documents attached" answer instead of an invented one.

## User-built agents

The marketplace at `/dashboard/documents/agents` has a **New agent** button and a **Your agents** section. Creating an agent asks for a name, description, icon and the tools it may use; it starts as a general assistant with a default prompt. The card menu opens **Settings** with three tabs — General (identity and starter prompts), Instructions (prompt plus Researcher / Document reader / SQL analyst templates) and Tools (one to six allowlisted tools). Saving calls `PATCH /api/agents/:id`; the card can be opened in chat, duplicated or archived (soft delete). Built-in agents stay in code (`AgentsPage.tsx` and `agents.py`).

Agents live in the `user_agents` table and belong to the signed-in user: 12 active agents per user, unique names within the active set, prompt 20–8000 characters. Tools are ids from a fixed allowlist (`web_search`, `fetch_page`, `calculate`, `charts`, `sql`, `documents`); the client never sends a function name or schema. On each message the Node API resolves a `ua_…` id against the owner, warns `400 Unknown agent.` for a new thread with an archived/foreign id, and sends the current `agentConfig` with `POST /run` to the Python service. Old threads keep answering after the agent is archived, and prompt edits apply from the next message.

The Python service repeats the validation and assembles the profile: `CUSTOM_BASE` with the agent name, the user's instructions, then guidance blocks only for the selected tools. `documents` is attached only when the conversation belongs to a project with readable files; otherwise the prompt tells the agent there are no documents instead of letting it invent citations. Chat threads expose `agentName` in list/detail/share responses so the header, sidebar and public share page show the stored name without an extra agent request. Without a model key the mock agent names the custom agent and its tools, so the whole flow still works offline.

## Usage and budgets

`/dashboard/usage` computes activity and spend from stored history, and `GET /api/usage/me` returns the totals, chart series and the current calendar month's budget. Saving a cap calls `PUT /api/usage/budget`; the limit lives in `user_budgets` in cents and `null` removes it. The status is `ok` below 80%, `warning` from 80%, and `exceeded` at 100%: from then on the API refuses new chat turns with `402`, while a reply that crossed the cap still finishes. Spend uses each model's price from `backend/model-pricing.ts` and resets at 00:00 UTC on the first day of the month. **Export CSV** downloads `GET /api/usage/me/export`, one row per billed reply with date, conversation, model, token counts and cost.

## Routes

- `/` — landing
- `/login` — sign in (email/password, social, demo link)
- `/signup` — create an account
- `/demo` — start a demo session
- `/dashboard` — authenticated workspace (new chat); sidebar navigation with the latest conversations on desktop, drawer on mobile
- `/dashboard/chats/:threadId` — open a saved conversation
- `/dashboard/documents/projects` — projects list and creation
- `/dashboard/documents/projects/:projectId` — one project with its chats and new-chat actions
- `/dashboard/documents/projects/:projectId/chat[/:threadId]` — chat inside a project (optional `?agent=`)
- `/dashboard/documents/agents` — agent marketplace: built-in agents and your own agent builder
- `/dashboard/usage` — personal usage charts plus token billing, split by model
- `/dashboard/settings` — profile settings
- `/dashboard/admin/analytics` — workspace analytics (all signed-in users)
- `*` — redirect to `/`

## Status

Landing page is in place. Auth lives on dedicated pages: `/login`, `/signup` and `/demo` support email/password, Google/GitHub (when configured) and demo access; the header shows the signed-in user and demo badge. A top progress bar covers route changes and auth requests. The Hono API exposes `/api/auth/*`, `/api/me` and a guarded chat API. The workspace at `/dashboard` uses a sidebar layout with Chat and Settings, an account menu and a demo badge; conversations are saved per user in SQLite, and the latest three sit under Chat in the sidebar with a Show all toggle.

Agent marketplace now includes user-built agents: the marketplace page lists built-in and personal cards, creating an agent asks only for a name, description and icon; its instructions, tools and starter prompts live in the tabbed agent settings, and `Open agent` starts a chat whose header, starters and stored threads use that agent's name. Built-in agents, old threads, share pages and exports keep working.

Chat replies now come from a real model: `agent-service/` is a FastAPI + LangGraph service that streams `status` / `text` / `usage` events as NDJSON over OpenCode Go (`https://opencode.ai/inference/go/openai/v1`). Agents are separated by functionality: the Research Analyst and Planner get the web tools, where `search_web` queries a self-hosted SearXNG instance (`SEARXNG_URL`, JSON format enabled) and `fetch_page` reads a result, while the `searching` status lists the result domains and `fetching` names the page being read; both stay visible after the answer starts streaming. Both also share `calculate`, a safe arithmetic tool (the usual operators, `sqrt`, `round`, `min`/`max`, `pi`/`e`) that walks the AST instead of calling `eval`, so the model shows computed numbers rather than guessing them. The Database Investigator gets no web tools: `list_databases`, `describe_schema` and `run_sql` work only with the three seeded SQLite files, and the `querying` status names the database being read. The Document Analyst gets the files of the conversation's project: `list_documents`, `search_documents` and `read_document` search the Markdown the Node API sends with the run, with `searching_documents` and `reading` statuses naming the query or file. The Node API proxies that stream inside `POST /api/chat/messages`, so auth, persistence and the browser client are unchanged; the artificial mock pacing is skipped for real answers. Settings → Agent has a **Use mock agent** switch that keeps answering from the canned mock without spending tokens; the choice is stored in the browser and sent with each message, and it is locked on when no service is configured. Set `AGENT_SERVICE_URL` and `OPENCODE_API_KEY` in `.env` to use it (the model is picked with `AGENT_MODEL`; the default `hy4-flash` is the cheapest Go model at $0.07 / $0.281 per 1M tokens), or drop `AGENT_SERVICE_URL` to fall back to the mock in `backend/agent.ts`, which still emits statuses, a canned reply, token estimates and demo charts. Real model usage is stored per reply in SQLite (`chat_message_usage`, with the model name and provider-reported input/output counts) and billed on `/dashboard/usage`, which lists totals sent/received and a per-model breakdown; the header counter updates immediately from the same `usage` event. Asking for a chart, graph, stats or usage in mock mode yields a compact Analytics-style dashboard right in the reply — a KPI row, a bar chart and a topic donut rendered with MUI X Charts from the same sample numbers, entering one block after another; charts are stored with the message and come back on reload, in the shared conversation and (as `[Chart: …]` lines) in the Markdown export.
