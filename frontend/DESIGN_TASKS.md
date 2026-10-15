# Implementing DESIGN_GUIDELINES — P0–P2 plan

Source: `frontend/DESIGN_GUIDELINES.md`. The priorities below are the implementation order, not the priorities from the guidelines appendix:

- **P0** — noticeable breakages: flicker, layout jumps, wrong numbers, inaccessible elements. Do first; each task is independent.
- **P1** — a single source of values: theme tokens, durations, shared components. Comes after P0, otherwise shared components would have to be fixed twice.
- **P2** — copy, empty states and polish. Comes last because many texts live in reusable components from P1.

Statuses: `[ ]` not started, `[x]` done.

---

## P0. Noticeable breakages

### [x] P0-1. Reply bubble: width by content
- Files: `components/chat/ChatThread.tsx` (~318).
- Make `width: 'fit-content'` + `maxWidth: '82%'`, `textWrap: 'stable'` instead of fixed 82%.
- Check: "Hello." does not sit in an empty band; the width does not jump on the first token; a long reply wraps and does not exceed 82%.
- No dependencies.

### [x] P0-2. The message action row does not change height
- Files: `components/chat/MessageActions.tsx` (~398), `components/chat/ChatThread.tsx`.
- The action row must not add 38 px after the reply finishes. Reserve space (fixed row height) or move actions out of flow without hiding them from keyboard and touch.
- Check: spacing between messages is 8 and 24 px; actions appearing do not shift the feed; actions are available on touch.
- No dependencies.

### [x] P0-3. Remove the staggered fade in the sidebar
- Files: `components/dashboard/RecentChatList.tsx` (~258).
- Remove `useEnterMotion` and `index` from the row; rows are visible immediately, without a delay up to 200 ms.
- Check: loading and opening the mobile menu do not start row animation; `index` is no longer needed.
- No dependencies.

### [x] P0-4. Charts: animate only new blocks
- Files: `components/chat/MessageChart.tsx` (~220), `lib/chat-charts.ts` if needed.
- Saved replies are not animated. Animate only blocks that arrived in the stream; remove the `index * 260` delay.
- MUI X: `skipAnimation` under reduced motion and for history.
- Check: opening an old conversation shows charts immediately; the stream shows appearance without "invisible" blocks.
- Depends on P0-6 (shared safe helper), can be done in parallel.

### [x] P0-5. TypingDot: preserve phase offset
- Files: `components/TypingDot.tsx` (~37).
- Replace the one-time `delay` with `iterationStart` / negative `delay` so the three dots do not stick together after the first iteration.
- Check: the wave repeats in every cycle; reduced motion leaves static dots.
- No dependencies.

### [x] P0-6. WAAPI: do not leave invisible elements
- Files: `lib/motion.ts`, `components/ColorModeToggle.tsx` (~185), `components/ColorModeToggle` — the "Show all" chevron.
- After completion: `commitStyles()` + `cancel()`; do not leave `opacity: 0` with `fill: 'forwards'`. Do not accumulate effects on repeated hover.
- Check: repeated hover on the theme toggle does not create new animations; cancelling an effect does not leave the element transparent.
- Blocks P0-4 and part of P1.

### [x] P0-7. TopProgress: only real requests
- Files: `components/TopProgress.tsx` (~24), `lib/useTopProgress.ts`.
- Remove the 450 ms timer on route change. The bar lives only while `active > 0`, and `LinearProgress` is not mounted at rest.
- Cleanup must not call an extra `stop()` or zero out another request's counter.
- Check: switching pages does not show the bar; parallel requests do not extinguish the indicator early.
- No dependencies.

### [x] P0-8. Numbers: deltas, money, pluralization
- Files: `pages/Usage.tsx` (~1066, ~522, ~69), `pages/Analytics.tsx` (~455), `backend/chat-store.ts` (~383), `components/documents/AgentCard.tsx` (~93), `AgentSettingsDialog.tsx` (~477).
- Zero delta — a neutral "0%" without an arrow.
- If the previous period is empty — not "+100%"; the backend returns `null`, the frontend draws "—" or "New".
- Amounts below a cent — "<$0.01"; four decimals only in the per-model breakdown.
- Pluralization: "1 tool", "1 chat"; units on deltas ("+3 days", "+0.2 msgs").
- Check: no arrow at 0; no +100% on an empty period; no "1 tools".
- No dependencies. Affects the backend — agree on the `delta: number | null` contract.

### [x] P0-9. Dialogs and lists: behavior without bugs
- Files: `pages/documents/ProjectPage.tsx` (~435), `AgentSettingsDialog.tsx` (~292).
- File deletion — a `Dialog` with `role="alertdialog"` instead of `window.confirm`.
- Starters: `key` by a stable id, not `index`; deleting a middle row does not mix up values.
- Check: Esc/focus in the delete dialog; after deleting a middle row values stay in their places.
- No dependencies.

### [x] P0-10. Loading and sign-in without jumps
- Files: `pages/documents/AgentsPage.tsx` (~249), `components/auth/AuthForm.tsx` (~114), `pages/auth/LoginPage.tsx` (~9), `SignUpPage.tsx` (~9).
- AgentsPage: skeleton or preserved height while agents load — no "empty → list" jump.
- AuthForm: move "Or use demo access" below the sign-in button so "Or" relates to the choice.
- Login/SignUp: do not mount/focus the form while the session check is running and a redirect is possible.
- Check: a slow network does not cause a jump; an already signed-in user does not see a flashing `autoFocus`.
- No dependencies.

### [x] P0-11. Accessibility: focus and hit areas
- Files: `components/chat/ChatThread.tsx` (textarea), `MessageActions.tsx` (`size="small"`), `pages/documents/ProjectPage.tsx` (file buttons), `AgentCard.tsx` (menu), `index.css`.
- Restore a visible focus ring for the composer and the edit field; do not remove the global `outline` without a replacement.
- The hit area is at least 44 px for the listed buttons.
- Check: Tab shows focus on the composer and editor; file buttons and the card menu are at least 44 px.
- No dependencies.

**P0 exit:** `npm run build`, `npm run lint`, manual check of chat, sidebar, Usage/Analytics, agents, sign-in. Screenshots are not required, but they record "before/after" for P0-1, P0-2, P0-10.

---

## P1. A single source of values and shared components

### [x] P1-1. Typography in the theme
- Files: `theme.ts`, all `*.tsx` with `variant="h3"` + `fontSize` (~10 places), KPI numbers.
- Add variants `h4` (1.125rem/600), `h5` (1.0625rem/600), `metric` (1.75rem/600, tabular-nums).
- Remove the literals `'0.9375rem'`, `'0.8125rem'`, `'1.75rem'`; replace them with variants.
- Numbers for comparison — `fontVariantNumeric: 'tabular-nums'`.
- Check: no `variant="h3"` with a `fontSize` override; card and dialog headings match.

### [x] P1-2. Theme defaults and `index.css`
- Files: `theme.ts`, `index.css`.
- `MuiIconButton` (44 px), `MuiToggleButtonGroup`, `MuiListItemButton`, `MuiLinearProgress`, `MuiSkeleton`, `MuiSnackbar`, `MuiDialogActions: { px: 3, pb: 2 }`, `MuiButton.sizeLarge` (52 px), `focusVisible`.
- `index.css`: remove the blue `#0969da` fallback; `:focus-visible` does not change the element's radius; CSS guard for the circular theme switch.
- `theme.ts` (~321–334): remove the duplicate `--mira-accent` declaration; check `minHeight: 44` on the button.
- Check: local `size="small"`/manual heights are no longer needed where a default exists.

### [x] P1-3. Motion durations
- Files: `lib/motion.ts`, `DashboardNav`, `RecentChatList`, `Faq`, `AgentStatus`, `TypingDot`, `Snackbar`, `index.css`.
- One `durations` object: press 120, hover/crossfade 200, appearance 320, theme switch 520.
- Migrate 160/200/280/850/1400/3200/4000 to roles; where a different value is meaningful, name the role rather than use a literal.
- Reduced motion: skeleton, MUI X (`skipAnimation`), token counter, circular theme switch, `scale(0.96)`.
- Check: `grep` for `duration:`/`ms` finds no literals outside `motion.ts` and `theme.ts`.

### [x] P1-4. Number formats
- Files: new `lib/format.ts`, `pages/Usage.tsx`, `pages/Analytics.tsx`, `components/chat/MessageChart.tsx`.
- One `formatNumber`, one `formatCost`; delete the three local `numberFormat` declarations.
- `formatCost` covers "<$0.01" and four decimals for the per-model breakdown (together with P0-8).
- Check: the same separators and rounding rules everywhere.

### [x] P1-5. `SurfaceCard` and `cardSx`
- Files: new `components/common/SurfaceCard.tsx`; `Usage`, `Analytics`, `Settings`, `ProjectsPage`, `DocumentsShell`, `AgentCard`, `MessageChart`, `ProjectPage`, `Dashboard`.
- One style: `border: 1px solid divider`, `radii.surface`, `background.paper`, `cardShadow(mode)`; a `hover` prop for interactive cards.
- Delete all local `cardSx`.
- Check: cards on neighboring pages are visually identical; the shadow follows the theme.

### [x] P1-6. `PageHeader`, `DialogHeader`, `DialogFooter`, `GlassBar`, `NavRow`, `SrOnly`
- Files: `components/common/*`, `DocumentsShell`, `Settings`, `Usage`, `Analytics`, `AuthPageLayout`, five dialogs, `DashboardNav`, `RecentChatList`, `DashboardSidebar`, `ProjectPage`, `LandingHeader`, `DashboardHeader`, `SharedChat`.
- `PageHeader`: overline + `h1` + actions.
- `DialogHeader`/`DialogFooter` + `MuiDialogActions` default; remove local footer padding and different field `size`s.
- `NavRow`: 44 px height, `radii.control`, identical `selected`/`hover`.
- `GlassBar`: one transparent header with `blur`.
- Replace `SrOnly` with `visuallyHidden` from MUI.
- Check: page headers match in padding; dialogs have the same geometry; navigation behaves the same in three places.

### [x] P1-7. `StatCard`, `IconSquare`, `AvatarSquare`
- Files: `components/common/*`, `Usage`, `Analytics`, 15 copies of the icon square, `ChatThread`, `DashboardSidebar`, `SharedChat`, `Settings`, `theme.ts` (`MuiAvatar`).
- `StatCard` — one copy instead of two; KPI grid 1/2/4.
- `IconSquare` — 36–40 px by tokens; `AvatarSquare` 32 px.
- Check: `grep` finds no local repeats of these styles.

### [x] P1-8. Charts and chips
- Files: `components/common/*` (`ChartHeading`, `LegendDot`, `LabelValueRow`, `PeriodToggle`, `chartSx`, `chartGrid`, `ToolChip`), `Usage`, `Analytics`, `MessageChart`, `AgentCard`, `AgentSettingsDialog`, `AgentToolPicker`.
- Same heights: bars 300, line 260, donut 200; in chat — compact from `MessageChart`.
- One `PeriodToggle`; Settings no longer has its own selected-state look.
- `ToolChip` — one component instead of three chips; "Read-only" is not counted as a tool.
- Check: the period switch looks the same on three pages; legends match the series.

### [x] P1-9. Grids and page spacing
- Files: `components/common/*` (`cardGrid`, `statGrid`), `Usage`, `Analytics`, `AgentsPage`, `ProjectsPage`, `Dashboard`, `ProjectPage`, `Settings`, `AgentCard`.
- Grids: KPI 1/2/4, cards 1/2/3, charts 8+4 of 12.
- Page padding `py: { xs: 3, md: 4 }` everywhere (`Dashboard` currently uses `xs: 2`).
- Remove off-grid values (`1.25`, `1.75`, `0.75`, `0.125`), one way of spacing per container, no `mb` on `Stack`/grid children.
- The "label — switch" row: width ~520 px or two columns.
- Check: a project card and an agent card have the same padding; the content edge does not drift.

### [x] P1-10. Landing and project panel layout
- Files: `sections/Features.tsx`, `sections/Faq.tsx`/`HowItWorks.tsx`, `pages/documents/ProjectPage.tsx` (~64, ~177–198).
- All two-column sections — `4fr / 8fr` with one gap.
- The files panel is limited by content and does not split the height equally with an empty panel.
- Project error/loading states have the same header width as the loaded page.
- Check: FAQ and Features are aligned to the edge; an empty project does not leave half a screen empty.

### [x] P1-11. Dead code
- Files: `pages/documents/DocumentsPage.tsx`, `components/chat/MarkdownText.tsx` (~103), `MessageActions.tsx` (~328), `RecentChatList.tsx` (~159).
- Delete `DocumentsPage.tsx` (not imported anywhere) and the dead `img` style block.
- Remove `createPortal` around `Snackbar`; do not mount the dialog/snackbar on every message unnecessarily.
- "Show all (7)" — show the number of hidden items, not the total.
- Check: `tsc -b` and `lint` without warnings; searching for the deleted entity names is empty.

**P1 exit:** no color/spacing/duration/radius literals outside `theme.ts` and `motion.ts`; shared components live in `components/common/`; `npm run build` and `npm run lint` pass.

---

## P2. Copy, states and polish

### [x] P2-1. Remove internals descriptions and duplicates (chat + landing)
- Files: `components/chat/ChatThread.tsx`, `ChatThreadActions.tsx`, `LandingFooter.tsx`, `pages/auth/AuthPageLayout.tsx`, `sections/CtaBand.tsx`, `sections/HowItWorks.tsx`.
- Remove the sentence under "Ready when you are"; under the composer only "Type / for commands".
- "Anyone with this link can read the conversation." instead of two sentences.
- Remove "demo project" from the footer and the auth layout.
- CtaBand: remove "Early access" and the second "free"; on the landing page "free" — once.
- HowItWorks: step 01 does not promise sign-in without registration.
- Check: texts do not describe streaming, storage or prices; "free" appears once.

### [x] P2-2. Application page copy
- Files: `pages/Usage.tsx`, `Analytics.tsx`, `Settings.tsx`, `pages/documents/AgentsPage.tsx`, `AgentCard.tsx`, `ProjectPage.tsx`, `AgentToolPicker.tsx`, `AgentCreateDialog.tsx`, `AgentSettingsDialog.tsx`.
- Usage: "vs. previous period" — in the chip's `title`; remove both footnotes and the footnote in "Spending"; remove the 80% warning (the chip and percentage already exist); remove the repeated "Active days"/"Last activity"; one empty state.
- Analytics: "Sample data" — as a badge in the header, remove the bottom footnote.
- Settings: remove the cards' intro sentences, the "Used in the workspace and in your account menu" helper, the "Mock"/"Agent" labels, the double sign-out explanation.
- AgentsPage: the intro — one sentence; empty state without a button and list.
- AgentCard: remove the "N tools" counter above the list; "Read-only" is not a tool.
- ProjectPage: empty states without retelling buttons and a list of extensions.
- Agent dialogs: remove intro paragraphs that repeat the label.
- Check: helper text does not retell the label; empty state — heading + line + at most one action; no footnotes at page bottoms.

### [x] P2-3. Usage and Analytics: consistency
- Files: `pages/Usage.tsx` (~519–546, ~740–798, ~619, ~69), `pages/Analytics.tsx` (~69).
- Series labels match the legend ("Sent by you" / "Reply from Mira").
- The "Activity" card does not repeat KPIs.
- With zero spend — one empty state instead of an empty donut.
- The default period is the same (30d) on both pages.
- Check: legend and series labels read as one system; an empty donut does not duplicate text.

### [x] P2-4. Settings: loading state
- Files: `pages/Settings.tsx` (~280, ~315, ~287).
- Remove "Mock"/"Agent" next to switches.
- While config loads — a skeleton or the saved state, without a "blocking flash" of switches.
- Check: switches do not twitch when the page opens; labels do not duplicate the row name.

### [x] P2-5. Cards and headers: extra elements
- Files: `pages/Dashboard.tsx` (~286), `components/chat/TokenUsage.tsx` (~83), `pages/documents/ProjectPage.tsx`, `ProjectsPage.tsx` (~66), `AgentCard.tsx` (~123), `AgentsPage.tsx` (~142), `AgentSettingsDialog.tsx` (~455).
- Dashboard: remove the third "mira." from the chat panel header.
- TokenUsage: on mobile do not leave "0" without "Tokens used".
- ProjectPage: the empty files panel does not take half the screen (together with P1-10); the error/loading header has the same width.
- ProjectsPage: the error is an `Alert`, as in AgentsPage.
- AgentCard: descriptions are not truncated with an ellipsis, text is sized for two lines.
- AgentsPage: the "Built-in agents" heading — 24 px from the intro and 24 px to the grid.
- AgentSettingsDialog: "Card preview" is not a second copy of the card header.
- Check: no more than two "mira." on screen; no description ends with "…".

### [x] P2-6. Landing: mobile navigation
- Files: `components/LandingHeader.tsx` (~81).
- Below `md` — a menu button with an accessible list of sections (not just hidden navigation).
- Check: at 390 px all landing sections are reachable by keyboard and touch.

### [x] P2-7. Accessibility: leftovers
- Files: `AgentCard.tsx`, header (`DashboardHeader`), `RecentChatList.tsx`.
- `aria-label` matches the visible text; replace "Open agent" with a visible "Open {name}".
- Replace `MenuItem disabled` with the user name with a non-interactive heading.
- Check: a screen reader reads the card button as "Open {name}"; the menu has no inaccessible item.

### [x] P2-8. Polish of values and animations
- Files: `ChatThread.tsx`, `MarkdownText.tsx`, `MessageChart.tsx`, `AgentCard.tsx`, `AgentIconPicker.tsx`, `AgentToolPicker.tsx`, `DashboardSidebar.tsx`, `Usage.tsx`, `Analytics.tsx`, `Settings.tsx`, `AgentStatus`, `Typography`, `Snackbar`, `lib/usage-demo.ts`.
- Replace the remaining off-grid values with tokens (list in the guidelines' P3 appendix).
- Reduce the remaining durations to the roles from P1-3.
- `lib/usage-demo.ts` (~90, ~132): one week must not have different values in the 30 and 90 day sets.
- `Snackbar` — one duration from the theme.
- Check: `grep` for literals is empty; demo data is consistent across periods.

### [x] P2-9. Final checklist
- `npm run build` and `npm run lint`.
- Screenshots of light and dark themes at 1440 and 390 px: landing, Dashboard, chat with streaming, Usage, Analytics, Settings, AgentsPage, ProjectPage, agent dialog.
- Go through the checklist in section 8 of the guidelines.
- Check: no literals outside `theme.ts`/`motion.ts`; no `h3` + `fontSize`; one way of spacing per container; texts are not duplicated; empty states follow the rule; animations are not on persistent parts and have reduced motion.

---

## Order and parallelism

1. **P0** — can run in parallel by area: chat (P0-1, P0-2, P0-5), motion (P0-4, P0-6, P0-7), numbers (P0-8), documents/sign-in (P0-9, P0-10), accessibility (P0-11).
2. **P1** — first P1-1…P1-4 (theme, motion, formats), then P1-5…P1-8 (components), then P1-9…P1-11 (layout and copy removal). Otherwise P2-1…P2-5 would edit text in components that later move.
3. **P2** — after P1, except P2-6 and P2-9, which do not depend on shared components.

## Definition of Done for any task

- Changes only in the listed files (or an extension is justified).
- `npm run build` and `npm run lint` pass.
- Behavior checked in light and dark themes; for layout — at 1440 and 390 px.
- New shared styles/components do not create a second source of values: only `theme.ts`, `lib/motion.ts`, `components/common/`.
