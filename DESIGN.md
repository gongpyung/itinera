# Planit Design System

This is the source of truth for Planit UI work. The system is Airbnb-inspired, not an Airbnb clone: do not use Airbnb logos, wordmarks, proprietary font files, trademarked assets, or brand copy. Adapt the product principles to this Next.js 15, Supabase, and Gemini AI multi-trip travel planner.

## 1. Atmosphere & Identity

Planit should feel like a calm trip-planning workspace: bright, personal, tactile, and ready to use while traveling. The page opens on a white canvas with confident trip information and a real destination photo nearby. The photo should breathe as media, never carry primary text.

The product personality is "organized travel companion": lightweight enough for mobile use, dense enough for repeated itinerary scanning, and warm enough for a couple or small group trip. Avoid marketing-page drama, gradient backgrounds, decorative blobs, and oversized empty cards.

## 2. Color

Use neutrals first. Rausch is an accent for decisive active states and primary actions, not a page-wide wash.

| Token | Value | Use |
| --- | --- | --- |
| Canvas White | `#ffffff` | Page background and primary surfaces |
| Soft Cloud | `#f7f7f7` | Subtle bands, inactive controls, map placeholders |
| Cloud | `#f2f2f2` | Hover fills and low-priority separators |
| Ink | `#222222` | Main text |
| Fog | `#717171` | Secondary text |
| Hairline | `#dddddd` | Borders and row dividers |
| Ash | `#b0b0b0` | Disabled or quiet affordances |
| Rausch | `#ff385c` | Active state, primary action, selected indicator |
| Deep Rausch | `#e00b41` | Hover/focus pressed accent |
| Blush | `#fff0f3` | Selected soft backgrounds |
| Info Blue | `#006c9f` | Route and external-map links when not primary |
| Status Green | `#008a05` | Completed/free positive state |
| Status Green Soft | `#eef8ef` | Positive tag fill |
| Status Amber | `#b35c00` | General tags and planning notes |
| Status Amber Soft | `#fff5ea` | General tag fill |

Legacy theme presets may remain available for old trips, but the default product theme is `airbnb`. New colors must be added here before use.

Legacy preset accent values are intentionally preserved for old trips: harbour `#007c75`, `#005f5a`, `#eef7f4`, `#2f5f98`; sakura `#e8435a`, `#c33147`, `#ffefee`; ocean `#0891b2`, `#0e7490`, `#ecfeff`; forest `#16a34a`, `#15803d`, `#ecfdf5`; sunset `#ea580c`, `#c2410c`, `#fff7ed`; monochrome `#4b5563`, `#374151`, `#f3f4f6`.

## 3. Typography

Use system fonts only:

```css
font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
  "Segoe UI", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
```

Do not import proprietary typefaces. Keep letter spacing at `0`. Use clear hierarchy:

- Page title: 44-48px desktop, 34-36px mobile, 1.02 line-height.
- Section title: 22-24px.
- Card title/place name: 16-18px.
- Body and notes: 14-15px.
- Micro labels and chips: 12-13px, bold, never tiny.

## 4. Spacing & Layout

Use an 8px spacing system: `4`, `8`, `12`, `16`, `24`, `32`, `40`, `48`, `64`. Fine offsets such as `6`, `10`, `14`, `18`, and `20` are allowed only inside compact controls, photo radius, or optical alignment.

Desktop layout is a three-column planner: day controls, itinerary, sticky place/map panel. Tablet collapses the map under the header but keeps the sticky panel useful. Mobile hides the desktop map panel and uses inline maps under selected stops.

Fixed-format controls need stable dimensions: day buttons, chips, visited toggles, route buttons, map iframes, and inline maps must not resize unpredictably on hover or state changes. Touch targets must be at least 44px.

## 5. Components

Trip chrome: white-canvas header with eyebrow, title, hotel line, search-like summary pill, and rounded destination photo. Primary text must never sit over the photo.

Summary pill: rounded border, small icon dot or CSS symbol, and short chips derived from `tripConfig.summaryChips`.

Day navigation: segmented vertical rail on desktop, horizontal sticky rail on mobile. Active state uses Rausch sparingly with a low-ink inactive state.

Day jump chips: horizontal pill strip (`1일`, `2일`, ...) at the top of the itinerary section with Hairline borders, Blush selected fill, Rausch border/text, and `aria-pressed` states to jump directly to a day's schedule.

Day card: repeated itinerary unit with 8px radius, Hairline border, white surface, compact header, and row dividers. Do not add heavy shadows to repeated day cards.

Stop row: time column, place name, category chip, note, tags, and a 44px visited control. Active rows use a narrow Rausch indicator and Blush background.

Visited control: 44px circular or rounded-square button with visible focus and pressed states. It must update `aria-pressed` and preserve `localStorage` behavior.

Place/map panel: sticky elevated panel with rounded media-safe radius, Hairline border, three-layer elevation, map iframe, selected place details, and external Google Maps actions.

Inline mobile map: inserted below the active stop, framed as a compact place panel with a clear close button and 44px targets.

Print: remove map/media/actions/filter chrome and leave a clean readable itinerary.

## 6. Motion & Interaction

Use short transitions only: 120-180ms for color, border, transform, and shadow. Prefer subtle translate or background feedback over large animation. Respect `prefers-reduced-motion: reduce` by disabling transitions and smooth scrolling.

Focus states must be visible on all interactive controls. Hover cannot be the only signal. State changes must not shift layout.

## 7. Depth & Surface

Default surfaces are flat white with Hairline borders. Repeated itinerary cards stay mostly flat. Use elevation only for sticky or floating surfaces: top navigation rails, summary/search pill, and the map/place panel.

The approved elevated shadow is a three-layer stack based on Ink opacity. If another shadow is needed, add it here first and explain which component owns it.

## Future Work Rules

- Read this file before changing UI, DOM structure, CSS, visual copy, manifest colors, or print styles.
- Update this file before adding a new token, component, state, breakpoint, or motion pattern.
- Stack is Next.js 15 App Router, TypeScript, Supabase Postgres, and `@google/genai` with pure CSS (`app/globals.css`, `app/styles/*.css`). Do not add UI component libraries, Tailwind, CSS frameworks, or icon packages unless the user explicitly changes the architecture.
- Keep trip data backward-compatible across imports and stored revisions (`coerceTrip` / `Trip` schema), keeping `airbnb` as the default theme and preserving the 6 legacy theme presets.
- Preserve day navigation/filters, stop selection/deep links, visited state, Google Maps links/iframes, mobile inline maps, and print output.

## 8. Multi-Trip, Auth & Pickle-Style AI Panel Extensions (v2)

- **Top Utility Bar:** Single-row white bar (`#ffffff`, bottom `1px solid #dddddd` Hairline) above the hero header holding trip switcher pills (`🇯🇵 삿포로 (26.12)`, `🇦🇺 시드니 (26.05)`), `+ 새 여행`, editor tools (`편집`, `복제`, `삭제`, `공유`, `되돌리기`), `🔒 편집 모드` / `🔓 편집 중`, and `AI 채팅` toggle. Never overlay utility buttons on top of the destination photo.
- **Modals & Toast:** White `#ffffff` surface, `14px` radius, three-layer Ink shadow stack (`rgba(34, 34, 34, ...)`), `1px solid #dddddd` footer divider, `Escape` and backdrop dismiss.
- **Right AI Agent Panel (`≥1280px` docked `400px` wide; `<1280px` slide-over drawer + `46px` FAB):**
  - **Seamless Header (`52px` min-height):** Translucent white (`rgba(255, 255, 255, 0.92)`, `backdrop-filter: blur(12px)`) with no bottom divider line, displaying the active trip title (or `AI 어시스턴트` fallback) at `15px` `font-weight: 600` (`-0.02em` optical tracking scoped to the AI chat panel) and two `44×44px` circular ghost icon actions (`edit` for clear/new chat, `close` for collapse) with `aria-label` and `title`.
  - **Minimalist Empty State:** Centered heading (`무엇을 도와드릴까요?`, `22px`, `font-weight: 600`), quiet 1-line subtitle (`장소 검증부터 동선 정리까지 바로 반영해 드려요`), and centered wrapping borderless Cloud (`#f2f2f2`) pill chips (`min-height: 44px`, `999px` radius, compact icon + short label).
  - **Borderless Prose & Soft Neutral User Pill:** Right-aligned borderless soft neutral user pill (`#f2f2f2` Cloud fill, `22px` radius, `11px 16px` padding, `max-width: 82%`, `font-weight: 400`, `#222222` Ink text); borderless assistant Markdown prose (`15px`, `1.7` line-height, `-0.015em` tracking, calibrated `400/600` weights, borderless soft inline code, editorial underlined links, optional streaming caret) while preserving `pre-wrap` for user pills.
  - **Quiet Inline Activity & Overlapping-Dot Source Pill (`ActivityFeed` & `PlaceCardView`):** Borderless quiet inline `ActivityFeed` disclosure (`min-height: 44px`, muted medium label, live Rausch dot + shimmer while running, completion summary `조사 N단계 완료 · 출처 M건`, rotating chevron). Default-collapsed `PlaceCardView` renders as a borderless soft Cloud (`#f2f2f2`) pill (`min-height: 44px`, `999px` radius) with overlapping provider dots (`N` green, `G` blue, `P` Rausch) and summary text (`검증된 장소 N곳 · 출처 M건`). When expanded, `.refs-drawer__body` displays borderless flat Soft Cloud (`#f7f7f7`) `16px`-radius place cards (name, rating, concise hours/address, `44×44px` tap-target circular white `↗` map link) and matching borderless flat `#f7f7f7` horizontal `.source-card` tiles (`16px` radius, `12px 14px` padding, `min-height: 68px`) using fluid `flex: 1 0 152px` sizing so 1–2 sources align edge-to-edge with `.place-card` and 3+ sources scroll horizontally at `≥152px` per card.
  - **Monochrome-First HITL Cards (`ClarificationCard` & `ProposalCard`):** `18px` radius, `1px solid rgba(34, 34, 34, 0.08)`, whisper shadow (`0 2px 10px rgba(34, 34, 34, 0.03)`). `ClarificationCard` uses borderless Cloud (`#f2f2f2`) pill options (`44px` min-height) and soft capsule free-text input. `ProposalCard` displays summary, Soft Cloud (`#f7f7f7`) grouped op rows with `20px` circular diff badges (`+`, `~`, `-`, `↕`), solid Ink `#222222` full-pill `[일정에 적용하기]` CTA (`44px` min-height), and borderless text `[건너뛰기]`. Applied state renders `✓ 일정에 반영됨 · [되돌리기]` and briefly highlights touched itinerary rows in Blush `#fff0f3`.
  - **Floating Capsule Composer & Stop Action:** Soft bottom fade over a single borderless Cloud (`#f2f2f2`) capsule (`26px` radius, `:has(.chat-panel__input:focus-visible)` accessible keyboard focus ring) containing a borderless auto-growing `textarea` (`44px`–`140px`, placeholder `"무엇이든 물어보세요"`) and a `44×44px` touch-target action button housing a `36px` circular Ink `#222222` (`arrowUp` / `stop`) pill (disabled state `#d4d4d8` with white icon).
- **Breakpoints:** Desktop `≥1280px` (docked AI panel pushes `.app-shell`; `1280px–1460px` narrows map column and wraps utility bar when chat is open), Narrow Desktop `1181px–1279px` (3-column planner + slide-over AI drawer), Tablet `721px–1180px` (stacked `.map-panel` above `.itinerary` per `app/styles/responsive.css` + slide-over AI drawer; utility bar wraps `≤1024px`), Mobile `≤720px` (inline stop map + full-width AI drawer; `≤430px` compact scaling).
- **Mobile (`≤720px`) Ergonomics & Layout Contract:**
  - **Viewport & Safe Area:** `viewportFit: "cover"`, dynamic viewport units (`100dvh` with `100vh` fallback) on `.app-shell`, `.chat-panel`, and `.modal-panel`, plus `env(safe-area-inset-*)` padding on fixed bars, FAB, toasts, and sheet footers. Form controls (`input`, `select`, `textarea`) render at `16px` (`1rem`) on mobile to prevent iOS Safari focus zoom, and `.itinerary` / `.day-card` / `.stop-row` carry `scroll-margin-top` so day jumps and deep links clear the sticky day rail.
  - **Mobile Top Utility Bar:** Remains single-row (`trip switcher` + `lock/unlock` + `⋯` editor overflow menu). Editor actions (`새 여행`, `편집`, `복제`, `공유`, `되돌리기`, `삭제`) collapse into the `⋯` popover menu (`44px` menu items) on `≤720px`, and the redundant top-bar `AI 채팅` button hides in favor of the `46px` `.chat-fab` (with `.toast` anchored above the FAB at `<1280px`).
  - **Mobile Sticky Day Nav & Hero:** `.trip-header` uses compact vertical spacing (`156px–180px` hero media, `44px` summary pill). `.day-nav` docks edge-to-edge (`top: 0`, hairline bottom divider, frosted white background) and auto-centers the active day pill; duplicate `.category-filter` (`DayChips`) is hidden on `≤720px` while preserved on `>720px`.
  - **Mobile Stop Row & Inline Map:** `.stop-card` stacks time/category above the place title/note so full text width is preserved, while editor `.stop-side` buttons (`수정`, `체크`) stack vertically (`≥44px` targets). Tapping an already-open stop toggles its inline map closed; `.inline-map__frame` uses a `220px` height with a 2-column `.map-actions` grid (`Google Maps` primary full-width CTA above `호텔에서 길찾기` / `오늘 동선`).
  - **Mobile Bottom-Sheet Modals & AI Drawer:** Modals (`Modal`, `StopDialog`, `TripDialog`, `ShareModal`, `PasscodeModal`) dock to the bottom on `≤720px` (`18px 18px 0 0` radius, `92dvh` max height, centered grab handle, safe-area wrapped footer). Mobile AI drawer locks body scroll while open (`<1280px`), uses `overscroll-behavior: contain`, and avoids auto-focusing the composer on coarse-pointer touch devices.

- **Loading Skeleton (`PageSkeleton`, `ChatSkeleton`, `ShareListSkeleton`):** Initial/streaming route loads (`app/loading.tsx`, `app/share/[token]/loading.tsx`, and client retry fallback) render a 1:1 layout-matched `PageSkeleton` reusing `.utility-bar` (optional via `showUtilityBar`), `.trip-header__content` + `.hero-photo`, and the `.planner` grid (`.day-nav`, `.itinerary` with `.section-heading` / `.category-filter` / `.day-card` `.stop-row` placeholders, and `.map-panel`), so responsive breakpoints (`≤1180px`, `≤720px`, `≤430px`) match the live page and minimize layout shift. `ChatPanel` (`ChatSkeleton`: right-aligned user pill + left-aligned prose lines) and `ShareModal` (`ShareListSkeleton`: `.share-list` / `.share-item` rows) use matching inline skeletons instead of `"불러오는 중..."` text. All skeletons use Cloud (`#f2f2f2`, `var(--surface-muted)`) and Soft Cloud (`#f7f7f7`, `var(--surface-soft)`) `1.4s` shimmer, disable animation under `prefers-reduced-motion: reduce`, hide under `@media print`, and expose `role="status"`, `aria-live="polite"`, and a Korean `aria-label` (with decorative shapes marked `aria-hidden="true"`).
