# Конструктор агентов — план реализации

Статус: реализовано. `npm run lint` и `npm run build` проходят.

Цель: пользователь создаёт своего агента в маркетплейсе — имя, иконка, инструкция,
набор инструментов и стартовые подсказки — и сразу открывает с ним чат. Агент
живёт в SQLite, принадлежит пользователю и работает на том же LangGraph-сервисе,
что и встроенные агенты.

---

## 1. Что получает пользователь

1. `/dashboard/documents/agents` → кнопка **New agent**.
2. Быстрое создание спрашивает имя, описание, иконку и набор тулов; агент
   стартует как общий ассистент с дефолтным промптом и `web_search` по умолчанию.
3. Сохранение → карточка появляется в разделе **Your agents**.
4. **Open agent** → `/dashboard?agent=<id>` (и `/dashboard/documents/projects/:id/chat?agent=<id>`).
5. В пустом чате — свои стартовые подсказки, в шапке и пузырях — своё имя.
6. Меню карточки: Settings, Duplicate, Archive. Настройки — вкладки General /
   Instructions / Tools.

Встроенные агенты (Research Analyst, Document Analyst, Database Investigator)
остаются как есть: их каталог в `AgentsPage.tsx`, профили в `agents.py`.

---

## 2. Ключевые решения

| Вопрос | Решение | Почему |
| --- | --- | --- |
| Где живут встроенные агенты | Остаются в коде: `AgentsPage.tsx` + `PROFILES` в `agents.py` | Ноль миграций, старые ветки и `?agent=analyst` работают как раньше |
| Где живут кастомные | Таблица `user_agents` в SQLite, API `/api/agents` | Владелец, права, список — на сервере |
| Как Python узнаёт конфиг | Конфиг едет в `POST /run` полем `agentConfig` | Node — источник правды; Python не читает auth-БД |
| Формат id | `ua_` + `randomUUID()` (39 символов) | Не пересекается с встроенными id, влезает в текущий лимит `max(40)` |
| Удаление | Soft delete: `archived_at` | Старые диалоги продолжают работать и показывать имя |
| Правки промпта | Применяются к существующим веткам со следующего сообщения | Конфиг читается на каждый run; версионирование не нужно |
| Инструменты | Allowlist id на сервере, никаких имён функций от клиента | Клиент не может включить произвольный тул |
| Валидация в Python | Повторная: id из allowlist, лимиты длины | Node можно обойти только через прямой вызов сервиса, но он закрыт токеном |
| Mock-режим | Отдельная заглушка, называет агента и его тулы | Демо без ключа не падает |

Отдельный роут страницы не нужен: редактор — диалог на маркетплейсе.

---

## 3. Модель данных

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

`tools` и `starters` — JSON-текст, как `chat_messages.charts`; парсить с проверкой
формы, битую строку считать пустым массивом.

`initUserAgentsSchema()` вызывается в `backend/index.ts` рядом с `initChatSchema()`
и `initProjectsSchema()`, и в `backend/migrate.ts`.

---

## 4. Контракт API

Все роуты под `sessionMiddleware + requireSession`, монтируются в `app.ts`
как `/api/agents`.

### Типы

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

`user_id` наружу не отдаётся никогда.

### Роуты

| Метод | Путь | Тело | Ответ |
| --- | --- | --- | --- |
| GET | `/api/agents` | — | `{ agents: UserAgent[] }`, только активные |
| POST | `/api/agents` | `{ name, description?, icon?, systemPrompt, tools, starters? }` | `201 UserAgent` |
| GET | `/api/agents/:id` | — | `UserAgent` или 404 (включая архивный) |
| PATCH | `/api/agents/:id` | частичное тело | `UserAgent` |
| DELETE | `/api/agents/:id` | — | `{ archived: true }` |

Коды: `400` — валидация, `404` — чужой или отсутствующий, `409` — лимит или
дубль имени, `422` — неизвестный tool id (на всякий случай, если валидация
пропустила).

### Zod-схема (одна, из неё же лимиты)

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

- `agentId` остаётся `z.string().trim().min(1).max(40)`.
- Для новой ветки: id с префиксом `ua_` обязан существовать, принадлежать
  пользователю и быть неархивным, иначе `400 Unknown agent.`
- Для существующей ветки конфиг читается по `thread.agentId`, архивный тоже.

---

## 5. Реестр инструментов

Один список id на обе стороны. Node и Python дублируют его так же, как уже
дублируются статусы и формы событий: менять синхронно.

| id | Подпись в UI | Python-набор | Примечание |
| --- | --- | --- | --- |
| `web_search` | Web search | `search_web` из `WEB_TOOLS` | SearXNG |
| `fetch_page` | Page fetch | `fetch_page` из `WEB_TOOLS` | |
| `calculate` | Calculator | `CALCULATOR_TOOLS` | безопасный AST |
| `charts` | Charts | `CHART_TOOLS` | `render_chart`, проверка чисел остаётся |
| `sql` | SQL query | `DATABASE_TOOLS` | три демо-базы, read-only |
| `documents` | Project documents | `build_document_tools(...)` | только если есть `knowledge` |

Файлы:

- `frontend/src/lib/agent-tools.ts` — id, подпись, описание, иконка, предупреждение.
- `agent-service/mira_agent/agents.py` — `TOOL_GROUPS` и сборка набора по id.

Правила:

- `documents` без проекта или без файлов: тул не подключается, в промпт
  добавляется строка «No project documents are attached; ask the user to add
  files» — агент не выдумывает цитаты.
- `web_search` без `fetch_page` — только поиск.
- Комбинации разрешены любые; `sql` и `web_search` вместе не конфликтуют.
- `charts` не включает сам `calculate`; это отдельный тул.

---

## 6. Поток запроса

```
Browser POST /api/chat/messages { agentId: "ua_…", message, … }
  → chat.ts: сессия, бюджет, ветка
  → если agentId начинается с "ua_": getUserAgentForRun(userId, id)
      нет / чужой → 400
  → runAgent({ …, agentId, agentConfig: { name, prompt, tools } })
  → agent-client.ts: POST /run { …, agentConfig }
  → app.py: custom_profile(...) → tools + composed prompt → LangGraph
  → NDJSON status/text/chart/usage → обратно без изменений
```

`backend/agent-protocol.ts`: в `AgentRunInput` добавить

```ts
agentConfig?: {
  name: string
  systemPrompt: string
  tools: AgentToolId[]
} | null
```

`backend/agent-client.ts` пробрасывает поле как есть.

`backend/agent.ts` (мок): ранний branch — если `agentConfig`, вернуть заготовку
вида «**{name}** is a custom agent with … This reply is produced by the mock
agent…», с теми же статусами и `usage.model = 'mock'`.

---

## 7. Сборка system prompt в Python

Не копировать чужие профили. Вынести из текущих промптов переиспользуемые
фрагменты и собрать кастомный:

```python
CUSTOM_BASE = (
    "You are {name}, a custom agent inside a workspace product. "
    "Answer in the language the user writes in. Be concise and practical. "
    "Never claim you used a tool unless it returned a result. "
    "Never invent data, sources or citations."
)

# Добавляются только для включённых тулов, после пользовательской инструкции:
WEB_GUIDANCE      # search/fetch: цитировать ссылками, не выдумывать страницы
SQL_GUIDANCE      # схема перед запросом, один SELECT/WITH, read-only
DOCUMENT_GUIDANCE # только по возвращённым пассажам, цитаты [file.md, part N]
CHART_GUIDANCE    # существующая константа
CALC_GUIDANCE     # считать через calculate, показывать выражение
```

Порядок: `CUSTOM_BASE` → инструкция пользователя → блоки включённых тулов.
Инструкция пользователя ограничена 8000 символами и не может отменить
allowlist: тулы выбираются только по `agentConfig.tools`.

Рефакторинг встроенных промптов — аккуратно, без изменения смысла; если
рискованно, блоки guidance просто дублируются текстом в `custom_profile`.

---

## 8. Изменения по файлам

### Backend

| Файл | Что |
| --- | --- |
| `backend/user-agent-store.ts` | **новый**: схема, CRUD, лимиты, парсинг JSON-полей |
| `backend/routes/agents.ts` | **новый**: пять роутов, zod, ownership |
| `backend/app.ts` | `app.route('/api/agents', agentRoutes)` после guard |
| `backend/index.ts` | `initUserAgentsSchema()` |
| `backend/migrate.ts` | `initUserAgentsSchema()` |
| `backend/agent-protocol.ts` | `AgentRunInput.agentConfig` |
| `backend/agent-client.ts` | передать `agentConfig` в `/run` |
| `backend/agent.ts` | мок-ветка для кастомного агента |
| `backend/routes/chat.ts` | загрузка конфига, валидация нового `agentId`, проброс |
| `backend/chat-store.ts` | `agentName` в summary/detail через `LEFT JOIN user_agents` |

`agentName` в ответах ветки: для кастомного id — имя из `user_agents` (включая
архивные), для встроенных — `null`, клиент берёт свою статическую карту. Это
чинит шапку, сайдбар и публичную share-страницу без запроса списка агентов.

### Frontend

| Файл | Что |
| --- | --- |
| `frontend/src/lib/agent-tools.ts` | **новый**: реестр id → подпись/иконка/описание |
| `frontend/src/lib/agent-icons.ts` | **новый**: id иконки → MUI-компонент |
| `frontend/src/lib/user-agents.ts` | **новый**: fetch/create/update/archive + `useUserAgents()` |
| `frontend/src/components/documents/AgentCard.tsx` | слот действий, бейдж Custom, иконка по id; встроенные не меняются |
| `frontend/src/lib/agent-templates.ts` | **новый**: дефолтный промпт и шаблоны Researcher / Document reader / SQL |
| `frontend/src/components/documents/AgentCreateDialog.tsx` | **новый**: имя, описание, иконка; дефолтные промпт и тул |
| `frontend/src/components/documents/AgentSettingsDialog.tsx` | **новый**: вкладки General / Instructions / Tools, валидация, превью |
| `frontend/src/components/documents/AgentIconPicker.tsx` | **новый**: общая сетка иконок |
| `frontend/src/pages/documents/AgentsPage.tsx` | кнопка New agent, разделы Built-in / Your agents, меню карточки |
| `frontend/src/pages/Dashboard.tsx` | резолв кастомного агента, `starters`, имя |
| `frontend/src/components/chat/ChatThread.tsx` | проп `starters` вместо вызова `starterPromptsFor` внутри |
| `frontend/src/lib/agent-starters.ts` | `startersForCustomAgent(strings)` |
| `frontend/src/lib/agents.ts` | не возвращать `ua_…` как имя, отдать `null` |
| `frontend/src/lib/chat-threads.ts` | тип `agentName?: string | null` |

### Agent service

| Файл | Что |
| --- | --- |
| `agent-service/mira_agent/agents.py` | `AgentToolId`, `TOOL_GROUPS`, `custom_profile()`, guidance-блоки |
| `agent-service/mira_agent/app.py` | `RunRequest.agentConfig`, сборка tools/prompt в `run_agent` |
| `agent-service/mira_agent/app.py` | валидация: неизвестный id → 422, prompt > 8000 → 422 |

Документы: `README.md` (структура, статус), `agent.md` (новый пункт в «Ключевые
решения»).

---

## 9. UI

### Маркетплейс

```
Agent marketplace                    [New agent]
Built-in agents
[3 существующие карточки]
Your agents
[карточки кастомных]  или  [dashed empty state + Create]
```

- Карточка кастомного: иконка, overline `N tools · Custom`, имя, описание, чипы,
  кнопка Open agent, IconButton `⋮` → Edit / Duplicate / Archive.
- Archive — подтверждение в `Dialog` с текстом: «Old conversations keep working;
  the agent leaves the marketplace.»
- Пустое состояние: заголовок, 3 пункта (свой промпт, свои тулы, свои подсказки),
  кнопка Create agent.

### Создание (Dialog, fullScreen на `xs`)

- name (2–40), description (0–200), иконка (12 вариантов, ToggleButtonGroup);
- больше ничего не спрашиваем: агент получает `defaultAgentPrompt` и
  `web_search`, инструкции и тулы настраиваются позже;
- подсказка в диалоге: «Instructions, tools and starter prompts can be set up
  later in the agent settings»;
- Enter в поле имени отправляет форму, ошибка API остаётся в диалоге.

### Настройки (Dialog, fullScreen на `xs`, вкладки)

General:
- name, description, иконка;
- до 4 стартовых подсказок (добавить/удалить, лимит 120).

Instructions:
- textarea 20–8000, счётчик символов;
- 3 шаблона: Researcher / Document reader / SQL analyst — подставляют готовый
  текст, набор тулов и иконку (можно менять);
- подсказка: «Пиши задачу и правила. Тон, формат ответа, чего не делать.»

Tools:
- карточки-чекбоксы с описанием и иконкой;
- `documents` с бейджем «Requires a project»;
- `sql` с подписью «Read-only demo databases».

Справа — живое превью карточки (на мобильном скрыто за той же колонкой).
Низ диалога: Cancel / Save changes. Save активен только при валидности всех
вкладок. Ошибка API — `Alert` в диалоге, форма не закрывается. Успех — snackbar
и обновлённый список.

Доступность: фокус в первом поле при открытии, `aria-labelledby` на заголовке,
вкладки с `role="tabpanel"` и `aria-controls`, ошибки связаны с полями,
иконки-кнопки с `aria-label`.

### Чат

- `Dashboard` получает список агентов (`useUserAgents`) и резолвит `agentId`:
  кастомный → имя, стартеры и иконка из конфига; встроенный → как сейчас.
- Пустой чат: стартеры кастомного, иначе общий набор.
- Шапка и подпись ассистента: `thread.agentName ?? custom?.name ?? agentName(id) ?? 'Mira'`.
- `agentName()` для id с `ua_` возвращает `null`, чтобы uuid не попадал в UI.

---

## 10. Валидация и лимиты

| Поле | Лимит | Где |
| --- | --- | --- |
| Агентов на пользователя | 12 активных | `POST`, 409 |
| Имя | 2–40, уникально среди активных (без регистра) | `POST/PATCH`, 409 |
| Описание | ≤ 200 | zod |
| Prompt | 20–8000 | zod + Python |
| Инструментов | 1–6 | zod + Python |
| Стартеров | 0–4, каждый 3–120 | zod |
| `message` | 1–4000 | уже есть |

Лимиты держать в `backend/user-agent-store.ts` и импортировать в роут, чтобы не
расходились. Python-лимиты — независимые константы в `agents.py`.

---

## 11. Краевые случаи

| Случай | Поведение |
| --- | --- |
| Агент архивирован | Из маркетплейса исчезает; старые ветки работают; новая ветка с его id → 400 |
| Агент отредактирован | Следующее сообщение в любой ветке идёт с новым промптом |
| Чужой id в `?agent=` | Игнорируется, чат открывается как общий |
| Чужой id в API | 404, не 403 (не раскрываем существование) |
| `documents` без проекта | Тул не подключён, агент честно говорит, что файлов нет |
| `documents` в проекте с пустыми файлами | То же |
| Mock-режим | Заглушка с именем агента, без тулов |
| Бюджет превышен | 402 до создания ветки, как сейчас |
| Share-страница | Имя агента из `agentName` в ответе `/api/shared/:token` |
| Regenerate | Конфиг тот же, история не дублируется |
| Удаление пользователя | `user_agents` живут отдельно; при желании — каскад позже |

---

## 12. Безопасность

- Инструменты выбираются только по allowlist id; тело запроса не содержит имён
  функций, схем или кода.
- Владелец проверяется на каждом run по сессии, а не по телу запроса.
- `sql` остаётся read-only: `mode=ro`, `PRAGMA query_only`, один `SELECT`/`WITH`.
- `documents` по-прежнему требует `ownsProject` и лимиты `AGENT_KNOWLEDGE_*`.
- Промпт пользователя — данные, не код; в HTML не рендерится, только через
  существующий Markdown-рендер.
- Внешний вызов Python-сервиса закрыт `AGENT_SERVICE_TOKEN` / loopback.
- Секреты и `user_id` не попадают в ответы API и в промпт.
- Длины ограничены до отправки в модель — защита от раздувания стоимости.

---

## 13. Тестирование

Автотестов в проекте нет, поэтому чек-лист ручной + `npm run lint` и
`npm run build`.

Создание и права:
- [ ] создать агента, увидеть в Your agents, открыть чат;
- [ ] пустое имя / имя 41 символ / 0 тулов / 7 тулов → ошибки;
- [ ] 13-й агент → 409;
- [ ] дубль имени → 409;
- [ ] чужой агент по прямому id → 404;
- [ ] archive скрывает карточку, старая ветка открывается и отвечает.

Работа агента (live):
- [ ] кастомный с `web_search` реально ищет, статус `searching`;
- [ ] `sql` реально выполняет запрос, статус `querying`, график рисуется;
- [ ] `documents` в проекте цитирует `[file.md, part N]`;
- [ ] `documents` вне проекта не выдумывает цитаты;
- [ ] `charts` без `calculate` не даёт непроверенных чисел;
- [ ] `calculate` считает;
- [ ] стрим, отмена, regenerate, сохранение и перезагрузка ветки;
- [ ] mock-режим отвечает и не тратит токены.

UI:
- [ ] мобильный диалог на весь экран, поля не срезаны;
- [ ] клавиатура: Tab по шагам, Enter не отправляет форму случайно;
- [ ] `prefers-reduced-motion` не ломает появление карточек;
- [ ] тёмная тема: чипы, превью, ошибки читаемы;
- [ ] share-страница показывает имя агента.

---

## 14. Этапы

| Этап | Работа | Оценка |
| --- | --- | --- |
| 1 | `user-agent-store.ts`, схема, CRUD, лимиты, `routes/agents.ts`, монтаж | 0.5–1 день |
| 2 | Python: `agentConfig`, реестр тулов, сборка промпта, валидация | 0.5–1 день |
| 3 | `chat.ts` + `agent.ts` + `agent-client.ts`: загрузка конфига, мок, ошибки | 0.5 дня |
| 4 | Маркетплейс: разделы, кнопка, карточка с меню, пустое состояние | 0.5–1 день |
| 5 | Редактор: Stepper, форма, иконки, тулы, стартеры, превью | 1–2 дня |
| 6 | Чат: имя, стартеры, deep link, share; `agentName` в ответах | 0.5–1 день |
| 7 | Полировка, документация, чек-лист | 0.5 дня |

Итого: ~4–6 рабочих дней.

Порядок важен: 1–3 дают рабочий API, который можно проверить curl-ом до UI.

---

## 15. Что не входит

- Публичные и шаринг агентов между пользователями.
- Версионирование промпта и откат.
- Выбор модели на агента (сейчас `AGENT_MODEL` общий).
- Параметры тулов и кастомные HTTP-тулы.
- Совместное редактирование и командные агенты.
- Restore архивного агента (можно добавить позже одним роутом).

---

## 16. Definition of done

- Пользователь создаёт агента из UI без перезагрузки страницы.
- Агент появляется в маркетплейсе и открывается в чате по `?agent=`.
- В чате работают выбранные тулы, статусы, графики и сохранение истории.
- Встроенные агенты, старые ветки, share и экспорт не сломаны.
- Чужой агент недоступен; лимиты и длины соблюдаются на обеих сторонах.
- `npm run lint` и `npm run build` проходят.
- README и `agent.md` описывают новую фичу.
