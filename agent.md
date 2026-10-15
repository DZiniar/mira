# demo1 — AI chat with an agent

First demo application in the working folder: a web interface for talking to an AI agent.

## Project idea

A React chat application where the user talks to an AI agent. It has auth, conversation history and a typical assistant interface (messages, input, streaming reply, agent tools).

## Stack

| Task | Solution |
| --- | --- |
| UI framework | React |
| Components and theme | MUI (Material UI) |
| Font | [Allo](https://allo.joshpuckett.me/) — `npm i allo-font` |
| Auth | [better-auth](https://www.better-auth.com/) |
| Backend | [Hono](https://hono.dev/) + `@hono/node-server` |
| Database | SQLite (`better-sqlite3`) |
| Chat with the agent | [assistant-ui](https://www.assistant-ui.com/) |
| Agent | Python + [LangGraph](https://langchain-ai.github.io/langgraph/) + [OpenCode Go](https://opencode.ai/docs/console/go/) (OpenAI-compatible API) |
| Charts | [MUI X Charts](https://mui.com/x/react-charts/) (`@mui/x-charts`) |

## Font

We use **Allo** (Josh Puckett), SIL Open Font License, a variable font.

- Install: `npm i allo-font`
- Load: `import 'allo-font/allo.css'` in `frontend/src/main.tsx`, no external CDN.
- Variable axes: `wght` 100–900, `ROND` 0–100 (roundness), `opsz` 14–32 (optical size adjusts automatically).
- The main interface font is set through the MUI theme (`typography.fontFamily`), so the whole UI and chat use Allo.
- There is a true oblique (not synthetic) in every weight, tabular figures, arrows and a set of interface symbols.

**Important: Allo has no Cyrillic** (Latin only, 734 glyphs). That is why interface text is in English. A Russian localization would need a Cyrillic fallback font (Allo is based on Inter 4.1, and Inter is the closest match in character).

## Key decisions

- **MUI is the only UI library.** Chat components from assistant-ui are wrapped/styled through the MUI theme rather than pulling in a second design system.
- **assistant-ui is the chat layer.** `useLocalRuntime` is used with the `miraChatModel` adapter and the `Thread`, `Message`, `Composer` primitives; custom rendering for MUI lives in `components/chat/ChatThread.tsx`.
- **The backend streams NDJSON.** `POST /api/chat/messages` responds with `application/x-ndjson` (`hono/streaming`): one JSON event per line, no SSE. There are five event types — `{ type: 'thread', threadId, title }`, `{ type: 'status', status }`, `{ type: 'text', delta }`, `{ type: 'chart', chart }` and `{ type: 'usage', model, inputTokens, outputTokens }`, so the saved thread id, agent status, reply text, charts and token spend all travel over one connection. The client (`lib/chat.ts`) buffers incomplete lines and passes events to the runtime; the adapter accumulates text and inserts charts at the right place in the reply, collects statuses in the `lib/chat-status.ts` store and spend in the `lib/token-usage.ts` store with a per-model breakdown. The route talks to the agent only through `backend/agent.ts` — that is where the choice between the mock and the Python service lives. New reply chunks appear smoothly: `MarkdownText` remembers the boundary of the previous render, and a rehype plugin, after parsing Markdown, wraps only the fresh range in `span.mira-stream-chunk`; the `mira-stream-chunk-in` CSS animation reveals it over 180 ms, older chunks stay unanimated, and saved replies render in full (with `prefers-reduced-motion` the animation is disabled by a global rule).
- **Mock agent on the backend.** `backend/agent.ts` isolates the agent from the HTTP layer: the route calls `runAgent({ message, history, agentId, threadId, knowledge })` and gets an async generator of `status` / `text` / `usage` events. With `AGENT_SERVICE_URL` set, the generator comes from the Python service (`backend/agent-client.ts`); without it the mock runs. The transport, stream format and client are the same in both cases. The mock knows the conversation history (the number of previous turns), distinguishes a greeting, a capabilities question, a chart request and a regular request, and replies with one of the canned texts; every reply ends with a note that the reasoning is a stub. Pacing (status pauses and 40 ms per word) applies only to the mock: the real stream runs at the model's speed. The set of statuses and event shapes are duplicated in `backend/agent-protocol.ts`, `frontend/src/lib/chat.ts` and `chat-status.ts` — change them in sync.
- **The agent is a separate Python service.** `agent-service/` is FastAPI + LangGraph, package `mira_agent`. `POST /run` accepts `{ message, history, agentId, threadId, knowledge }` and returns NDJSON with the same `status` / `text` / `usage` events, so Hono simply proxies them in `POST /api/chat/messages`, while auth, SQLite and message persistence stay in Node. Agents are separated by functionality: `agents.py` holds a profile (system prompt + tool set) for each `agentId`, and `build_graph` receives only that set. Document Analyst (`documents`) has no permanent tool set: `backend/routes/chat.ts` on every message loads the project's Markdown files through `getProjectKnowledge` (limits `AGENT_KNOWLEDGE_MAX_CHARS` / `AGENT_KNOWLEDGE_MAX_FILES`) and puts them in the request's `knowledge`, and the service builds the `list_documents`, `search_documents` and `read_document` tools for those documents (`agent-service/mira_agent/document_tools.py`). So the agent sees only the files of the project the chat belongs to: other documents and the web are unavailable, and `knowledge` is always `null` for other agents. Long files are split into ~1000-character parts, search scores word matches and returns the best fragments with the file name and part number, and `read_document` opens one part. Project documents change — the next request sees the new set without reindexing. Research Analyst and Planner have web tools: `search_web` searches through a self-hosted SearXNG (JSON API), `fetch_page` downloads a page and extracts readable text. Database Investigator has no internet: `list_databases` reads `data/demo/manifest.json`, `describe_schema` shows `CREATE TABLE` from `sqlite_master`, and `run_sql` executes one read-only query (`SELECT` / `WITH`) against one of three demo databases — recruiting, commerce or support. The web and database agents also get the `render_chart` tool (`agent-service/mira_agent/charts.py`): the model describes the chart itself (`bar` / `line` / `pie` / `kpi`), the service validates the shape and limits (24 labels, 4 series, 8 slices, 4 KPIs), and the `chart` event is emitted into the stream from `on_tool_start` — so the image lands between the opening text and the conclusion, just like the mock. The connection opens in `mode=ro` with `PRAGMA query_only`, results are limited by `DEMO_SQL_MAX_ROWS` / `DEMO_SQL_MAX_CHARS`, and a long query is interrupted by `DEMO_SQL_TIMEOUT`. Statuses are derived from LangGraph events (`on_chain_start` → `planning`, `on_chat_model_start` → `thinking`, `on_tool_start` → `searching` / `fetching` with the site domain, `querying` with the database name or `searching_documents` / `reading` with the project document, first token → `executing`), usage comes from the reply's `usage_metadata` (`stream_usage=True`, otherwise with its own `base_url` LangChain does not request the final usage chunk), and the model name comes from `settings.model`: the LangGraph event aggregator concatenates the string fields of `response_metadata` across chunks and produces doubled names. `threadId` goes into the `x-opencode-session` header so OpenCode Go can cache and route by conversation. Cancellation on the client closes the generator, which cancels the `fetch` to the service, and the service stops the stream on `request.is_disconnected()`. Tools and the three marketplace agents are wired in `graph.py` without changing the protocol.
- **User agents are data, not code.** The builder at `/dashboard/documents/agents` creates an agent in two steps: first it asks for a name, description, icon and tool set, while instructions and starter prompts are moved to the agent settings (General → Instructions → Tools), opened from the card menu. A new agent starts as a general assistant with `defaultAgentPrompt` and the selected tools (`web_search` by default), and the Researcher / Document reader / SQL analyst templates fill in ready instructions, a tool set and an icon in the settings. Data lives in the `user_agents` table (`backend/user-agent-store.ts`): name, description, icon, system prompt, a JSON array of tool ids and starter prompts, owner and `archived_at` for soft delete. Built-in agents stay in code (`AgentsPage.tsx` + `agents.py`), so old `?agent=analyst` links and saved threads do not migrate. The `/api/agents` API (list/create/get/patch/delete) always checks the owner, someone else's id returns `404`, the limit is 12 active agents, and a duplicate name regardless of case returns `409`. Tools are selected only by allowlist id (`web_search`, `fetch_page`, `calculate`, `charts`, `sql`, `documents`); the client never sends function names, schemas or code. On a new message `backend/routes/chat.ts` resolves `ua_…` to the owner's config and passes `agentConfig: { name, systemPrompt, tools }` to `POST /run`; Python repeats the id and length validation, composes the prompt from `CUSTOM_BASE`, the user instruction and guidance blocks only for enabled tools, and attaches `documents` only when the project has readable files. Prompt edits apply from the next message in any thread; an archived agent keeps answering in old chats but does not open for new ones. An id of the form `ua_` + UUID (39 characters) fits the current `max(40)` limit. Threads return `agentName` from `LEFT JOIN user_agents`, so the header, sidebar and share page show the name without a separate agent list request; the client `agentName()` returns `null` for `ua_` so the uuid never reaches the UI. The mock recognizes `agentConfig` and replies as the agent with a list of its tools.
- **Provider is OpenCode Go.** The OpenAI-compatible endpoint is `https://opencode.ai/inference/go/openai/v1`, the key comes from OpenCode Console in `OPENCODE_API_KEY`, and the model is in `AGENT_MODEL`. The default is `hy4-flash` — the cheapest Go model ($0.07 / $0.281 per 1M tokens), which does not spend the Go allowance beyond paying for tokens. Paid options are cheaper than the rest: `glm-5.3-flash` ($0.15 / $0.50 per 1M) and `deepseek-v4.1-flash` ($0.15 / $0.60, with a ×2 multiplier during weekday peak hours). `langchain-openai` works with Go like regular OpenAI: there is no custom client. The key is read only by the service and never reaches the browser or Node.
- **Switching to the mock is in Settings.** The Agent card at `/dashboard/settings` has a "Use mock agent" switch: the choice lives in localStorage (`mira.agent-mode`, values `live` / `mock`) and is sent as the `agentMode` field with every message. With `mock`, the route uses the mock and its pacing and does not call Python, so no tokens are spent. `/api/config` returns `agentServiceEnabled`; if the service is not connected, the switch is disabled and the mock is always selected. The choice does not affect saved threads: it is a property of the next request, not of the conversation.
- **Chat names are optional through the agent.** The same Agent card has a "Name chats with the agent" switch: the choice lives in localStorage (`mira.chat-title-mode`, values `prompt` / `agent`) and is sent as the `titleMode` field with the first message. With `prompt` (the default), the title is the first 60 characters of the first question; with `agent`, after saving the first reply the backend calls `POST /title` on the Python service with the first message and reply, the model writes a short topic name (2–6 words, up to 60 characters, in the language of the message, without copying the question), and the route updates `chat_threads.title`. The switch is available only with a connected live agent: the mock does not write titles, and a failure or timeout of `POST /title` keeps the title from the first message, so the name can never break the reply. Generation is awaited until the `completed` event, so the Recent list already shows the new name after completion; a cancelled reply keeps the title from the first message.
- **Charts in agent replies.** For a request about a chart, statistics, usage or analytics, the mock replies like the Analytics page, but with three compact blocks: a KPI row, a bar chart of conversations and a topic donut on the same demo numbers (7 / 30 / 90 days, the period is guessed from words in the request). A line chart is not included in the set so the reply does not take over the whole conversation, but the renderer supports the `line` type. The chart description is `ChatChart` in `backend/chat-store.ts` (`kpi` / `bar` / `line` / `pie`) and its copy in `frontend/src/lib/chat-charts.ts`. The backend sends the `chart` event between text chunks, so the introduction comes before the charts and the mock note after. On the client the adapter stores the reply as ordered parts (`text` and `data` named `chart`), and `MessagePrimitive.Parts` renders them through `components.data.by_name.chart` — the `components/chat/MessageChart.tsx` component repeats Analytics' palette, axes and legends in compact form. Blocks appear strictly one after another, not in a single frame: the delay is taken from the chart's number in the reply (`chart-N` in the part id, 260 ms per block with a 320 ms entrance, so the next one starts when the previous is almost settled), and KPI cells step by 60 ms; the animation is `useEnterMotion` with a 6–8 px vertical shift, disabled under `prefers-reduced-motion`. Height is saved inside a block: KPI is one card with cells in a row (4 on `sm+`, 2×2 on mobile), the donut and legend share one row on a wide bubble, and chart heights are 132–144 px. Persistence: each chart remembers `after` — the number of text characters before it — the array is stored in the `chat_messages.charts` column (JSON) and on thread load is split back into the same parts (`toMessageParts`), so the order of text and charts does not change after a reload. The same renderer is used by the share page and Markdown export (there charts are labeled with a `[Chart: …]` line). The live agent builds charts itself through the `render_chart` tool: the Python service validates the arguments and sends a `chart` event, `backend/agent-client.ts` re-checks the shape (`isChatChart`) before passing it to the route, and the route saves the chart with the same `after` as the mock. The model takes chart numbers only from its tool results or from the user message; the `line` type is available here too. Prompts bias the choice toward round charts: if the numbers are shares of one whole (distribution, composition, top categories plus `Other`), the agent draws a `pie`, not bars; bar/line remain for time, size and order. The agent is proactive: with comparable numbers it draws a chart even if the user did not ask, and says so in one phrase; if a chart does not fit, it reminds the user that the numbers could be shown as a chart.
- **Conversation history is in SQLite.** The backend creates a thread on the first message (`chat_threads`: id, owner, title, selected agent `agent_id`, time) and writes every message to `chat_messages` (role, text, time). The title is the first 60 characters of the first question or the name from the agent if the corresponding switch in Settings is on. The user message is saved before streaming starts, the reply after it finishes (on cancellation, the part that arrived). The first stream event returns `threadId` so the client continues the same thread. `GET /api/chat/threads` returns the latest 50 conversations with a preview of the last message, `GET /api/chat/threads/:id` returns a conversation with messages; both check the owner. The chat schema is created by `initChatSchema()` at API start and in `npm run auth:migrate`; the database file is shared with better-auth (`backend/db.ts`).
- **Message actions.** Under a bubble, on hover or keyboard focus, a compact panel appears (`components/chat/MessageActions.tsx`): for a user message — Copy and Edit, for an assistant reply — Copy, Regenerate and a branch picker (`BranchPickerPrimitive`), shown only when the message has more than one version. The buttons are assembled from `ActionBarPrimitive`/`BranchPickerPrimitive` and rendered as MUI `IconButton` through `render`: visually 36×36 px with an 8 px radius, the hit area is expanded by a pseudo-element to 44×44 px. The icon row is pulled to the bubble edge with a negative margin. On screens without hover the panel is always visible. Edit replaces the user bubble with an inline form on `ComposerPrimitive`, and saving starts a new run with the edited text. Regenerate is `ActionBarPrimitive.Reload`; before restart a flag is set in `lib/chat-model.ts`, so the adapter sends `regenerate: true` and the backend does not write the same question to history a second time (`addChatMessage` is skipped).
- **Share and export of a conversation.** The panel header has Share and Export buttons (`components/chat/ChatThreadActions.tsx`). Share creates a public read-only link `/share/:token` (`POST /api/chat/threads/:id/share`); the conversation opens in a `Dialog` with copy and the system `navigator.share` when available. The token is deterministic: one `chat_shares` token per thread, and a repeated Share returns the same URL. The public page `pages/SharedChat.tsx` reads `GET /api/shared/:token` without a session and shows the messages without a composer. Export downloads a Markdown transcript from `GET /api/chat/threads/:id/export` (title, "You" and "Mira" blocks). Both buttons are disabled until the conversation has a saved id.
- **Recent is in the workspace sidebar.** Under the Chat item in the Workspace group, the three latest conversations are shown (title and time), and a "Show all (N)" button expands the whole list inside the scrollable navigation column. Expansion uses `Collapse` with a height animation, new rows slide in with a slight shift, the chevron rotates; with `prefers-reduced-motion` the animations are disabled. The active conversation is highlighted and determined by the `/dashboard/chats/:threadId` route; `/dashboard` is a new conversation. The row title is truncated to one line, the full text is in `title`. Selecting loads the messages into the runtime (`initialMessages` and a provider remount by `key`), and `/clear` starts a new thread. After creating a conversation and saving the reply, the list is refetched through `useChatThreads` in `lib/chat-threads.ts`.

  On the first list load, three skeleton rows of the same height (44 px) with a wave animation stand in place of the rows: a title of varying width and a time placeholder. The skeleton stays for at least 420 ms so the fast local API does not flicker; with `prefers-reduced-motion` the wave is off but the delay remains. List refresh after a new conversation happens over the previous rows, without a skeleton, so the chat panel is not replaced by a loader.
- **Token spend is real, per model, stored on the backend.** The Python service takes `usage_metadata` from the model's final chunk and the model name from `settings.model` (`response_metadata` is doubled in the LangGraph stream); the mock labels its estimates with the model `mock`. The backend writes `{ model, inputTokens, outputTokens }` to the `chat_message_usage` table in the same transaction as the reply (`addChatMessage`), so billing never diverges from history. `GET /api/usage/me` aggregates tokens for a period, computes deltas and returns a `models` breakdown — on `/dashboard/usage` this is the "Spending" card with a donut of input/output token cost and rows per model. Cost is computed on the backend (`backend/model-pricing.ts`): the model price in USD per 1M tokens, `hy4-flash` — $0.07 / $0.281, `glm-5.3-flash` — $0.15 / $0.50, `deepseek-v4.1-flash` — $0.15 / $0.60, `mock` and unknown models — at the standard paid rate, so the demo also shows an amount. The response includes `costInput`, `costOutput`, `cost`, `costDelta` and `cost` for each model. The client store `lib/token-usage.ts` (key `mira.token-usage.v2`) remains only for the instant counter in the header: it adds the real numbers from the `usage` event and keeps a per-model breakdown, and after each reply it invalidates the `usage-stats` cache so the Usage page immediately sees the new server totals. The header amount counts up smoothly over 600 ms (ease-out; immediately under `prefers-reduced-motion`), and `title` holds the per-model breakdown; the model name is not shown in the header itself.
- **Agent statuses.** The set: `planning`, `thinking`, `executing`, `tool_calling`, `searching`, `searching_documents`, `reading`, `fetching`, `querying`, `waiting`, `retrying`, `completed` (plus the client-side `idle`). The mock sends `planning → thinking → tool_calling → waiting → executing → completed`, text goes out during `executing`; the Python service — `planning → thinking → searching/fetching/querying/searching_documents/reading → executing`, and the route adds `completed` after saving the reply. The `status` event may carry `detail`: for `searching` it is the domains of the results (`Searching the web · www.elysee.fr, www.britannica.com`), for `fetching` — the page domain (`Fetching www.python.org`), for `querying` — the database (`Querying database · commerce`), for `searching_documents` — the search query (`Searching project documents · refund policy`), for `reading` — the file name (`Reading handbook.md`). The label stays visible after the first token while a search, read or SQL query is in progress. The status is shown inside the assistant bubble while it has no text (`components/chat/AgentStatus.tsx`): a dot + label instead of the message, before the first token. As soon as text arrives, the label gives way to `MessagePrimitive.Parts`. A cancelled or failed run resets the status to `idle`. **Run cancellation (`message.status` = `incomplete` with reason `cancelled`):** if part of the text already arrived, the bubble keeps that text and an `Interrupted` label appears below it; if there was no text, the bubble is not rendered at all. The set is duplicated in `backend/agent-protocol.ts` and `frontend/src/lib/chat-status.ts` — change both.
- **better-auth is the auth layer.** Sessions and chat protection; the chat is available only to signed-in users.
- **Two ways in.** Regular sign-in/sign-up (email + password, Google/GitHub when keys are present) and demo access through the anonymous plugin: a guest session without email that can later be linked to an account (`onLinkAccount`).
- **Demo access right on the login page.** Instead of a separate "Just looking around?" block, the text "Or use demo access." sits under the form description; a click fills in the public login and password of the shared demo account, and the user signs in like a regular account. The account (`DEMO_EMAIL` / `DEMO_PASSWORD`, by default `demo@mira.dev` / `mira-demo-2026`) is created at API start in `ensureDemoAccount()`. The login and password are exposed to the frontend through `/api/config` — they are deliberately public demo data, not a secret.
- **Login page without scrolling.** The layout takes exactly the viewport height (`100dvh`), and the card is centered with auto margins (`margin: auto`), not flex centering: when it overflows, the top of the card remains reachable instead of being clipped. On very short screens only the card area scrolls, and the scrollbar is thin and visible — it serves as a hint that there is content below.
- **We do not ask for a name.** The sign-up form has only email and password. better-auth requires `name`, so on sign-up it is taken from the local part of the email (`you@example.com` → `you`); social providers supply the name themselves.
- **Dashboard is the entry point after auth.** `/dashboard` is protected by `RequireAuth`; after sign-in, sign-up, a demo session and OAuth the user lands there. The shared layout `DashboardLayout`: a compact side navbar (`DashboardSidebar`) 232 px wide and content through `Outlet`. The sidebar has the logo, navigation groups by importance (Workspace: Chat and recent conversations; Library: Projects / Marketplace; Account: Usage / Settings; Admin: Analytics) and an account block with a menu.
- **The workspace is exactly the viewport.** `DashboardLayout` holds `height: 100dvh`; the content column gets `minHeight: 0`, and `Outlet` sits in a flex container with `overflowY: auto`. So the page does not stretch with content: settings scroll inside that column, and chat takes the available height.
- **The sidebar is adaptive.** On `md+` it is a sticky rail for the full screen height (`100dvh`, logical `borderInlineEnd`); on mobile it is hidden, and a compact `DashboardHeader` appears on top with a menu button, logo and demo badge. The button opens the sidebar as a temporary `Drawer`; following a link closes it.
- **Navigation groups are overlines.** `DashboardNav` draws a `ListSubheader` above each group (overline, `text.secondary`), so `SidebarPanel` does not label the Workspace section separately. Groups go by importance: Workspace (Chat) — the main action, Library (Projects / Marketplace) — working with materials, Account (Usage / Settings) — personal service sections at the bottom, Admin (Analytics) — workspace analytics available to all signed-in users. The active item is computed from `pathname`: items with `end: true` match exactly, otherwise one item would be highlighted on all nested pages.
- **The Documents section is a skeleton.** `/dashboard/documents` (index) and `/dashboard/documents/agents` use the shared `DocumentsShell` (overline → `h1` → lead; the overline is overridden by a prop). `/dashboard/documents` is still empty (`DocumentsEmptyState`), while `/dashboard/documents/agents` is the agent marketplace (the sidebar item and overline say Marketplace): three cards of future agents — Research Analyst (web search, page fetching, charts, calculator), Document Analyst (project file list, document search, document reading, citations) and Database Investigator (SQL query, table schema, list of three demo databases, read-only access; no web tools). The card shows a tool counter, name, description, a list of tools as soft chips and a full-width Open agent button that leads to chat with `?agent=<id>`; on hover and focus the card lifts and gets a stronger shadow; all three agents are connected to the Python service, and Document Analyst works with the files of the project where the chat is open. The selected id is sent with the first message and saved in `chat_threads.agent_id`, so after opening a thread from the sidebar or a reload the agent name above reply bubbles is not lost. The id → label names live in `lib/agents.ts`. Catalog data is an array in `pages/documents/AgentsPage.tsx`, card markup is `components/documents/AgentCard.tsx`. Empty-chat buttons depend on the selected agent: `lib/agent-starters.ts` holds four prompts per agent — Research Analyst about search, source checking and charts, Database Investigator about the database list, schema, SQL and charts, Document Analyst about the file list, passage search, comparison and citations; without an agent the general Mira set remains.
- **Projects — creation, chats and files.** `/dashboard/documents/projects` is a project grid with a New project button: the dialog asks for a name and description, `POST /api/projects` creates the project and refreshes the list without leaving the page. `/dashboard/documents/projects/:projectId` shows the name, description, a Files panel and the project's chat list, and the New chat and Chat with agent actions (a three-agent menu) lead to `/dashboard/documents/projects/:projectId/chat` (optionally `?agent=<id>`); a saved chat opens at `/dashboard/documents/projects/:projectId/chat/:threadId`. Chat inside a project is the same `Dashboard`; the route passes `projectId`, the adapter sends it with the first message, the backend checks the owner and writes `chat_threads.project_id`; the project page reads `/api/projects/:projectId` (project + its threads and files) and refreshes on the chat history revision. Someone else's thread does not open through a project route. The Chats and Files panels split the screen height equally and each scrolls inside itself (`DocumentsShell` with the `fill` prop), so the project page does not scroll as a whole. Files are uploaded with the Upload files button (several at once allowed): only `.txt`, `.md`, `.pdf` and `.docx` are allowed — the extension is checked both by the browser (`accept`) and the backend (415 for others). `POST /api/projects/:projectId/files` accepts the multipart field `file`, `backend/file-storage.ts` writes the bytes to `UPLOAD_DIR` under a generated name (limit `MAX_UPLOAD_MB`, 25 MB by default), and metadata (name, MIME, size, key) lives in `project_files`. Download goes through `GET /api/projects/:projectId/files/:fileId/download` with `Content-Disposition`, deletion through `DELETE /api/projects/:projectId/files/:fileId`; both check the owner. On upload each file is converted to Markdown (`backend/markdown.ts`) and the text is stored in `project_files.markdown`: `.txt` and `.md` are saved as-is, `.docx` is parsed by Mammoth with headings, lists and tables, `.pdf` is read page by page through PDF.js (`unpdf`), pages separated by `---`. A file without readable text (for example, a scanned PDF) is rejected with `422`, and the written bytes are deleted so no empty rows remain in the database. A Markdown copy is returned by `GET /api/projects/:projectId/files/:fileId/markdown`; in the Files panel each row has a view button that opens a dialog with rendered Markdown, and the label shows the copy size. For uploads made before the parser existed, the column is added by a migration in `initProjectsSchema`, and the text is backfilled by `npm run parse:files`. Databases in projects are not connected yet.
- **Settings is a separate page.** `/dashboard/settings` under the same layout: display name editing through `authClient.updateUser`, read-only email and a session card with sign-out. The text is in English.
- **Usage is a personal section with charts.** `/dashboard/usage` shows the current user's activity in the same rhythm as Analytics: a period switch (7 / 30 / 90 days), four KPI cards (spend in USD, conversations, messages, active days) with a delta to the previous period, a stacked chart of sent and received messages, a donut of input/output token spend and a line chart of started conversations. Counters and series are computed by the backend from SQLite (`GET /api/usage/me?period=…`): conversations by `chat_threads.created_at`, messages by role, "active days" by days with messages; the bucket is a day for 7 days and a week for 30 and 90, and the first and last buckets may be partial. Dollar amounts are computed from each model's tokens at its price per 1M tokens (`backend/model-pricing.ts`); small amounts are shown with four decimals so they do not round to $0.00. The empty state leads to chat. Period data is cached in `lib/usage-stats.ts`, the workspace warms up 30 days on mount (`DashboardLayout`), and the page shows skeleton rows instead of dashes on a cold cache.
- **Analytics is workspace analytics.** `/dashboard/admin/analytics` (Admin group, `InsightsOutlined` icon) shows workspace usage: four KPI cards (conversations, messages, messages per conversation, average reply time) with a delta to the previous period, a weekly bar chart of conversations, a topic donut, a line chart of messages and a top-intents list. The period is switched by `ToggleButtonGroup` (7 / 30 / 90 days), and the chart bucket changes with it (day for 7 days, week for 30 and 90). The route is open to all signed-in accounts; there is no separate `RequireAdmin` on the page anymore.
- **Admins are groundwork for future admin APIs.** `ADMIN_EMAILS` (comma-separated) still defines who counts as an admin; without the variable, the demo account counts as admin while demo access is enabled. The list stays on the server: `GET /api/me` returns only the `isAdmin` flag, `AuthProvider` puts it in context, and `requireAdmin` closes real admin APIs (403 for others). The Admin section and the Analytics page no longer depend on this flag.
- **Charts are MUI X Charts.** `@mui/x-charts` is part of MUI, so no second design system appears; series colors come from the brand palette (`chartColors[mode]`), and axes and grid are styled through `sx` on the same theme tokens. Legends are replaced with custom lists (topics, intents, tokens) to keep Allo typography and percentages next to the labels.
- **Analytics data is a demo stub.** Conversation history is already stored in SQLite, but the Analytics page still reads fixed sets from `lib/usage-demo.ts` for three periods in the shape of the future `/api/admin/analytics` response. The page is labeled "Sample data"; when the API is connected the sets are replaced with server data without changing the layout.
- **Hono is the backend skeleton.** `backend/` mounts `auth.handler` at `/api/auth/*`, serves `/api/me`, `/api/config` and the protected `/api/chat/*` and `/api/usage/*`. The session is put into the middleware context, and the guard returns 401.
- **Vite proxies `/api` to `:3000`**, so in development cookies are same-origin and CORS does not get in the way.
- **Auth is on separate pages.** `/login`, `/signup`, `/demo` with a shared layout; routing via `react-router-dom`. The dialog is no longer used.
- **Top loading bar.** `TopProgressProvider` counts active operations (route change, session check, sign-in/sign-out) and shows a thin indeterminate `LinearProgress` above the header.
- **SQLite for the demo.** `AUTH_DB_PATH` (default `./data/auth.db`); the schema is created by `npm run auth:migrate`. For production the database is changed through a better-auth adapter.
- **The MUI theme is the single source** of colors, typography (Allo) and radii; no hardcoded styles in components.
- **Light and dark themes.** The mode is stored in `ColorModeProvider` (`lib/ColorModeProvider.tsx`): by default `system` — follows `prefers-color-scheme` in real time; the user's choice (`system` / `light` / `dark`) lives in `localStorage` under the key `mira.color-mode`. `createAppTheme(mode)` is assembled through `useMemo` in `App`, so switching changes the palette, shadows and gradients without a reload. The quick toggle (`ColorModeToggle`) sits in the landing header, auth page headers, the mobile header and the sidebar account block — next to the user; theme switching expands as a circle from the click point (View Transitions API, `lib/theme-transition.ts`), the icon rotates the sun and moon into each other over 260 ms, and sun rays expand on hover; with `prefers-reduced-motion` both motions are disabled. The full choice with a System option is in Settings → Appearance. `CssBaseline` paints `html` and sets `color-scheme` so scrollbars and overscroll match the theme.
- **No hardcoded hex in components.** Everything drawn over the theme (translucent fills, shadows, gradients) comes from `theme.ts` through `sx` callbacks with `theme.palette.mode`; for global `::selection` and the focus ring the theme sets CSS variables `--mira-accent` / `--mira-on-accent`.
- **The demo brand is Mira.** The landing page is in English, and the product is positioned as an AI agent for conversations.

## Structure

```
agent-service/
  pyproject.toml  Python service dependencies (uv)
  uv.lock         pinned versions
  mira_agent/
    app.py          FastAPI: /health and the NDJSON POST /run stream
    graph.py        LangGraph: selected agent prompt, model, answer/tools nodes
    agents.py       agent profiles; tool registry and custom agent prompt assembly
    charts.py       render_chart tool: schema, shape and chart limit validation
    tools.py        web tools: search_web (SearXNG JSON) and fetch_page
    database_tools.py  read-only SQL tools over three demo databases
    document_tools.py  project document tools: list, fragment search, part reading
    config.py       env: OpenCode Go, SearXNG, SQL limits, model, timeouts
backend/
  agent.ts      agent seam: mock and the choice between mock and Python service
  agent-client.ts   Python service client: NDJSON over fetch
  agent-protocol.ts event and status shapes shared by the route and client
  auth.ts       better-auth: email/password, OAuth, anonymous demo access
  app.ts        Hono: CORS, /api/auth/*, /api/config, /api/me, chat routes
  config.ts     env and social provider availability
  db.ts         shared SQLite connection for auth and chat
  chat-store.ts schema, list and read conversations, write messages
  project-store.ts project and file schema, list/create, project with chats and files
  user-agent-store.ts user agent schema and CRUD, limits, JSON field parsing
  file-storage.ts write/read/delete uploaded files in UPLOAD_DIR
  index.ts      Node server start
  migrate.ts    apply better-auth schema and chat tables
  middleware/   session, requireSession and requireAdmin
  routes/       chat: reply stream and conversation history; agents: user agents; projects: projects and their files; usage: personal statistics
frontend/
  index.html    Vite entry
  public/       static files (favicon)
  vite.config.ts Vite and /api proxy to the backend
  src/
    auth/         AuthProvider, useAuth, session context
    components/   header, footer, chat mock, top progress, auth form
    components/auth/ shared sign-in/sign-up form
    components/chat/ runtime provider, chat feed (thread, messages, composer), message action panel, conversation Share/Export, agent status and charts in the bubble
    components/dashboard/ sidebar, nav with recent conversations, mobile header and shared workspace layout
    components/documents/ Documents section shell, empty state and marketplace agent card
    lib/          better-auth client, public config, progress hooks, chat transport, chart types and parsing, conversation history and share/export, status, token spend, agent mode, selected agent and project stores, model adapter, projects and their files, analytics demo data, theme mode
    sections/     Hero, Features, HowItWorks, Faq, CtaBand
    pages/        Landing, Dashboard, Settings, Usage, Analytics, SharedChat
    pages/documents/ ProjectsPage, ProjectPage, AgentsPage (marketplace), DocumentsPage — Documents section pages
    pages/auth/   LoginPage, SignUpPage, DemoPage, AuthPageLayout
    auth/RequireAuth.tsx  guard for private routes
    theme.ts      MUI theme: light/dark palettes, gradients, shadows, typography, component defaults
    index.css     global styles, focus, prefers-reduced-motion
```

The shared `package.json`, `.env` and `node_modules` stay at the project root (`demo1/`): `backend/` and `frontend/` are separate source folders, not separate npm packages. The Python service lives next to them in `agent-service/` with its own `pyproject.toml` and `uv.lock`; its environment variables are shared with Node (the root `.env`).

## Spacing and size standards

A single **4/8 px** grid: all spacing is a multiple of 4, the base step is 8 (`theme.spacing(1)`). Arbitrary values (`10px`, `14px`, `18px`, `20px`, etc.) are not used.

- **Sections:** vertical padding 40 px on mobile and 64 px on desktop (`py: { xs: 5, md: 8 }`). Adjacent sections give 80 / 128 px between content, with the divider in the middle. The CTA banner has no top padding (`pt: 0`), since the previous section already provides 64 px.
- **Hero:** 40 px / 64 px (`pt`/`pb: { xs: 5, md: 8 }`), 48 px between text and the chat mock on mobile (`rowGap: 6`).
- **CTA banner:** inner padding 40 px / 48 px (`py: { xs: 5, md: 6 }`).
- **Footer:** 40 px / 48 px (`py: { xs: 5, md: 6 }`), the bottom bar has 24 px of top padding.
- **Container:** max-width 1200 px (`lg`), 24 px on the sides on mobile, 32 px from `sm` (`MuiContainer` in the theme).
- **Section heading → content:** 32 px / 40 px (`mb: { xs: 4, md: 5 }`).
- **Cards:** inner padding 24 px / 32 px (`p: { xs: 3, md: 4 }`), card grid gap 24 px, icon tile 48 px with 16 px to the heading.
- **Buttons:** height from 44 px, inner padding 12×20 px; text buttons 12 px horizontally. Adjacent bordered/filled controls — 12 px, borderless — 24 px.
- **Vertical rhythm inside blocks:** 8 / 12 / 16 / 24 / 32 px; between groups at least twice as much as inside a group.
- **Forms and dialogs:** 24 px / 32 px inner padding, fields and buttons 16 px apart.
- **Header:** height 64 px / 72 px; section `scrollMarginTop` — 88 px (header height + 16 px).
- **Workspace sidebar:** 232 px wide on desktop (264 px in the mobile drawer), 12 px inner padding, navigation rows 44 px high with an 8 px radius and 8 px horizontal padding. Icons are 18 px in a 28 px container, the logo is 20 px, and icons and logo are aligned on one line 20 px from the edge. Group overlines are tight: 12 px on top, 4 px below, 2 px between rows. The logo is pinned to the top, the account block to the bottom; only the navigation column scrolls, so sign-out is reachable at any window height. The `Demo` badge is not duplicated in the sidebar — the demo session is labeled in the account block.
- **Chat layout:** 24 px inner padding, message bubbles 16×12 px, input text aligned with message text.
- **Touch targets:** any interactive element is at least 44×44 px. For text links (footer, logo) we set `minHeight` rather than increasing the font.
- **Contrast:** `text.secondary` (#59636E) on the white canvas — 6.1:1. Small text on a filled accent background is no more transparent than 0.8 alpha (`rgba(255, 255, 255, 0.8)`), otherwise it drops below 4.5:1.
- **No `min-width` on `body`:** a hard 320 px together with a classic scrollbar causes horizontal scroll on narrow screens. Adaptivity is handled by container padding and breakpoints; `width: 100vw` is not used for the same reason.

### Auth pages

`/login`, `/signup` and `/demo` use the shared `AuthPageLayout`, so the rhythm is set once and is not overridden per page.

- **Header** — 64 px on mobile and 72 px on `md+`, no own `py`: the height is set by the inner `Stack`'s `height`. Side padding matches the container (24 / 32 px).
- **Card** — max-width 440 px, 24 px on the page sides on mobile and 32 px from `sm` (like the container), 16 / 24 px top/bottom (`py: { xs: 2, md: 3 }`), inner padding 24 / 32 px (`p: { xs: 3, md: 4 }`), radius `radii.surface` (12 px), not `panel`.
- **Footer** — 16 / 24 px at the bottom, only a one-line `caption`.
- **Rhythm inside the card:** heading → description — 8 px (`mb: 1`); description → content — 24 px (`mb: 3`); fields against each other and field → submit button — 16 px (`Stack spacing={2}`, `mt: 2`); secondary actions — 24 px (`mt: 3`, `Divider my: 3`).
- **Groups:** social buttons 16 px apart, the "or use email" divider 24 px above and below. The error and the "Or use demo access." line are separate blocks with 24 px to the next element.
- **Do not mix 12 and 16 px within one form:** the inter-field step is always 16, between groups — 24.
- The page still takes exactly `100dvh`; when height is short only the card area scrolls, and the scrollbar is thin and visible.
- **The demo access link** is always underlined (weight 600), not only on hover: it is an action, not part of the description, and must not read as regular text.

## Type scale

The font is Allo, sizes in `rem` from the 16 px base. Headings shrink through `clamp()`, so the mobile and desktop sizes are the range bounds.

| Style | Size | Line-height | Weight |
| --- | --- | --- | --- |
| `h1` | 40 → 64 px (`clamp(2.5rem, 5vw, 4rem)`) | 1.06 | 500 |
| `h2` | 32 → 44 px (`clamp(2rem, 4.2vw, 2.75rem)`) | 1.12 | 500 |
| `h3` | 22 px | 1.25 | 600 |
| `body1` | 17 px | 1.65 | 400 |
| `body2` | 15 px | 1.6 | 400 |
| `overline` | 12 px, uppercase | 1.5 | 600, tracking 0.14em |
| `button` | 15 px | — | 500 |

- Body text is never below 15 px, the main text is 17 px. 12 px is allowed only for overlines and captions.
- Heading line-height is at least 1.06: at 1.0 lines stick together.
- Heading tracking — from −0.03em (h1) to −0.02em (h3); for body — around −0.005em.
- Long paragraphs are limited to 520–560 px, section headings to 720 px (`SectionHeading`).

## Radius standards

The interface should look composed, not "bubbly": corners are small and functional. The single scale is `radii` from `frontend/src/theme.ts`.

| Token | Value | Where to apply |
| --- | --- | --- |
| `radii.subtle` | 4 px | badges, tags, tooltips, chips |
| `radii.control` | 8 px | buttons, inputs, icon tiles, menus |
| `radii.surface` | 12 px | cards, dialogs, chat panels, message bubbles |
| `radii.panel` | 16 px | only large banner sections (CTA) |

- `theme.shape.borderRadius` = 8, so MUI components get `radii.control` by default.
- **Do not use pill shapes** (`borderRadius: 999` / `50px`) for buttons, chips and tags. Only true circles stay round: avatars, status indicators, dots.
- The 4/8/12/16 scale is the ceiling. More than 16 px is allowed only in exceptional cases and with justification.
- In components, take radii from `radii`, do not hardcode numbers. In `sx` MUI multiplies a numeric `borderRadius` by `theme.shape.borderRadius`, so pass a string in `sx`: ``borderRadius: `${radii.surface}px` ``.
- In the theme's `styleOverrides`, numbers are treated as pixels directly — there you can pass `radii.*`.
- Nested corners agree: the inner radius is less than or equal to the outer one (for example, a 12 px bubble with a 4 px "tail").

## Palette

The palette is built on Primer roles: no token is named after a color. All values are collected in the `brand` object (`brand.light` / `brand.dark`) and the `textAlpha` / `accentAlpha` / `doneAlpha` helpers in `frontend/src/theme.ts`; components take colors from the theme or from `brand` rather than setting their own hex values. The theme is built by `createAppTheme(mode)`, so every role has a value for both modes.

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `canvas` | `#FBFBFB` | `#181818` | page background |
| `muted` | `#E9E8EC` | `#242425` | soft fills, card surface in dark mode |
| `border` | `#D4D3D8` | `#363536` | borders and dividers |
| `text` | `#181818` | `#FBFBFB` | main text |
| `textMuted` | `#636468` | `#A6A6AA` | secondary text |
| `accent` | `#363536` | `#E9E8EC` | primary: buttons, links, active states |
| `success` | `#3E6B4B` | `#8DBB99` | success: confirmations, growth |
| `danger` | `#A03A44` | `#E39AA2` | error: errors, negative trends |
| `done` | `#6A6B6F` | `#8A8B90` | secondary: accents, completed states, charts |
| `attention` | `#7D5F14` | `#D0B06A` | warning: warnings |
| `onEmphasis` | `#FBFBFB` | `#181818` | text and icons on a saturated fill |

- **The palette is neutral, roles are fixed.** The main accent is graphite; color is carried only by semantic roles (`success`, `danger`, `warning`), so the interface stays calm and states read clearly.
- **Semantics are defined explicitly:** `primary` and `info` — accent, `secondary` — done, `error` — danger, `success` — success, `warning` — attention. Without this MUI substitutes its own red and light blue.
- **Neutrals are cool.** The `grey` and `action` scales (hover, selected, focus, disabled) are built on `text` and `accent`, not on warm black; in dark mode the scale is inverted, so `grey.50` remains a soft surface.
- **Accent inversion.** In dark mode the accent is light, so `onEmphasis` there is almost black; otherwise text on the fill does not pass AA.
- **Charts come from the palette.** `chartColors[mode]` in `theme.ts` (accent, success, danger, done, attention) differ in both hue and lightness; chart pages take the set for the current mode.
- **Translucent layers** are built with the `textAlpha(mode, α)` / `accentAlpha(mode, α)` / `doneAlpha(mode, α)` helpers, not `rgba` literals: dark mode needs a different alpha for the fill to read.
- **Gradients** in the Hero, CTA and auth layout are `pageWash(mode)` and `workspaceWash(mode)` (fills from `done` and `accent` at low alpha, slightly denser in dark mode).
- **Shadows** — `cardShadow` / `floatShadow` / `popShadow` per mode: in dark mode the shadow is built on near-black, otherwise cards blend into the background.
- **Text on a fill** — `onEmphasis` or its opacity no lower than 0.8.

## Sticky patterns

- **Landing header** — `AppBar position="sticky"` and stays on top on all site pages. In the workspace there is no header on desktop: the sidebar plays its role.
- **Section headings** — `SectionHeading sticky`: on `md+` the heading sticks under the header while the section content scrolls. Top offset is `stickyTop` (96 px = 72 px header + 24 px) from `frontend/src/components/SectionHeading.tsx`.
- A sticky heading makes sense only where content is reliably taller than the heading: `Features`, `HowItWorks`, `Faq`. It is not enabled in short sections (Hero, CTA).
- Sticky section layout: two columns `4fr / 8fr` (FAQ — `4fr / 7fr`), `alignItems: 'start'`, `columnGap: 64 px` on `md+`. Content goes in a separate column and does not slide under the heading.
- On mobile sticky is disabled (`position: { md: 'sticky' }`), and the heading sits above the content with normal spacing.
- In `sx`, set `top` as a string with `px` (`top: { md: `${stickyTop}px` }`): MUI multiplies numbers by the spacing step. Otherwise the sticky element "drifts" off screen.
- A sticky element must not cover the header, focus rings or neighboring blocks: set `zIndex: 1` and keep some distance from the edge.

## Chat

The chat panel at `/dashboard` is assistant-ui on top of a custom backend.

- `ChatProvider` creates the runtime through `useLocalRuntime(miraChatModel)` and wraps the feed in `AssistantRuntimeProvider`. When switching between conversations the panel is not fully replaced by a loader: while the saved thread is being read, the feed shows skeleton bubbles (a short user bubble on the right, an avatar tile and a wide assistant bubble on the left), and the composer stays in place (the input and send button are disabled). The skeleton repeats the geometry of real bubbles, so the feed does not jump when messages appear, and it stays for at least 420 ms (`MIN_LOADING_MS` in `lib/chat-threads.ts`) so the fast API does not flicker; with `prefers-reduced-motion` the wave is off. There is no visible "Loading conversation…" label — only a hidden `role="status"` for screen readers. The runtime is still recreated by `key` after loading to raise the thread messages.
- `ChatThread` assembles the UI from primitives: `ThreadPrimitive.Root/Viewport/Messages/Empty`, `MessagePrimitive.Root/Parts`, `ComposerPrimitive.Root/Input/Send/Cancel`. Styles are `sx` inside the component, colors and radii from the theme. The panel does not stretch with the conversation: `Paper` and the chat body are flex children with `minHeight: 0`, only `ThreadPrimitive.Viewport` scrolls, and the panel header and composer stay in place.
- Message text is rendered by a custom `MessageText`: `MessagePartPrimitive.Text` inside `Typography variant="body2"` with `whiteSpace: pre-line`, the streaming indicator is `MessagePartPrimitive.InProgress`. As soon as text appears in a bubble, its width is fixed at `82%` (not fitted to content): otherwise the bubble expands with every new word and already shown lines reflow. While there is no text, the bubble with the agent status stays compact to its content.
- While a reply is in progress, the send button is replaced by `ComposerPrimitive.Cancel` (`AuiIf` on `thread.isRunning`); cancellation is passed to `fetch` through `abortSignal`.
- `lib/chat.ts` is the minimal transport: `POST /api/chat/messages` and reading the body through `TextDecoderStream`. `lib/chat-model.ts` is the adapter that gives the runtime the accumulated text (assistant-ui expects the full reply at each step, not a delta).
- **Feed rhythm and hit areas.** The feed groups a question with its reply: 8 px between messages within a pair and 24 px before each new question, so the conversation reads in pairs. Action icons under a bubble and in the header are 36 px visually with a 44 px hit area, so they are 8 px apart: with a 4 px hit area the hit areas of neighboring buttons overlapped and a tap could land on the wrong button. The send and cancel buttons in the composer are 40 px visually with the same 44 px hit area.
- Bubbles use logical radii (`borderStartStartRadius`, etc.), and action, command menu and composer spacing use `marginInline*` / `paddingInline*` / `insetInline*`: when the page is mirrored, the bubble "tail" and buttons stay on the correct edge.
- The command menu above the composer is aligned to the input field edges (the same 16 / 24 px as the composer's inner padding), neither wider nor narrower.
- Panel header: the `Logo` wordmark, next to it on one line the conversation title from the first message (or the saved thread name, one line, `noWrap`; full text stays in `title`), and on the right token spend. The selected agent's name sits above each reply bubble (default `Mira`), and the avatar letter comes from that name. The header is split into three groups: wordmark with title (8 px inside), conversation actions and token counter (16 px between groups), so the title does not read as part of the buttons. While there is no title, the space next to the logo is empty: there is no "New conversation" label in the header or in the prompts. When a title appears or changes, it fades in smoothly (`mira-title-in`, 240 ms; under `prefers-reduced-motion` the animation is off). Below `sm` the Share and Export buttons are collected into a `⋯` menu (`Conversation actions`): on a narrow screen the two icons ate the title, but the actions must not disappear.
- Token spend arrives as the last event before `completed` with the model name, is stored in `chat_message_usage` and aggregated in `/api/usage/me`; the counter with the breakdown is in the panel header (`components/chat/TokenUsage.tsx`), billing per model is on the Usage page.
- The empty state opens with a large `mira.` wordmark instead of an icon and offers four starter prompts (`ThreadPrimitive.Suggestion` with `send`): a click sends the prompt immediately and starts a conversation, with no manual input. The buttons form a 2×2 grid on desktop and a column on mobile, so the state fits the panel without scrolling; the list is `starterPrompts` in `components/chat/ChatThread.tsx`.
- **Composer commands.** The set and parsing live in `lib/chat-commands.ts`; they run locally and do not go to `POST /api/chat/messages`. `/clear` cancels the current run and resets the thread (`thread.reset()`), `/help` adds an assistant message with the command list to the feed, `/copy` copies the last reply text to the clipboard (confirmation via `Snackbar`), `/stop` cancels the running reply. While `/` is typed in the field, a menu of matching commands opens above the composer: a click runs the command, Enter — the exact name or an unambiguous prefix; an unknown command is not sent, a hint appears instead. Interception — `onSubmit` on `ComposerPrimitive.Root` and `onClickCapture` on the send button; a lone `/` is not sent. Commands are not mentioned in the field placeholder — the hint "Type / for commands." is in the label under the composer.
- Replies come from the Python service when `AGENT_SERVICE_URL` is set; without it the mock in `backend/agent.ts` runs. The conversation thread and all messages are stored in SQLite, and reopening loads them into the runtime. The route and client do not depend on who answers: the event set is the same.

## Repository rules

- **Commit every change.** Any file change (code, configs, documentation) ends with a commit in git. No uncommitted changes should remain after a completed task.
- `demo1` has its own git repository rooted at `demo1/`; it is independent of `demo2` and the `workfinding` working folder.
- Commit messages follow Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `style:`, short and to the point.
- One commit is one meaningful unit of work; do not mix unrelated changes.
- Do not commit secrets (`.env`, keys), `node_modules` or build artifacts (`dist`).
- Before committing, check that the project builds (`npm run build`) and passes the linter.

## Status

The basic landing page is ready: Vite + React + TypeScript, an MUI theme with the Allo font, an adaptive page (hero with a chat mock, features, how it works, FAQ, CTA, footer).

Auth is connected: `better-auth` + Hono API. Sign-in and sign-up are on separate pages `/login` and `/signup`, demo access on `/demo`; the form supports email + password, Google/GitHub (if keys are set) and an anonymous session. The header shows the user state, a demo-session badge and sign-out. A loading indicator at the top covers route changes and auth requests. Backend skeleton: `/api/auth/*`, `/api/me`, `/api/config`, protected `/api/chat/*` (stubs for the future agent).

A basic `/dashboard` was added (signed-in users only): a navbar with a demo badge, an account menu and Chat / Settings navigation, a chat panel with an empty state and a stub composer. The shared `DashboardLayout` with `Outlet` is used by all workspace pages. Sign-up no longer asks for a name — only email and password. After sign-in and demo access the redirect goes to the dashboard.

The settings page `/dashboard/settings` was added: display name editing, read-only email and a session with sign-out.

The Usage & Analytics page was added: KPI cards by period (7 / 30 / 90 days) and MUI X charts (conversations by week, topics, messages, top intents). The data is still demo data, with a "Sample data" label on the page.

Usage and Analytics were split: `/dashboard/usage` — a personal section in the Account group (conversations, messages, replies and tokens from this browser based on `/api/usage/me`), `/dashboard/admin/analytics` — workspace analytics in a separate Admin group. Admins are set by `ADMIN_EMAILS` on the server; `GET /api/me` returns only the `isAdmin` flag, the route is closed by `RequireAdmin`, and `requireAdmin` exists for admin APIs.

Workspace navigation moved to the sidebar: a sticky 264 px rail on desktop, a temporary `Drawer` on mobile with a compact top bar and menu button. The account block, demo badge and sign-out moved to the sidebar.

The dashboard chat panel was moved to assistant-ui: messages, empty state and composer are assembled from its primitives and styled with MUI, replies stream from `POST /api/chat/messages`. The runtime still replies with fixed text, without a model, but conversations are already saved. The panel header shows token spend (a backend estimate, accumulated in localStorage).

A Documents group appeared in the sidebar with Projects / Agents / Documents items and placeholder pages (`/dashboard/documents`, `/dashboard/documents/projects`, `/dashboard/documents/agents`): a shared page shell and an empty state, no data yet. Navigation is split into groups by importance: Workspace (Chat), Documents, Account (Usage / Settings); later the Admin group was added.

Conversations began to be saved in SQLite: each user has their own history, user messages and replies are written to the database, and the latest conversations appeared under Chat in the sidebar — three by default, the rest expand with the Show all button. Opening a conversation goes through the `/dashboard/chats/:threadId` route. `npm run auth:migrate` creates both auth and chat tables.

Local slash commands appeared in the chat composer: `/clear` starts a new conversation, `/help` shows the command list, `/copy` copies the last reply, `/stop` stops generation. The suggestion menu opens on `/`, and commands are not sent to the API.

Standard chat actions were added: for messages — copy, edit and regenerate with branch switching; in the header — a public read-only share link (`/share/:token`) and Markdown export of the conversation. Regeneration does not duplicate the question in SQLite history.

The palette moved to Primer roles (`canvas`, `muted`, `border`, `text`, `accent`, `success`, `danger`, `done`): colors are named by purpose, not by shade, neutrals are cool, MUI semantics are assembled from the same tokens, and chart colors come from the theme.

Usage got Analytics-style charts and SQLite data: a 7 / 30 / 90 day period, KPIs with a delta to the previous period, stacked bars of sent and received messages, a token donut and a line chart of started conversations. `GET /api/usage/me` computes series on the server from chat history; tokens stay in localStorage. The Admin section with Analytics is open to all signed-in accounts, the separate `RequireAdmin` on the route was removed; `ADMIN_EMAILS` and `requireAdmin` remain for future admin APIs.

A dark theme was added: the palette is split into light and dark (`brand.light` / `brand.dark`), the theme is built by `createAppTheme(mode)`, the mode (System / Light / Dark) is stored in localStorage through `ColorModeProvider` and switches without a reload. There is a quick toggle in headers and the sidebar, and the full choice in Settings → Appearance. All hardcoded rgba, shadows and gradients were moved to theme tokens, so contrast and borders work in both modes.

Usage is preloaded: `lib/usage-stats.ts` caches statistics by period and deduplicates simultaneous requests, and `DashboardLayout` warms up 30 days when entering the workspace. While there is no data, KPIs and activity rows show a skeleton instead of a dash, and the delta chip is not drawn before the response — the page does not look like a minus while loading.

A real model answers the chat now. The separate Python service `agent-service/` (FastAPI + LangGraph) talks to OpenCode Go, and Hono proxies its NDJSON stream into the same `POST /api/chat/messages`: conversation persistence, auth and client events are unchanged. Mock pacing is disabled, statuses (`planning → thinking → searching/fetching/querying → executing`) come from LangGraph events, and `usage` comes from the real model reply. Web agents can search the internet: `search_web` queries a self-hosted SearXNG (`SEARXNG_URL`), `fetch_page` reads a selected page, and the `fetching` status shows its domain. Database Investigator gets no internet: its tools are `list_databases`, `describe_schema` and `run_sql` against three demo databases, and the `querying` status shows the database name. Settings → Agent has a "Use mock agent" switch to answer with canned replies and not spend tokens: the choice is stored in the browser and sent with every request. Without `AGENT_SERVICE_URL` the app still works on the mock.

Project files are now parsed to Markdown on upload and stored in SQLite. `backend/markdown.ts` turns `.txt`, `.md`, `.pdf` and `.docx` into text (DOCX through Mammoth, PDF page by page through `unpdf`), the result goes to `project_files.markdown`; a file without text is rejected with `422`. A new migration adds the column to an existing database, `npm run parse:files` backfills old uploads, `GET /api/projects/:projectId/files/:fileId/markdown` returns the copy, and the Files panel has a Markdown preview and the copy size.

Database Investigator is separated from the web agents: it gets only SQL tools against three demo databases (`list_databases`, `describe_schema`, `run_sql`), the internet is unavailable to it, and the query progress shows a `querying` status with the database name. The tool set and prompt are selected by `agentId` in `agent-service/mira_agent/agents.py`. Document Analyst gets the files of the project the chat is open in: Node sends their Markdown with the request, and the service searches fragments and reads the needed parts (`list_documents`, `search_documents`, `read_document`). The web and other projects are unavailable to it. Next stage: document comparison and moving the token counter to the server.

## Auth setup

1. `cp .env.example .env` and fill in `BETTER_AUTH_SECRET` (for example, `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`).
2. `npm run auth:migrate` — create tables in `./data/auth.db` (the `data/` folder and `*.db` are in `.gitignore`).
3. For Google: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, callback `http://localhost:3000/api/auth/callback/google`. For GitHub — likewise, callback `/api/auth/callback/github`.
4. `npm run dev` — Vite (`:5173`) and the API (`:3000`) together.

## Agent setup

1. Install `uv` (if not already) — Python service dependencies are installed from `agent-service/uv.lock`.
2. Get a personal API key in [OpenCode Console](https://opencode.ai/console) and put it in the root `.env`: `OPENCODE_API_KEY=...`. The model is changed through `AGENT_MODEL`: the default is `hy4-flash`, paid options are `glm-5.3-flash` or `deepseek-v4.1-flash`.
3. Run: `npm run dev` starts Vite, Hono and the Python service on `:8000`; separately — `npm run dev:agent`. The first run does `uv sync` itself.
4. Without a key the service returns `503` on `/run`, and the chat can be returned to the mock by removing `AGENT_SERVICE_URL` from `.env`.

## Notes for the agent

- Before adding new dependencies, check that the task cannot be solved with MUI/React.
- Do not change the stack (React + MUI + Allo + better-auth + assistant-ui) without explicit agreement.
- Interface text is in English because Allo has no Cyrillic. Do not add Russian text without choosing a fallback font.
- Styles go through the MUI theme and `sx`, without separate CSS files per component (except the global `index.css`).
- Check the build (`npm run build`) and the linter (`npm run lint`) before committing.
