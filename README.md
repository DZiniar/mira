# Mira (demo1)

Landing page for **Mira**, an AI agent for conversations that lead somewhere. First demo project in `workfinding`.

## Stack

- **React 19 + TypeScript + Vite**
- **MUI** — components, theme, layout
- **Allo** (`allo-font`) — interface typeface
- **better-auth** — authentication (next step)
- **assistant-ui** — chat UI (next step)

> Allo ships Latin-only glyphs, so this build uses English copy. For a Russian version, a Cyrillic fallback font is required — see `agent.md`.

## Commands

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check + production build
npm run lint     # oxlint
npm run preview  # preview production build
```

## Structure

```
src/
  components/   header, footer, chat mock, dialog, shared bits
  sections/     landing sections (hero, features, how it works, FAQ, CTA)
  pages/        Landing page composition
  theme.ts      MUI theme: palette, typography (Allo), component defaults
  index.css     global resets, focus, motion preferences
```

## Status

Basic landing page is in place. The "Start free" / "Start a conversation" actions open an early-access dialog (front-end only, no backend yet). Auth and the real chat come next.
