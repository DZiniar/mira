# Mira

Web chat application with an AI agent: auth, saved conversations, streaming replies, charts and agent tools.

## Stack

| Task | Solution |
| --- | --- |
| UI | React + TypeScript + Vite, MUI (only UI library) |
| Font | [Allo](https://allo.joshpuckett.me/) (`npm i allo-font`), Latin only — hence English UI |
| Auth | [better-auth](https://www.better-auth.com/) (email/password, Google/GitHub, anonymous demo) |
| Backend | [Hono](https://hono.dev/) + `@hono/node-server`, SQLite (`better-sqlite3`) |
| Chat | [assistant-ui](https://www.assistant-ui.com/) (`useLocalRuntime`) |
| Agent | Python + [LangGraph](https://langchain-ai.github.io/langgraph/) + [OpenCode Go](https://opencode.ai/docs/console/go/) |
| Charts | MUI X Charts (`@mui/x-charts`) |

## Structure

```
docker-compose.yml      VPS deploy: web + api + agent behind host Caddy
deploy/Caddyfile        host Caddy site for the VPS
scripts/deploy.sh       build, start and health-check on the host
docs/deployment.md      pipeline, secrets, host setup, rollback
infra/                  deployment skeleton: compose stack, Traefik, Redis, monitoring, Terraform, Ansible, k3s, ArgoCD
agent-service/          FastAPI + LangGraph (own pyproject/uv.lock)
  mira_agent/app.py       /health, NDJSON POST /run
  mira_agent/graph.py     LangGraph graph, agents, tools wiring
  mira_agent/agents.py    agent profiles (prompt + tool set), custom agent prompt
  mira_agent/charts.py    render_chart tool
  mira_agent/tools.py     search_web (SearXNG), fetch_page
  mira_agent/database_tools.py  read-only SQL over 3 demo databases
  mira_agent/document_tools.py  project documents: list, search, read
  mira_agent/config.py    env and settings
backend/
  agent.ts / agent-client.ts / agent-protocol.ts   agent seam, Python client, shared event shapes
  app.ts, index.ts, config.ts, db.ts, migrate.ts   server, env, SQLite, migrations
  chat-store.ts, project-store.ts, user-agent-store.ts, file-storage.ts
  middleware/             session, requireSession, requireAdmin
  routes/                 chat, agents, projects, usage
frontend/src/
  auth/                   AuthProvider, RequireAuth
  components/             chat/, dashboard/, documents/, auth/, sections/
  lib/                    transport, stores, theme mode, projects, analytics demo data
  pages/                  Landing, Dashboard, Settings, Usage, Analytics, SharedChat, documents/, auth/
  theme.ts                light/dark palettes, radii, typography, overrides
```

Shared `package.json`, `.env`, `node_modules` sit at the repository root; env vars are shared with the Python service.

## Key decisions

- **One stream for everything.** `POST /api/chat/messages` returns NDJSON (`hono/streaming`) with events `thread`, `status`, `text`, `chart`, `usage`. Event and status shapes are duplicated in `backend/agent-protocol.ts`, `frontend/src/lib/chat.ts`, `frontend/src/lib/chat-status.ts` — keep them in sync.
- **Agent is a seam.** `backend/agent.ts` returns an async generator of events: mock without `AGENT_SERVICE_URL`, Python service with it. Route, transport and client do not change.
- **Python service.** `POST /run` (NDJSON, same events) + `POST /title` (chat naming). Agents by `agentId` in `agents.py`; tools: web (`search_web`, `fetch_page`), SQL (`list_databases`, `describe_schema`, `run_sql`, read-only, 3 demo DBs), documents (`list_documents`, `search_documents`, `read_document` — only files of the current project, sent as `knowledge`), charts (`render_chart`). Statuses come from LangGraph events; usage from `usage_metadata`; `threadId` goes as `x-opencode-session`.
- **User agents are data.** `/dashboard/documents/agents` creates agents stored in `user_agents`; tools by allowlist id only (`web_search`, `fetch_page`, `calculate`, `charts`, `sql`, `documents`). Built-in agents stay in code.
- **History in SQLite.** `chat_threads`, `chat_messages` (+ `charts`, `agent_id`, `project_id`), `chat_message_usage`, `chat_shares`, `project_files`, `user_agents`. Schema from `initChatSchema()` / `initProjectsSchema()` and `npm run auth:migrate`. Token spend is written with the reply and aggregated by `/api/usage/me`.
- **Projects** hold files (`.txt`, `.md`, `.pdf`, `.docx`) converted to Markdown on upload (`backend/markdown.ts`) and chats scoped to the project.
- **Settings switches** in localStorage: mock agent (`mira.agent-mode`), agent-written chat titles (`mira.chat-title-mode`), selected project/agent, theme (`mira.color-mode`).
- **Frontend rules.** MUI theme is the single source of colors, typography and radii; no hardcoded hex/rgba in components — use `theme.ts` (`brand`, `textAlpha`, chartColors). Styles via `theme.ts` + `sx`, no per-component CSS beyond `index.css`. All motion is disabled under `prefers-reduced-motion`.
- **Design standards.** Spacing on a 4/8 px grid, base step 8 (`theme.spacing(1)`); no arbitrary 10/14/18/20 px. Radii from `radii`: `subtle` 4, `control` 8, `surface` 12, `panel` 16 — no pill shapes, only true circles stay round. Type: Allo, `rem` from 16 px; body 17/15 px, never below 15 except overlines/captions; headings 600 weight max, line-height ≥ 1.06. Touch targets ≥ 44×44 px. Palette is neutral Primer roles; accent is graphite, color only for semantic states.
- **Allo has no Cyrillic.** Interface text is English; adding Russian requires choosing a Cyrillic fallback font.

## Setup

1. `cp .env.example .env`, set `BETTER_AUTH_SECRET`.
2. `npm run auth:migrate` — creates `./data/auth.db`.
3. Google/GitHub: `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (+ callback `http://localhost:3000/api/auth/callback/google`), same for GitHub.
4. `npm run dev` — Vite `:5173` + Hono `:3000`.
5. Agent: install `uv`, set `OPENCODE_API_KEY` in `.env` (`AGENT_MODEL`, default `hy4-flash`). `npm run dev` also starts the Python service on `:8000`; `npm run dev:agent` alone. Without a key `/run` returns 503 and the chat falls back to the mock.

## Repository rules

- Commit every change; no uncommitted changes after a task.
- This repository is independent of the other projects in the workspace.
- Conventional Commits, short and to the point; one commit = one meaningful unit.
- No secrets, `node_modules` or build artifacts.
- Before committing: `npm run build`, `npm run lint`, `npm test`; in `agent-service/`: `uv run ruff check .` and `uv run pytest`.

## Notes for the agent

- Check whether MUI/React can solve a task before adding a dependency.
- Do not change the stack (React + MUI + Allo + better-auth + assistant-ui) without agreement.
- Interface text stays English.
