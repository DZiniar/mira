# Agent builder — implementation plan

Status: implemented. `npm run lint` and `npm run build` pass.

Goal: the user creates an agent in the marketplace — name, icon, instruction,
tool set and starter prompts — and immediately opens a chat with it. The agent
lives in SQLite, belongs to the user and runs on the same LangGraph service as
the built-in agents.

---

## 1. What the user gets

1. `/dashboard/documents/agents` → the **New agent** button.
2. Quick creation asks for a name, description, icon and tool set; the agent
   starts as a general assistant with the default prompt and `web_search` by
   default.
3. Save → the card appears in the **Your agents** section.
4. **Open agent** → `/dashboard?agent=<id>` (and `/dashboard/documents/projects/:id/chat?agent=<id>`).
5. An empty chat shows its starter prompts; the header and bubbles show its name.
6. Card menu: Settings, Duplicate, Archive. Settings — General /
   Instructions / Tools tabs.

Built-in agents (Research Analyst, Document Analyst, Database Investigator)
stay as they are: their catalog in `AgentsPage.tsx`, profiles in `agents.py`.

---

## 2. Key decisions

| Question | Decision | Why |
| --- | --- | --- |
| Where built-in agents live | Stay in code: `AgentsPage.tsx` + `PROFILES` in `agents.py` | Zero migrations, old threads and `?agent=analyst` work as before |
| Where custom agents live | `user_agents` table in SQLite, `/api/agents` API | Owner, permissions, list — on the server |
| How Python learns the config | The config travels in `POST /run` in the `agentConfig` field | Node is the source of truth; Python does not read the auth DB |
| Id format | `ua_` + `randomUUID()` (39 characters) | Does not collide with built-in ids, fits the current `max(40)` limit |
| Deletion | Soft delete: `archived_at` | Old conversations keep working and showing the name |
| Prompt edits | Apply to existing threads from the next message | The config is read on every run; versioning is unnecessary |
| Tools | Allowlist of ids on the server, no function names from the client | The client cannot enable an arbitrary tool |
| Validation in Python | Repeated: id from the allowlist, length limits | Node can only be bypassed through a direct service call, which is closed by a token |
| Mock mode | A separate stub that names the agent and its tools | The demo without a key does not break |

A separate page route is not needed: the editor is a dialog in the marketplace.

---

## 3. Data model

`backend/user-agent-store.ts`:

```sql
CREATE TABLE IF NOT EXISTS user_agents (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  name          TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  icon          TEXT NOT NULL DEFAULT 'smart_toy',
  system_prompt TEXT NOT NULL,
  tools         TEXT NOT NULL DEFAULT '[]',  -- JSON array of tool ids
  starters      TEXT NOT NULL DEFAULT '[]',  -- JSON array of strings, max 4
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  archived_at   INTEGER
);

CREATE INDEX IF NOT EXISTS user_agents_user_updated
  ON user_agents (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS user_agents_user_active
  ON user_agents (user_id, archived_at);
```

`tools` and `starters` are JSON text, like `chat_messages.charts`; parse with shape
validation, and treat a broken string as an empty array.

`initUserAgentsSchema()` is called in `backend/index.ts` next to `initChatSchema()`
and `initProjectsSchema()`, and in `backend/migrate.ts`.

---

## 4. API contract

All routes are under `sessionMiddleware + requireSession`, mounted in `app.ts`
as `/api/agents`.

### Types

```ts
export type AgentToolId =
  | 'web_search'
  | 'fetch_page'
  | 'calculate'
  | 'charts'
  | 'sql'
  | 'documents'

export type UserAgent = {
  id: string
  name: string
  description: string
  icon: string
  systemPrompt: string
  tools: AgentToolId[]
  starters: string[]
  createdAt: number
  updatedAt: number
  archived: boolean
}
```

`user_id` is never exposed.

### Routes

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/agents` | — | `{ agents: UserAgent[] }`, active only |
| POST | `/api/agents` | `{ name, description?, icon?, systemPrompt, tools, starters? }` | `201 UserAgent` |
| GET | `/api/agents/:id` | — | `UserAgent` or 404 (including archived) |
| PATCH | `/api/agents/:id` | partial body | `UserAgent` |
| DELETE | `/api/agents/:id` | — | `{ archived: true }` |

Codes: `400` — validation, `404` — someone else's or missing, `409` — limit or
duplicate name, `422` — unknown tool id (just in case validation let it through).

### Zod schema (one, limits come from it too)

```ts
const agentBody = z.object({
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().max(200).default(''),
  icon: z.enum(agentIconIds).default('smart_toy'),
  systemPrompt: z.string().trim().min(20).max(8000),
  tools: z.array(z.enum(agentToolIds)).min(1).max(6),
  starters: z.array(z.string().trim().min(3).max(120)).max(4).default([]),
})
```

`POST /api/chat/messages`:

- `agentId` remains `z.string().trim().min(1).max(40)`.
- For a new thread: an id with the `ua_` prefix must exist, belong to the
  user and be non-archived, otherwise `400 Unknown agent.`
- For an existing thread the config is read by `thread.agentId`, including an
  archived one.

---

## 5. Tool registry

One list of ids on both sides. Node and Python duplicate it just like statuses
and event shapes are already duplicated: change them in sync.

| id | UI label | Python set | Note |
| --- | --- | --- | --- |
| `web_search` | Web search | `search_web` from `WEB_TOOLS` | SearXNG |
| `fetch_page` | Page fetch | `fetch_page` from `WEB_TOOLS` | |
| `calculate` | Calculator | `CALCULATOR_TOOLS` | safe AST |
| `charts` | Charts | `CHART_TOOLS` | `render_chart`, number validation remains |
| `sql` | SQL query | `DATABASE_TOOLS` | three demo databases, read-only |
| `documents` | Project documents | `build_document_tools(...)` | only if `knowledge` exists |

Files:

- `frontend/src/lib/agent-tools.ts` — id, label, description, icon, warning.
- `agent-service/mira_agent/agents.py` — `TOOL_GROUPS` and set assembly by id.

Rules:

- `documents` without a project or without files: the tool is not attached, and
  the line "No project documents are attached; ask the user to add files" is
  added to the prompt — the agent does not invent citations.
- `web_search` without `fetch_page` — search only.
- Any combination is allowed; `sql` and `web_search` do not conflict.
- `charts` does not include `calculate` itself; that is a separate tool.

---

## 6. Request flow

```
Browser POST /api/chat/messages { agentId: "ua_…", message, … }
  → chat.ts: session, budget, thread
  → if agentId starts with "ua_": getUserAgentForRun(userId, id)
      missing / someone else's → 400
  → runAgent({ …, agentId, agentConfig: { name, prompt, tools } })
  → agent-client.ts: POST /run { …, agentConfig }
  → app.py: custom_profile(...) → tools + composed prompt → LangGraph
  → NDJSON status/text/chart/usage → back unchanged
```

`backend/agent-protocol.ts`: add to `AgentRunInput`

```ts
agentConfig?: {
  name: string
  systemPrompt: string
  tools: AgentToolId[]
} | null
```

`backend/agent-client.ts` passes the field through as-is.

`backend/agent.ts` (mock): an early branch — if `agentConfig` is present, return a
stub like "**{name}** is a custom agent with … This reply is produced by the mock
agent…", with the same statuses and `usage.model = 'mock'`.

---

## 7. Assembling the system prompt in Python

Do not copy other profiles. Extract reusable fragments from the current prompts
and compose a custom one:

```python
CUSTOM_BASE = (
    "You are {name}, a custom agent inside a workspace product. "
    "Answer in the language the user writes in. Be concise and practical. "
    "Never claim you used a tool unless it returned a result. "
    "Never invent data, sources or citations."
)

# Added only for enabled tools, after the user instruction:
WEB_GUIDANCE      # search/fetch: cite links, do not invent pages
SQL_GUIDANCE      # schema before query, one SELECT/WITH, read-only
DOCUMENT_GUIDANCE # only from returned passages, citations [file.md, part N]
CHART_GUIDANCE    # existing constant
CALC_GUIDANCE     # compute through calculate, show the expression
```

Order: `CUSTOM_BASE` → user instruction → blocks for enabled tools.
The user instruction is limited to 8000 characters and cannot override the
allowlist: tools are selected only by `agentConfig.tools`.

Refactoring the built-in prompts — carefully, without changing meaning; if
risky, the guidance blocks are simply duplicated as text in `custom_profile`.

---

## 8. Changes by file

### Backend

| File | What |
| --- | --- |
| `backend/user-agent-store.ts` | **new**: schema, CRUD, limits, JSON field parsing |
| `backend/routes/agents.ts` | **new**: five routes, zod, ownership |
| `backend/app.ts` | `app.route('/api/agents', agentRoutes)` after the guard |
| `backend/index.ts` | `initUserAgentsSchema()` |
| `backend/migrate.ts` | `initUserAgentsSchema()` |
| `backend/agent-protocol.ts` | `AgentRunInput.agentConfig` |
| `backend/agent-client.ts` | pass `agentConfig` to `/run` |
| `backend/agent.ts` | mock branch for a custom agent |
| `backend/routes/chat.ts` | config loading, new `agentId` validation, pass-through |
| `backend/chat-store.ts` | `agentName` in summary/detail via `LEFT JOIN user_agents` |

`agentName` in thread responses: for a custom id — the name from `user_agents`
(including archived), for built-ins — `null`, and the client uses its static map.
This fixes the header, sidebar and public share page without an agent list request.

### Frontend

| File | What |
| --- | --- |
| `frontend/src/lib/agent-tools.ts` | **new**: id → label/icon/description registry |
| `frontend/src/lib/agent-icons.ts` | **new**: icon id → MUI component |
| `frontend/src/lib/user-agents.ts` | **new**: fetch/create/update/archive + `useUserAgents()` |
| `frontend/src/components/documents/AgentCard.tsx` | action slot, Custom badge, icon by id; built-ins unchanged |
| `frontend/src/lib/agent-templates.ts` | **new**: default prompt and Researcher / Document reader / SQL templates |
| `frontend/src/components/documents/AgentCreateDialog.tsx` | **new**: name, description, icon; default prompt and tool |
| `frontend/src/components/documents/AgentSettingsDialog.tsx` | **new**: General / Instructions / Tools tabs, validation, preview |
| `frontend/src/components/documents/AgentIconPicker.tsx` | **new**: shared icon grid |
| `frontend/src/pages/documents/AgentsPage.tsx` | New agent button, Built-in / Your agents sections, card menu |
| `frontend/src/pages/Dashboard.tsx` | custom agent resolution, `starters`, name |
| `frontend/src/components/chat/ChatThread.tsx` | `starters` prop instead of calling `starterPromptsFor` inside |
| `frontend/src/lib/agent-starters.ts` | `startersForCustomAgent(strings)` |
| `frontend/src/lib/agents.ts` | do not return `ua_…` as a name, return `null` |
| `frontend/src/lib/chat-threads.ts` | `agentName?: string | null` type |

### Agent service

| File | What |
| --- | --- |
| `agent-service/mira_agent/agents.py` | `AgentToolId`, `TOOL_GROUPS`, `custom_profile()`, guidance blocks |
| `agent-service/mira_agent/app.py` | `RunRequest.agentConfig`, tools/prompt assembly in `run_agent` |
| `agent-service/mira_agent/app.py` | validation: unknown id → 422, prompt > 8000 → 422 |

Docs: `README.md` (structure, status), `agent.md` (a new item in "Key
decisions").

---

## 9. UI

### Marketplace

```
Agent marketplace                    [New agent]
Built-in agents
[3 existing cards]
Your agents
[custom cards]  or  [dashed empty state + Create]
```

- Custom card: icon, overline `N tools · Custom`, name, description, chips,
  Open agent button, `⋮` IconButton → Edit / Duplicate / Archive.
- Archive — confirmation in a `Dialog` with the text: "Old conversations keep working;
  the agent leaves the marketplace."
- Empty state: heading, 3 points (own prompt, own tools, own prompts),
  Create agent button.

### Creation (Dialog, fullScreen on `xs`)

- name (2–40), description (0–200), icon (12 options, ToggleButtonGroup);
- nothing else is asked: the agent gets `defaultAgentPrompt` and
  `web_search`; instructions and tools are configured later;
- a hint in the dialog: "Instructions, tools and starter prompts can be set up
  later in the agent settings";
- Enter in the name field submits the form, an API error stays in the dialog.

### Settings (Dialog, fullScreen on `xs`, tabs)

General:
- name, description, icon;
- up to 4 starter prompts (add/remove, limit 120).

Instructions:
- textarea 20–8000, character counter;
- 3 templates: Researcher / Document reader / SQL analyst — they fill in ready
  text, tool set and icon (editable);
- hint: "Write the task and the rules. Tone, reply format, what not to do."

Tools:
- checkbox cards with a description and icon;
- `documents` with a "Requires a project" badge;
- `sql` with the label "Read-only demo databases".

On the right — a live card preview (hidden on mobile behind the same column).
Dialog bottom: Cancel / Save changes. Save is enabled only when all tabs are
valid. An API error — an `Alert` in the dialog, the form does not close. Success — a
snackbar and an updated list.

Accessibility: focus in the first field on open, `aria-labelledby` on the heading,
tabs with `role="tabpanel"` and `aria-controls`, errors associated with fields,
icon buttons with `aria-label`.

### Chat

- `Dashboard` gets the agent list (`useUserAgents`) and resolves `agentId`:
  custom → name, starters and icon from the config; built-in → as now.
- Empty chat: custom starters, otherwise the general set.
- Header and assistant label: `thread.agentName ?? custom?.name ?? agentName(id) ?? 'Mira'`.
- `agentName()` for a `ua_` id returns `null` so the uuid never reaches the UI.

---

## 10. Validation and limits

| Field | Limit | Where |
| --- | --- | --- |
| Agents per user | 12 active | `POST`, 409 |
| Name | 2–40, unique among active (case-insensitive) | `POST/PATCH`, 409 |
| Description | ≤ 200 | zod |
| Prompt | 20–8000 | zod + Python |
| Tools | 1–6 | zod + Python |
| Starters | 0–4, each 3–120 | zod |
| `message` | 1–4000 | already exists |

Keep the limits in `backend/user-agent-store.ts` and import them into the route so
they do not diverge. Python limits are independent constants in `agents.py`.

---

## 11. Edge cases

| Case | Behavior |
| --- | --- |
| Agent archived | Disappears from the marketplace; old threads work; a new thread with its id → 400 |
| Agent edited | The next message in any thread uses the new prompt |
| Someone else's id in `?agent=` | Ignored, the chat opens as a general one |
| Someone else's id in the API | 404, not 403 (do not reveal existence) |
| `documents` without a project | The tool is not attached, the agent honestly says there are no files |
| `documents` in a project with empty files | Same |
| Mock mode | A stub with the agent name, without tools |
| Budget exceeded | 402 before creating a thread, as now |
| Share page | The agent name from `agentName` in the `/api/shared/:token` response |
| Regenerate | The config is the same, history is not duplicated |
| User deletion | `user_agents` live separately; a cascade can be added later if desired |

---

## 12. Security

- Tools are selected only by allowlist id; the request body contains no function
  names, schemas or code.
- The owner is checked on every run from the session, not from the request body.
- `sql` remains read-only: `mode=ro`, `PRAGMA query_only`, one `SELECT`/`WITH`.
- `documents` still requires `ownsProject` and the `AGENT_KNOWLEDGE_*` limits.
- The user prompt is data, not code; it is not rendered as HTML, only through
  the existing Markdown renderer.
- External calls to the Python service are closed by `AGENT_SERVICE_TOKEN` / loopback.
- Secrets and `user_id` do not appear in API responses or in the prompt.
- Lengths are limited before sending to the model — protection against cost inflation.

---

## 13. Testing

There are no automated tests in the project, so the checklist is manual plus
`npm run lint` and `npm run build`.

Creation and permissions:
- [ ] create an agent, see it in Your agents, open the chat;
- [ ] empty name / 41-character name / 0 tools / 7 tools → errors;
- [ ] 13th agent → 409;
- [ ] duplicate name → 409;
- [ ] someone else's agent by direct id → 404;
- [ ] archive hides the card, an old thread opens and replies.

Agent behavior (live):
- [ ] a custom agent with `web_search` actually searches, `searching` status;
- [ ] `sql` actually runs a query, `querying` status, a chart is drawn;
- [ ] `documents` in a project cites `[file.md, part N]`;
- [ ] `documents` outside a project does not invent citations;
- [ ] `charts` without `calculate` does not produce unchecked numbers;
- [ ] `calculate` computes;
- [ ] streaming, cancellation, regenerate, saving and reloading a thread;
- [ ] mock mode replies and does not spend tokens.

UI:
- [ ] the mobile dialog is full screen, fields are not clipped;
- [ ] keyboard: Tab through the steps, Enter does not submit the form accidentally;
- [ ] `prefers-reduced-motion` does not break card appearance;
- [ ] dark theme: chips, preview, errors are readable;
- [ ] the share page shows the agent name.

---

## 14. Stages

| Stage | Work | Estimate |
| --- | --- | --- |
| 1 | `user-agent-store.ts`, schema, CRUD, limits, `routes/agents.ts`, mounting | 0.5–1 day |
| 2 | Python: `agentConfig`, tool registry, prompt assembly, validation | 0.5–1 day |
| 3 | `chat.ts` + `agent.ts` + `agent-client.ts`: config loading, mock, errors | 0.5 day |
| 4 | Marketplace: sections, button, card with menu, empty state | 0.5–1 day |
| 5 | Editor: Stepper, form, icons, tools, starters, preview | 1–2 days |
| 6 | Chat: name, starters, deep link, share; `agentName` in responses | 0.5–1 day |
| 7 | Polish, documentation, checklist | 0.5 day |

Total: ~4–6 working days.

Order matters: 1–3 give a working API that can be checked with curl before the UI.

---

## 15. Out of scope

- Public agents and sharing agents between users.
- Prompt versioning and rollback.
- Model selection per agent (`AGENT_MODEL` is currently shared).
- Tool parameters and custom HTTP tools.
- Collaborative editing and team agents.
- Restoring an archived agent (can be added later with one route).

---

## 16. Definition of done

- The user creates an agent from the UI without reloading the page.
- The agent appears in the marketplace and opens in chat via `?agent=`.
- The selected tools, statuses, charts and history saving work in the chat.
- Built-in agents, old threads, share and export are not broken.
- Someone else's agent is inaccessible; limits and lengths are enforced on both sides.
- `npm run lint` and `npm run build` pass.
- README and `agent.md` describe the new feature.
