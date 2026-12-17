# Project Guidelines

## Stack & Directory Rules
- React 18 + Vite, Zustand for state management, Tailwind CSS for styling.
- `src/components/`: Small, composable, single-responsibility UI components grouped by feature (`Cards/`, `Timeline/`, `Trip/`, `ui/`).
- `src/sections/`: Page-level sections that compose components and connect store data.
- `src/hooks/`: Reusable custom React hooks.
- `src/lib/`: Shared pure helpers, utilities, and storage adapters.
- `src/data/`: Static data, seed content, and configuration arrays/objects.
- `src/types/`: Shared TypeScript interfaces and type definitions.
- `src/store/`: Zustand stores (`useTripStore.js`, `useModalStore.js`).
- `src/constants/` and `src/utils/`: Existing constants and utilities; place new shared helpers in `src/lib/` and static data in `src/data/`.
- The legacy MVC architecture (root `controllers/`, `models/`, `services/`, `utils/validators.js`, `views/`, `style.css`, `src/main.js`) was removed on 2026-12-14; the React app under `src/` is the only active codebase. Do not reintroduce root-level MVC folders for new features.

## Mandatory Workflow (`WORKLOG.md`)
1. Read `AGENTS.md` and `WORKLOG.md` completely before starting any task.
2. Before editing code, add a dated entry (`## [YYYY-MM-DD] - Task Name`) to `WORKLOG.md` containing an **Execution Plan**: files to inspect, create, or modify, and existing logic to reuse.
3. Scan `src/hooks/`, `src/lib/`, `src/components/`, and `src/types/` before creating anything new.
4. Implement the change, then run `npm run lint` and `npm run build` before finishing or preparing a commit/push.
5. Update the current `WORKLOG.md` entry with:
   - **Completed Changes:** Exact files created/modified and what changed.
   - **Architectural/DRY Notes:** Shared utilities, hooks, or components extracted or reused.
   - **Next Steps / Open Issues:** Remaining work or unresolved concerns.
6. Add any new project-wide conventions or reusable patterns established during the task to `AGENTS.md`.
7. Work efficiently with minimal token, compute, and time usage without reducing quality: prefer targeted searches, reuse results, group independent checks, and run only relevant tests unless full end-to-end verification is necessary. When a task is becoming expensive, simplify the execution path before continuing.

## DRY & Component Standards
- Zero duplicate logic: never write two functions or hooks doing the same or similar work. Reuse existing helpers from `src/lib/` or `src/hooks/`, or extract shared logic into a parameterized helper/hook.
- Reusable UI: pass variations via props and configuration objects rather than copying component files.
- Data & UI separation: keep static data and large arrays in `src/data/` and shared interfaces in `src/types/`; never hardcode large data arrays inside UI components or sections.
- Keep functions short, pure where possible, and strictly typed. Avoid speculative wrappers and over-engineering.
- Preserve existing behavior, routes, and data contracts unless explicitly instructed otherwise.

## Domain & UI Conventions
- **Duration storage:** `travelDuration` and `stayDuration` are always integer minutes. Migrate any legacy `{ hours, minutes }` values at the storage boundary (`src/lib/storage.js`), never inside UI components.
- **Calculation direction:** Each trip has `calcDirection` (`'forward'` — recalculate from the start departure; `'backward'` — recalculate from the finish arrival). Editing a route cascades only in the active direction via `cascadeRecalculate` / `cascadeRecalculateBackward`; full recalculation from the anchor uses `recalculateRoutes(routes, direction)`.
- **Fixed fields:** `fixedField` (`arrival`, `departure`, `duration`, `travelDuration`) protects values from automatic cascades, but inputs remain editable so users can set deadlines directly. A fixed final departure must not be overwritten by backward recalculation.
- **Deadline feasibility:** Use `getRouteTimingInsights(routes)` for slack, `maxStayMinutes`, and deadline conflicts against the next fixed checkpoint; `getTimeConflicts(routes)` combines these with chronological conflicts. Keep user durations visible and show the exact shortfall instead of silently clamping them.
- **Transport styling:** Read transport icons, labels, `color`, and `gradient` from `TRANSPORT_TYPES` in `src/constants/themes.js` rather than redefining color maps in components.
- **Time display:** Use the `.tnum` utility (tabular numerals) for clock times and minute inputs; use `ozon-label`, `ozon-input`, and `ozon-btn-*` classes from `src/index.css`.
- **Sticky offsets:** The app header is fixed at `h-16` (64px, `z-30`). The compact route summary appears as a `position: fixed` bar at `top-[68px]` (`z-20`) once the sentinel passes (IntersectionObserver `rootMargin: '-69px 0px 0px 0px'`); keep these offsets in sync if the header height changes. Never change a sticky element's height based on scroll/observe state — Chrome compensates the resize by moving `scrollY`, which can flip the observer back into an infinite loop; use a flow-preserving `fixed` overlay instead.
- **Transit schedules:** `headwayMinutes` is an optional integer interval (`0` means immediate departure); `scheduleAnchorTime` defines its daily phase. `snapToSchedule(route, time, direction)` is the single rounding implementation, and derived `waitMinutes` belongs to the route whose outgoing transport is awaited.
- **Endpoint timing:** Start `stayDuration` is the informational preparation time shown as «Время сборов»; finish `preEventBufferMinutes` is the informational desired event buffer. Neither shifts route calculations: start arrival/departure coincide, and backward arrival targets the event itself. `getTripSummary().startTime` derives preparation as leave time minus preparation duration, while `.leaveTime` is the actual route departure. Keep `.arrivalBufferMinutes` (desired) and `.actualArrivalBufferMinutes` (event minus actual arrival) visibly distinct in cards and summaries; use `getActualArrivalBufferMinutes(route)` for per-finish display. Use `getPreparationStart` / `getPreparationTime` for cards, live status, and exports.
- **Shared duration input:** Reuse `src/components/ui/DurationStepper.jsx` for minute-based stay, travel, headway, and buffer forms.
- **Shared card building blocks:** Reuse `src/components/ui/DateTimeField.jsx` for any date+time input pair and `src/components/ui/Collapsible.jsx` for expandable card panels instead of inline markup.
- **Live-trip status:** `getLiveStatus(trip, now)` in `src/utils/timeUtils.js` is the single source for «what is happening now» phases (подготовка / пребывание / в пути / событие / завершено); pair it with `src/hooks/useNow.js` for ticking UI.
- **Trip checklist:** Per-trip checklist items live on `trip.checklist` (`{ id, label, done }`), seeded from `DEFAULT_CHECKLIST` in `src/data/checklist.js` on first interaction; mutate only via the `useTripStore` checklist actions.
- **Local worklog & roadmap:** `WORKLOG.md` and `ROADMAP.md` are intentionally gitignored; keep session notes and product plans there locally without committing or pushing them.
- **Trip factories & templates:** Create routes/trips only via `src/lib/tripFactory.js` (`createDefaultRoute`, `createDefaultTrip`, `instantiateTemplate`, `cloneTrip`). Static templates and buffer presets live in `src/data/tripTemplates.js`. Templates and UI copy stay abstract (Старт / Пересадка / Место события; presets «15/30/60 мин») — no venue-specific names like airports or stadiums; the three template scenarios are `arrive-by` (backward), `depart-at` (forward), `free-time` (backward with stops). Global prepend/append actions use `addRoute` followed by `setPointType`, so the new endpoint becomes the only start/finish and the previous endpoint becomes normal.
- **Schedule shifts & summaries:** Use `shiftTripSchedule(routes, offsetMinutes, direction)` for delay/start shifts. `getTripSummary(trip)` expects a trip object (`{ routes }`), never a raw routes array.
- **Export & conflict fixes:** Reuse `src/lib/exportUtils.js` (ICS with alarms, plain-text summary, file download) and `src/lib/conflictSuggestions.js` (stay-trim and anchor-shift suggestions) instead of duplicating formatting logic. The primary one-click conflict fix trims the longest *conflicting* stay (never the start preparation by default); the anchor shift is a secondary action. Changing `stayDuration` on a route with pinned `departure` moves its start, never the pinned departure.
- **Free time & actual buffer:** `getTripSummary(trip)` exposes `stops` (per intermediate point: `stayMinutes`, `maxStayMinutes`, `hasConflict`) for the summary free-time chips and `actualArrivalBufferMinutes` (event minus actual arrival, negative = late; red «опоздание» in the summary) alongside the planned `arrivalBufferMinutes`. In backward mode with an unpinned start `maxStayMinutes` always equals the current stay — show the «выйдете раньше, будет больше» hint instead of a meaningless «запас 0 мин»; the «Поставить максимум» button in `CheckpointCard` applies `maxStayMinutes`.
- **Wait minutes:** `waitMinutes` only means waiting for the outgoing transport at that route (`syncWaitMinutes`); early arrival before the event deadline is *not* wait time and must not be stored on the finish route.
- **PWA:** `public/manifest.webmanifest` and `public/sw.js` use the `/travel-planir/` scope; bump `CACHE_VERSION` in `sw.js` when changing cached app-shell assets.
- **Dropdown menus:** use the `ref` + `mousedown`-outside-close pattern (see `App.jsx` header menu and `TripSummaryCard.jsx` «Ещё» menu); extract a shared `useClickOutside` hook if a third instance appears.
- **Time ownership & pinning:** Unpinned arrival/departure times are computed outputs rendered as non-focusable gray `.ozon-time-readonly` chips in `src/components/ui/DateTimeField.jsx` (gray background, default cursor, no focus ring, native picker never opens). Clicking a chip opens a `showConfirm(..., { confirmLabel: 'Закрепить', tone: 'primary' })` dialog calling `pinRouteField`. Only `route.isLocked` makes arrival/departure editable — the finish route's template-generated `fixedField: ['arrival']` stays an output. The whole-point lock toggle is always visible in the card header; individual computed-time chips still pin their field. Manual edits on pinned times call `updateRoute` and fire the «Время закреплено — маршрут пересчитан» toast.
- **Route feasibility & event validation:** `getRouteFeasibility(routes, { direction, now, minStartHour })` (default lower bound 05:00) and `hasEventTimeError(routes, direction)` in `src/utils/timeUtils.js` drive the red «Маршрут не помещается: не хватает N мин» banner, the offending card's red outline + tooltip, and the blocking inline error when «Время события» is empty in «К прибытию» mode.
- **Signed time conflicts:** Use `signedDiffMinutes(start, end)` for signed differences; never wrap durations modulo 24h. Stored prep/stay/travel durations clamp at zero, while `getRouteTimeConflict` retains the real deficit and source field. Validate pinned-time edits with `previewRouteUpdate` before committing.
- **Recalc flash, toasts & undo:** Use `src/hooks/useFlashOnChange.js` (`.animate-flash-value`, ~1s yellow fade) on recalculated clock values. Confirmations and per-action Undo go through `useModalStore.showToast(message, { label, onClick })` rendered by `src/components/ui/Toast.jsx`; `deleteRoute` / `deleteTrip` store a snapshot in `lastDeletedSnapshot` restored via `undoLastDelete`. `lastSavedAt` in `useTripStore` powers the «Сохранено · HH:MM» header indicator.

## TypeScript & Code Style
- The repository currently uses JavaScript/JSX (`.js`/`.jsx`) and does not yet have a TypeScript toolchain configured. Match surrounding JS/JSX conventions in existing files.
- When TypeScript is introduced or migrated, use strict typing for component props, store state, and shared models (no `any`); place shared definitions in `src/types/`.
- Write self-explanatory code with minimal comments; update stale comments and docstrings when behavior changes.
- Verification gates: run `npm run lint` (ESLint flat config in `eslint.config.js`; root legacy folders are excluded), `npm test` (Vitest), and `npm run build`.
