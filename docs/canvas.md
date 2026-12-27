# Canvas Conventions (читать при задачах на канвас/ноды/рёбра/жесты/темы)

## Canvas model
- Точка — кастомный React Flow `checkpoint` нод (`src/components/canvas/CheckpointNode.tsx`, DOM id `checkpoint-<routeId>`); переезд — кастомное Bezier-ребро `transition` (`TransitionEdge.tsx`, id `${fromRouteId}->${toRouteId}` через `getEdgeId` в `src/types/canvas.ts`), midpoint chip выбирает участок.
- Транспорт/длительность/расписание участка редактируются в `TransitionEditor` внутри `InspectorPanel` (транспорт — нативный `<select>`, не чипы). Клик по ноду/ребру → `Selection` в `App.tsx`, инспектор справа; клик по пустому месту закрывает.

## Layout & positions
- Dragged-позиции — в `trip.layout` (`Record<routeId,{x,y}>`) только через `useTripStore.updateTripLayout`. Снап 24px и fallback слева-направо — в `src/lib/canvasLayout.ts` (`resolveRoutePositions`, `snapPosition`, `NODE_WIDTH/HEIGHT`, `SNAP_GRID`).
- Connect source→target: `connectRoutes(tripId, sourceId, targetId)` — реордер target после source + пересчёт. HUD-действия (старт/стоп/финиш, шаблоны, демо, сброс) — в `ActionDock`; переключение/переименование поездок — в `TopBar`; summary/checklist/live/inspector — плавающие HUD-панели из `App.tsx`.

## Focus & fit
- `scrollToCheckpoint(routeId)` (`src/lib/scrollTo.ts`) диспатчит `FOCUS_CHECKPOINT_EVENT`; `TripCanvas` слушает и зовёт `setCenter`; хайлайт ноды — через DOM id `checkpoint-<id>`. `fitView` с padding `paddingFor(sidePanelOpen)` (CanvasHud fit/zoom — тот же padding).

## Drag-to-insert
- Drag главной/detached карточки к main Bezier-ноге: hit-test `findDropInsertion` (`src/lib/canvasLayout.ts`), подсветка midpoint-промпта. Drop → `useTripStore.insertRouteOnEdge` (нормализация ролей, снап-позиция, удаление из `detachedRoutes`, пересчёт цепочки, синк альтернатив). Альтернативные ноды — drag только для layout. Пересчитанные часы мигают через `useFlashOnChange`; transform анимируется после drag, не во время.

## Alternative paths
- Ветки: `trip.alternatives?: RouteAlternative[]` — `forkRouteId`/`joinRouteId`, `entryLeg`, `routes` (внутренние точки владеют транспортом исходящих ног), опциональный `layout`.
- Все производные считать через `src/lib/alternatives.ts` (`resolveAlternative(s)`, `syncTripAlternatives`, `getEdgeDescriptor`) — синтетическая цепочка main→fork→alt→join и переиспользование `recalculateRoutes`/`getTripSummary`/`getRouteFeasibility`/`getTimeConflicts`.
- Мутации — только actions `useTripStore`; каждая main-мутация синкает альтернативы и дропает ветки с невалидным fork/join.
- Рёбра альтернатив: `getAlternativeEdgeId(altId, from, to)`, `onReconnect` перепривязывает main/fork/join/internal ноги; ноды/рёбра альтернатив — янтарные, ниже main (`resolveAlternativePositions`).
- Сравнение: `resolveAlternative(...).comparison` — forward primary = arrival delta, backward primary = departure delta (позже = лучше), плюс cost/conflict/late/buffer.
- Редакторы точек/переездов — `CheckpointEditor`/`TransitionEditor` через scope-props; новая ветка — `pickSuggestedFork` (самая длинная нога с разблокированным источником).

## Interactions & undo/redo
- Вставка «между» — только через `useRouteInsertion` (`src/hooks/useRouteInsertion.ts`, общий для ActionDock и hover «+» на `TransitionEdge`); drop — `findDropInsertion` → `insertRouteOnEdge`.
- Транспорт циклится через `TRANSPORT_KEYS`, не локальный список.
- Контекстные меню — общий `src/components/ui/ContextMenu.tsx` (ref + mousedown-outside).
- Batch-операции — `deleteRoutes` (один снапшот). Глобальный undo/redo — `useTripStore.undo`/`redo` (Ctrl/Cmd+Z, Ctrl+Shift+Z/Ctrl+Y), запись через module-level subscribe-дифф по `trips` (cap 50); при новых history-aware actions сохранять guard `isTimeTravel`.
- `reverseTrip` переназначает ноги транспорта от предшественников и меняет `arrival`↔`departure` в `fixedField`.

## Mobile route list (<768px)
- Вместо React Flow рендерится `MobileRouteList.tsx`: main-карточки идут в нормальном document flow с фактической высотой, переезды — между карточками через общий `TransitionChip`; альтернативы и detached — отдельными секциями ниже. `CheckpointCard` переиспользует те же data/callbacks, что desktop-нода.
- На мобильном нет drag, long-press, свайпов, Handles, reconnect, zoom/minimap; только обычный вертикальный scroll. Клик по неинтерактивной области карточки открывает Inspector bottom sheet, клик по переезду — редактор участка. Нижний padding ленты освобождает место под ActionDock.
- Desktop `trip.layout`, React Flow drag/drop/reconnect и горизонтальный canvas не меняются. `scrollToCheckpoint` на мобильном использует DOM `scrollIntoView`, на desktop — `setCenter`.

## Color themes & motion
- Палитра — CSS-переменные `--color-*` в `src/index.css`; темы — `src/data/colorThemes.ts`; `useColorTheme` пишет `graphite`/`porcelain`/`midnight` в localStorage и обновляет `data-color-theme`, `color-scheme`, theme-color. Переключатель — общий `ThemeSwitcher`.
- Idle main edges — `.animate-edge-calm`, highlighted — `.animate-edge-flow`, active particles — SVG `animateMotion` под `useReducedMotion`. Любой новый motion — с `prefers-reduced-motion` fallback; не анимировать wrapper transform во время drag.
- Тема красит `html`/`body`/`#root`, `.react-flow`, `.react-flow__pane` и SVG Background `bgColor`. Поверхности нод — непрозрачные токены `--node-surface`, `--node-field`, `--node-footer`, `--card-border`. Porcelain дополнительно пинит `text-ink*`/`border-line*` к тёмно-серым; белые подписи — только на тёмных акцентах.

## Time ownership & pinning в карточках
- Канвас-карточки имеют прямые редактируемые поля времени (arrival/departure/event): правка времени тихо пиннит поле (`pinRouteField`/`pinAlternativeRouteField`) и шлёт тост «Время закреплено — маршрут пересчитан» (через `onTimeChange` в `TripCanvas.tsx`); те же callbacks — stay (`onStayChange`), км ноги (`onDistanceChange`, `Route.distanceKm`), заметки (`onNotesChange`).
- В инспекторе `DateTimeField.jsx` рендерит незапиненные расчётные времена нефокусируемыми чипами `.ozon-time-readonly`: клик → `showConfirm(..., { confirmLabel: 'Закрепить', tone: 'primary' })` → `pinRouteField`.
- Toggle блокировки всей точки — всегда виден в шапке карточки.
- Мобильные свайпы и перемещения отключены вместе с React Flow; удаление доступно видимой кнопкой, добавление — через ActionDock/Inspector.
