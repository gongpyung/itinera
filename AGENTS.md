# Agent Instructions

Before touching UI, DOM structure, CSS, visual copy, manifest colors, responsive behavior, or print styling, read `DESIGN.md` first.

For Airbnb-inspired UI work:

- Treat `DESIGN.md` as the design contract and update it before introducing new tokens, components, states, breakpoints, or motion.
- Keep the project a zero-dependency static site. Do not add `package.json`, bundlers, frameworks, Tailwind, icon packages, or runtime libraries unless the user explicitly requests them.
- Do not use Airbnb logos, wordmarks, proprietary font files, trademarked assets, or brand copy.
- Preserve backward compatibility for `config/trip.config.js` and `data/itinerary.js`; do not require new trip-data fields.
- Preserve itinerary filters, category chips, map links/iframes, visited state, deep links, mobile inline maps, service worker registration, and print output.
- Run responsive browser QA at mobile, tablet, and desktop widths for any meaningful visual change.
