# Travel Planir — Release Summary

**Status date:** 2026-12-25  
**Current checkpoint:** PWA cache v30; typecheck, lint, 69/69 tests, and production build passing.

## Product overview

Travel Planir is a local-first PWA for planning time-critical trips on an infinite canvas. It combines route timing, transport legs, checkpoints, alternatives, preparation, live-trip guidance, and post-trip retention in one React + TypeScript application.

## Delivered capabilities

### Planning and timing

- Forward calculation from departure and backward calculation from the event deadline.
- Pinned arrival/departure fields, locked checkpoints, signed conflict detection, and exact time-deficit reporting.
- Stay and travel durations, preparation time, desired/actual event buffers, transit intervals, waiting time, and overnight stops.
- Conflict suggestions, one-click stay trimming, schedule shifts, and reversible deletions.
- Time distributor for collecting a deficit from stops or spending surplus time on stops, sleep, or event buffer.

### Spatial canvas and route editing

- React Flow checkpoint nodes and Bezier transport edges with persistent snapped layouts.
- Drag-to-insert, edge hover insertion, dock drag-and-drop, detached cards, and route connection/reordering.
- Alternative branches with fork/join reattachment, schedule synchronization, and time/cost/conflict comparison.
- Context menus, duplication, batch selection/actions, route reversal, and global undo/redo.
- Warning navigation, recalculation flashes, minimap, zoom/fit controls, and panel-aware canvas centering.

### Mobile and visual experience

- Responsive vertical canvas, title-based long-press dragging, card swipes, and bottom-sheet inspectors.
- Full-screen live-trip mode with current phase, delay actions, preparation checklist, and coffee-time hints.
- Graphite, Porcelain, and Midnight themes with shared semantic tokens and reduced-motion support.
- Themed cards, readable light-theme contrast, animated route states, and automatic nighttime theme selection.

### Trip support and retention

- Per-trip checklists, readiness ring, achievements, countdowns, and saved-state indicator.
- Post-trip report, on-time streak, completion history, confetti, and trip duplication.
- Weather badge, shareable PNG route card, and shareable plain-text status message.
- Budget categories, notes, abstract templates, and a conflict-free showcase demo.

### Import, export, and integrations

- Text-list, voice, and ICS import through shared parsing and insertion logic.
- Yandex/Google Maps deep links and optional Yandex Schedule integration with a user-provided API key.
- ICS export with alarms, plain-text export, standalone trip HTML, and a standalone printable summary.
- Installable PWA with app shortcuts, offline app-shell caching, and iOS standalone metadata.

## Architecture checkpoint

- React 18, Vite, strict TypeScript, Zustand, Tailwind CSS, React Flow, and Framer Motion.
- Shared domain calculations remain centralized in timing and route utilities; canvas geometry, alternatives, import, export, weather, readiness, history, and time distribution have dedicated helpers.
- Trip creation and templates use shared factories; route insertion and store mutations provide single recalculation paths.
- Detailed per-task decisions and verification history remain in `WORKLOG.md`.

## Remaining follow-ups

- Full English localization has not been done.
- Production bundle-size and Browserslist-data warnings remain; code splitting is still optional follow-up work.
- Push notifications require server-side infrastructure and are not implemented.
- Yandex Schedules require an API key; voice input depends on Web Speech API support; weather depends on successful finish-name geocoding.
- Alternative branches are not yet covered by export/print output.
- Real-device/browser checks remain valuable for touch gestures, long bottom sheets, deficit-banner placement, overnight cascades, ICS drop, SVG motion, and backward-mode “sleep in” semantics.
