# Mira (demo1) — interface guidelines

Guidelines for `frontend/src`. The basis is the existing theme (`theme.ts`) and the motion module (`lib/motion.ts`); below are the rules for applying them and a list of violations found.

The project was reviewed against the code (all `frontend/src` files) and screenshots in light and dark themes, at 1440 and 390 px. The code was not changed.

---

## 1. Principles

1. **A single source of values.** Colors, spacing, durations and radii come from `theme.ts` and `lib/motion.ts`. Literals in `sx` are not allowed, except for the size of a specific entity (sidebar width, chart height).
2. **Nothing extra on screen.** Every text, logo, label and footnote must be needed for an action. If an element can be removed without losing meaning, it is removed.
3. **Motion explains a change, it does not decorate.** Only things that replace other content are animated. Persistent interface parts are not animated.
4. **One relationship — one value.** If two places mean the same thing (a card heading, the gap between a heading and content), their values match.

---

## 2. Tokens

### 2.1. Colors

- Use theme roles: `text.primary`, `text.secondary`, `divider`, `action.hover`, `action.selected`, `primary.main` and the derived `textAlpha(mode, a)`, `accentAlpha(mode, a)` from `theme.ts`.
- Forbidden: `alpha(theme.palette.error.main, 0.12)` and other alphas over roles, hex and rgba outside `theme.ts`, the blue `#0969da` fallback in `index.css`.
- Check contrast in dark mode: the "+100%" chip on a dark background is currently unreadable (`Usage.tsx`, `StatCard`) because `alpha(error, 0.12)` is used for the error state.

### 2.2. Spacing

The grid is a multiple of 4 px, base values are multiples of 8 px (MUI spacing: `1` = 8 px, `0.5` = 4 px).

| Relationship | Value | MUI |
| --- | --- | --- |
| Icon and its label, label under a heading | 4 px | `0.5` |
| Items on one row, buttons in a row | 8 px | `1` |
| Block heading and its content | 16 px | `2` |
| Rows inside a card, form fields | 16 px | `2` |
| Between cards, between page sections | 24 px | `3` |
| Page heading and its content | 24 / 32 px | `{ xs: 3, md: 4 }` |
| Inner page and card padding | 24 / 32 px | `{ xs: 3, md: 4 }` |
| Compact card (KPI, grid card) | 20 / 24 px | `{ xs: 2.5, md: 3 }` |

Rules:

- The values `1.25`, `1.75`, `0.75`, `0.125` are not used. The exception is an optical correction of up to 2 px with a comment.
- In one container spacing is set in one way: either `gap` / `spacing` or `mt` on children. Mixing is not allowed.
- `mb` on every child is not used when the parent is a `Stack` or a grid with `gap`.
- Page padding is the same on all pages: `py: { xs: 3, md: 4 }` (`Dashboard.tsx` currently uses `xs: 2`).
- The same entities on neighboring pages have the same spacing: a project card and an agent card, a project grid and an agent grid.

### 2.3. Typography

| Role | Variant | Size / weight |
| --- | --- | --- |
| Landing heading | `h1`, `h2` | per theme |
| Page heading | `h3` | 1.375rem / 600 |
| Card, dialog heading | `h4` | 1.125rem / 600 (add to theme) |
| Item heading (agent card, panel row) | `h5` | 1.0625rem / 600 (add to theme) |
| Main text | `body1`, `body2` | per theme |
| Overline | `overline` | per theme |
| Secondary label | `caption` | per theme |

- It is forbidden to write `variant="h3"` together with `sx={{ fontSize: '1.125rem' }}`. Nine places do this; after adding `h4` and `h5` they are replaced with variants.
- The literals `'0.9375rem'`, `'0.8125rem'`, `'1.75rem'` in `sx` are replaced with variants. For large KPI numbers a `metric` variant is added (1.75rem / 600, tabular figures).
- Numbers that are compared by eye get `fontVariantNumeric: 'tabular-nums'`.

### 2.4. Radii, shadows, surfaces

- Radii only from `radii` (`subtle`, `control`, `surface`, `panel`).
- Shadows only from `cardShadow`, `popShadow`, `floatShadow`.
- Standard card: `border: 1px solid divider`, `borderRadius: radii.surface`, `backgroundColor: background.paper`, `boxShadow: cardShadow(mode)`. This is one shared style (see section 6), not seven copies.

---

## 3. Layout

- **Page header**: overline, `h1`, actions on the right. A description under the heading is optional; if present — one line.
- **Grids**: KPI — 1 / 2 / 4 columns; cards — 1 / 2 / 3; charts — 8 + 4 of 12 columns. The same grids on different pages are described by one style.
- **Charts**: the same types have the same height on all pages (bars 300, line 260, donut 200); in chat — compact values from `MessageChart`.
- **Project page panels**: do not split the height equally when one panel is empty. The files panel is limited by its content.
- **The "label — switch" row**: the switch sits next to the label, not at the opposite edge of an 800 px card. The row width is limited (about 520 px), or the label and switch go in two columns with a fixed step.
- **Lists and navigation**: row height 44 px, `radii.control`, the same `selected` and `hover` states for navigation, recent conversations and project rows.
- **Landing page**: all two-column sections use one `4fr / 8fr` grid and one gap between columns; FAQ currently uses `4fr / 7fr`, and the content edge shifts by 30 px.
- **Dialogs**: the same fields (`size="small"` in some places, not in others), the same footer padding (set `MuiDialogActions: { px: 3, pb: 2 }` in the theme and remove local overrides).

---

## 4. Copy

### 4.1. Rules

1. **Do not describe internals.** The user does not care where a reply comes from, where history is stored or how the price is calculated. Examples to remove: "Replies stream in as the API sends them", "Replies come from the agent", "Tokens are reported by the model with each reply; the price is the model's rate per million tokens".
2. **Do not repeat the label.** A field's helper text does not retell its label; a switch label does not repeat the row name; a counter above a list is not duplicated by the empty state ("0 chats" above "No chats yet").
3. **One thought — one place.** If a rule is already explained in a dialog, it is not repeated in the card. If a button is in the page header, the empty state does not duplicate it.
4. **Empty state**: heading, one explanatory line, at most one action. No list of three benefits.
5. **Footnotes at the bottom of a page** are not used. The data source, if important, goes in the `title` of a specific element or in a badge ("Sample data") next to the heading.
6. **A page's intro paragraph** does not retell the heading. "Manage the details of your Mira account" after "Settings" is removed.
7. **Service notes** ("demo project", "demo1") are not shown to users.
8. **Descriptions are not truncated with an ellipsis.** Card text is written for the available two lines; otherwise the card breaks ("…with…", "…suppo…").
9. **Numbers and units**: plural agreement ("1 tool", "1 chat"); deltas have a unit ("+3 days", "+0.2 msgs"); a zero delta is drawn as a neutral "0%" without an arrow.
10. **Money**: two decimals in totals, amounts below a cent — "<$0.01". Four decimals — only in per-model breakdown rows.

### 4.2. What to cut (by file)

- `components/chat/ChatThread.tsx`: remove the sentence under "Ready when you are"; leave only "Type / for commands" under the composer.
- `components/chat/ChatThreadActions.tsx`: "Anyone with this link can read the conversation." instead of two sentences.
- `pages/Usage.tsx`: remove "vs. previous period" under each KPI (move to the chip's `title`), both footnotes at the bottom and in the "Spending" card, the 80% budget warning (it repeats the chip and the percentage), the repetition of "Active days" and "Last activity" in the "Activity" card; leave one empty state.
- `pages/Analytics.tsx`: "Sample data" — as a badge in the header; remove the footnote at the bottom.
- `pages/Settings.tsx`: remove the intro sentences of the "Appearance", "Agent", "Session" cards, the helper "Used in the workspace and in your account menu", the "Mock" and "Agent" labels next to switches (they repeat the row name), the double sign-out explanation.
- `pages/documents/AgentsPage.tsx`: the intro — one sentence; the "Your agents" empty state — without a button (it is already in the header) and without a list.
- `components/documents/AgentCard.tsx`: remove the "N tools" counter above the name — the tool list is right below it; "Read-only" is not a tool.
- `pages/documents/ProjectPage.tsx`: empty states without retelling buttons and without a list of extensions.
- `components/documents/AgentToolPicker.tsx`, `AgentCreateDialog.tsx`, `AgentSettingsDialog.tsx`: remove intro paragraphs that repeat the field label.
- `components/LandingFooter.tsx`, `pages/auth/AuthPageLayout.tsx`: remove "demo project".
- `sections/CtaBand.tsx`: remove "Early access" and the second mention of "free"; on the landing page "free" appears five times.
- `sections/HowItWorks.tsx`: step 01 "Sign in" promises sign-in without registration, but an account is actually required.

---

## 5. Animation

### 5.1. Durations

Define one `durations` object in `lib/motion.ts` and use only it:

| Role | ms | Where other values currently are |
| --- | --- | --- |
| Press | 120 | `theme.ts` |
| Crossfade, hover | 160–200 → reduce to 200 | `DashboardNav` 160, `theme.ts` 200 |
| Content appearance | 320 | `RecentChatList` 280, `Faq` 280 |
| Theme switch | 520 | `index.css` |

### 5.2. Rules

1. **Persistent parts are not animated.** The sidebar, navigation, header and recent conversation rows must not slide in or fade. Currently recent conversation rows do a staggered fade on every load and every time the mobile menu opens (`RecentChatList.tsx`, `useEnterMotion` on the row).
2. **Appearance animation is only for things that replace other content**: the conversation title in the chat header, new chart blocks in the stream. Replies saved on load are not animated: currently `MessageChart` plays an appearance for every chart when a conversation opens, and blocks stay invisible for 260 ms × number.
3. **Web Animations API without "sticking".** Do not leave `element.style.opacity = '0'` together with `fill: 'forwards'`: after cancellation the effect remains invisible. After completion call `commitStyles()` and `cancel()`, or use `fill: 'backwards'` without an inline style. This currently happens in `useEnterMotion`, `ColorModeToggle` (effects accumulate on every hover) and the "Show all" chevron.
4. **`prefers-reduced-motion` is mandatory** for every animation: skeleton, MUI X charts (`skipAnimation`), token counter, circular theme switch (needs a CSS guard in `index.css`), button press (`scale(0.96)`).
5. **False loading is forbidden.** `TopProgress` is shown for 450 ms on every route change even though the page is already rendered, and it keeps an infinite animation in a hidden state. The bar is only for real requests and is mounted only while active.
6. **Transitions only by `transform` and `opacity`** (and color). Do not animate `height` unnecessarily; to expand a list use MUI `Collapse` or the current technique of fixing `height: auto` after completion.
7. **Looping animations** must preserve phase offset: in `TypingDot` the offset of the three dots is lost after the first iteration (`delay` in WAAPI applies once; `iterationStart` is needed).

---

## 6. Shared components

These pieces are currently copied in 3–15 places. Move them to `components/common/` (or the theme) and remove the local copies.

| Component | What it replaces |
| --- | --- |
| `PageHeader` | overline + `h1` + actions: `DocumentsShell`, `Settings`, `Usage`, `Analytics`, `AuthPageLayout` |
| `SurfaceCard` (`Paper` + standard surface, `hover` prop) | `cardSx` in `Usage`, `Analytics`, `Settings`, `ProjectsPage`, `DocumentsShell`, `AgentCard`, `MessageChart`, `ProjectPage`, `Dashboard` |
| `IconSquare` | 36–40 px square with an icon — 15 copies |
| `AvatarSquare` / `MuiAvatar` theme settings | 32 px avatar in chat, sidebar, `SharedChat`, `Settings` |
| `StatCard` | `Usage` and `Analytics` (currently two copies) |
| `ChartHeading`, `LegendDot`, `LabelValueRow` | `Usage`, `Analytics`, `MessageChart` |
| `PeriodToggle` (period `ToggleButtonGroup`) | `Usage`, `Analytics`, `Settings` (Settings has a different selected-state look) |
| `chartSx` | `Usage`, `Analytics`, `MessageChart` |
| `cardGrid`, `statGrid`, `chartGrid` | grids in `Usage`, `Analytics`, `AgentsPage`, `ProjectsPage` |
| `ToolChip` | three chip variants in `AgentCard`, `AgentSettingsDialog`, `AgentToolPicker` |
| `DialogHeader` / `DialogFooter` | five dialogs with different geometry |
| `NavRow` (navigation row style) | `DashboardNav`, `RecentChatList`, `DashboardSidebar`, `ProjectPage` |
| `GlassBar` (transparent header with `blur`) | `LandingHeader`, `DashboardHeader`, `SharedChat` |
| `SrOnly` | custom block in `RecentChatList` (replace with `visuallyHidden` from MUI) |
| `formatNumber`, `formatCost` in `lib/format.ts` | `numberFormat` is declared three times |

Default settings worth adding to the theme to remove manual styles: `MuiIconButton` (44 px hit area), `MuiToggleButtonGroup`, `MuiListItemButton`, `MuiLinearProgress`, `MuiSkeleton`, `MuiSnackbar` (`autoHideDuration`), `MuiDialogActions`, `MuiButton.sizeLarge` (52 px), `focusVisible`.

`pages/documents/DocumentsPage.tsx` is not imported anywhere — delete it.

---

## 7. Accessibility

- Every icon button has an `aria-label` matching the visible text, if there is text. On the agent card `aria-label="Open {name}"` replaces the visible text "Open agent" — better to make the visible text "Open {name}".
- The hit area is at least 44 px. Currently smaller: `size="small"` buttons in the message edit form, three file row buttons, the agent card menu button.
- `outline: 'none'` on the composer textarea removes the global focus ring; the message edit field has no visible focus at all.
- File deletion confirmation is the native `window.confirm`, although agent archiving goes through an MUI dialog. Use one method (`Dialog`, `role="alertdialog"`).
- Starter rows in agent settings use `key={index}`: when a middle row is deleted, field values get mixed up. The key should be a stable id.
- Landing navigation is hidden below `md` with no menu button.
- Remove `MenuItem disabled` with the user name in the header menu — replace it with a non-interactive heading.

---

## 8. Pre-merge checklist

- [ ] No color literals, off-grid spacing, durations or radii outside `theme.ts` / `motion.ts`.
- [ ] No `variant="h3"` with a `fontSize` override.
- [ ] One way of setting spacing per container.
- [ ] Every text checked: it does not retell a label, describe internals or repeat another screen element.
- [ ] Empty state: heading + one line + at most one action.
- [ ] New animation: not on a persistent interface part, has reduced-motion, the effect does not remain after cancellation.
- [ ] Screenshots in light and dark themes, at 1440 and 390 px.
- [ ] `npm run build` and `npm run lint` pass.

---

## Appendix. Violations found

Priority: **P1** — a noticeable breakage, **P2** — inconsistency or extra text, **P3** — polish. Line numbers refer to the current state of the working files.

### P1

| File | Problem |
| --- | --- |
| `components/chat/ChatThread.tsx:318` | The reply bubble is fixed at 82% width: "Hello." sits in a wide empty band. The width jumps on the first token. Solution: `width: 'fit-content'` with `maxWidth: '82%'` and `textWrap: 'stable'`. |
| `components/chat/MessageActions.tsx:398` | The action row mounts after the reply finishes and adds 38 px at the bottom of each message. The real spacing between messages is 46 and 62 px instead of the intended 8 and 24. |
| `components/dashboard/RecentChatList.tsx:258` | Staggered fade of sidebar rows, up to 200 ms of invisibility. Remove. |
| `components/chat/MessageChart.tsx:220` | The appearance animation plays for saved charts; blocks are invisible for 260 ms × number. |
| `components/TypingDot.tsx:37` | The dots' phase offset is lost after the first iteration. |
| `components/ColorModeToggle.tsx:185` | WAAPI effects with `fill: 'forwards'` are not cancelled and accumulate. |
| `components/TopProgress.tsx:24` | False bar for 450 ms on every route change; cleanup calls an extra `stop()` and steals another request's counter; `LinearProgress` animates always, even when hidden. |
| `pages/Usage.tsx:1066`, `pages/Analytics.tsx:455` | A zero delta is drawn with a down arrow. |
| `pages/Usage.tsx:522` | "+100%" when the previous period was empty (the backend returns 100 when `previous === 0`, `backend/chat-store.ts:383`). |
| `pages/documents/AgentCard.tsx:93`, `AgentSettingsDialog.tsx:477` | "1 tools" — the counter is not pluralized. |
| `pages/documents/ProjectPage.tsx:435` | Native `window.confirm` instead of a dialog. |
| `pages/documents/AgentSettingsDialog.tsx:292` | `key={index}` on editable starter rows. |
| `pages/documents/AgentsPage.tsx:249` | While loading, "Your agents" is empty, then the page jumps. |
| `components/auth/AuthForm.tsx:114` | "Or use demo access" sits above the fields, and "Or" refers to nothing. Move it below the sign-in button. |
| `pages/auth/LoginPage.tsx:9`, `SignUpPage.tsx:9` | The form with `autoFocus` flashes before redirecting an already signed-in user. |

### P2

| Area | Problem |
| --- | --- |
| `pages/Usage.tsx`, `Analytics.tsx`, `Settings.tsx` | Duplicates: `cardSx`, `chartSx`, `StatCard`, `ChartHeading`, `LegendDot`, period switch, page header, `numberFormat`, `usagePeriods`. |
| `Usage.tsx:519–546` | Series labels ("Sent" / "Received") do not match the legend ("Sent by you" / "Reply from Mira"). |
| `Usage.tsx:740–798` | The "Activity" card repeats "Active days" and the last activity date. |
| `Usage.tsx:619` | With zero spend the donut is empty — leave one empty state. |
| `Usage.tsx:69` | `$0.0001` in totals. |
| `Analytics.tsx:69` | The default period is `90d` versus `30d` in Usage. |
| `Settings.tsx:280`, `:315` | The "Mock" and "Agent" labels next to switches duplicate the row names. |
| `Settings.tsx:287` | Switches are blocked for a moment while config loads. |
| `pages/Dashboard.tsx:286` | The logo in the chat header is the third "mira." on screen (sidebar, panel header, empty state). Remove it from the panel header. |
| `components/chat/TokenUsage.tsx:83` | On mobile the label leaves only "0" without "Tokens used". |
| `pages/documents/ProjectPage.tsx:64` | The empty files panel takes half the screen. |
| `pages/documents/ProjectPage.tsx:177–198` | Error and loading states have a different header width than the loaded page. |
| `pages/documents/ProjectsPage.tsx:66` | The error is plain text without a retry, while AgentsPage uses `Alert`. |
| `AgentCard.tsx:123` | Descriptions are truncated: "…with…", "…suppo…". |
| `AgentsPage.tsx:142` | The "Built-in agents" heading is 48–56 px from the intro and 12 px from the grid. |
| `AgentSettingsDialog.tsx:455` | "Card preview" is a second copy of the card header at different sizes. |
| `sections/Features.tsx:47` | Section grids `4fr/8fr` and `4fr/7fr` — the content edge jumps. |
| `components/LandingHeader.tsx:81` | No navigation on mobile. |
| `components/LandingFooter.tsx:82` | "demo project" is shown to users. |
| `pages/documents/DocumentsPage.tsx` | Dead code. |

### P3

- Off-grid values: `ChatThread.tsx:131`, `:367`; `MarkdownText.tsx:27`, `:64`; `MessageChart.tsx:46`, `:139`; `AgentCard.tsx:64`, `:120`; `AgentIconPicker.tsx:31`; `AgentToolPicker.tsx:58`; `DashboardSidebar.tsx:163`; `Usage.tsx:470`, `:1072`; `Analytics.tsx:247`; `Settings.tsx:49`.
- Durations outside the shared set: `AgentStatus` 850 ms, `TypingDot` 1400 ms, `Faq` 280 ms, navigation rows 160 ms, `Snackbar` 3200 and 4000 ms.
- `theme.ts:321–334`: the `--mira-accent` CSS variables are declared twice (`:root` and `html`).
- `theme.ts:371`: `minHeight: 44` on the button is unreachable because of padding; the real height is about 49 px, and on the landing page 52 is set manually.
- `index.css:23–27`: `:focus-visible` changes the element's own radius.
- `MarkdownText.tsx:103`: dead style block for `img`.
- `MessageActions.tsx:328`: `createPortal` around a `Snackbar` that is already portaled; the dialog and snackbar mount on every message.
- `RecentChatList.tsx:159`: "Show all (7)" shows the total number, not the number of hidden items.
- `lib/usage-demo.ts:90`, `:132`: one week has different values in the 30 and 90 day sets.
