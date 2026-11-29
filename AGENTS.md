# Agent Instructions

Before touching UI, DOM structure, CSS, visual copy, manifest colors, responsive behavior, or print styling, read `DESIGN.md` first.

For Airbnb-inspired UI work:

- Treat `DESIGN.md` as the design contract and update it before introducing new tokens, components, states, breakpoints, or motion.
- Stack is Next.js 15 App Router + TypeScript + Supabase Postgres + `@google/genai`. Do not add UI component libraries, Tailwind, CSS frameworks, or icon packages unless the user explicitly requests them.
- Do not use Airbnb logos, wordmarks, proprietary font files, trademarked assets, or brand copy.
- Keep `airbnb` as the default theme and preserve backward compatibility for the 6 legacy theme presets.
- Preserve itinerary filters, category chips, map links/iframes, visited state, deep links, mobile inline maps, and print output.
- Run `npm test`, `npm run typecheck`, `npm run build`, and responsive browser QA at mobile (`390px`), tablet (`820px`), and desktop (`1440px`) widths for any meaningful change.
