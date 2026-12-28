# Feature Map (читать при задачах на конкретные фичи: шаблоны, экспорт, retention, PWA и т.п.)

## Shared UI building blocks
- `src/components/ui/DurationStepper.jsx` — единый stepper для минутных stay/travel/headway/buffer форм.
- `src/components/ui/DateTimeField.tsx` — единый ввод date+time; `src/components/ui/TimeInput.tsx` + `src/lib/timeInput.ts` — свободный ввод времени: `7 50`, `750`, `7:50`, `7.50`, `7-50` нормализуются в `HH:mm` на blur/Enter, невалидное возвращается к прежнему значению. Использовать `TimeInput` вместо нативного `<input type="time">`. `src/components/ui/Collapsible.tsx` — раскрывающиеся панели карточек.
- Dropdown-меню — паттерн ref + mousedown-outside-close (см. `App.jsx` и `TripSummaryCard.jsx` «Ещё»); при третьем инстансе выносить в shared `useClickOutside`.

## Trip factories & templates
- Маршруты/поездки создавать только через `src/lib/tripFactory.ts` (`createDefaultRoute`, `createDefaultTrip`, `instantiateTemplate`, `createDemoTrip`, `cloneTrip`). Шаблоны и пресеты буферов — `src/data/tripTemplates.ts`; showcase demo — `src/data/demoTrip.ts`, только через `useTripStore.createDemoTrip` (не в пикере шаблонов).
- Копия/текст шаблонов — абстрактные (Старт/Пересадка/Место события; пресеты «15/30/60 мин»), без имён аэропортов/стадионов. Сценарии: `arrive-by` (backward), `depart-at` (forward), `free-time` (backward с остановками).
- Глобальные prepend/append: `addRoute` + `setPointType` (новый endpoint единственный start/finish, прежний — обычная точка). Вставка в середину — единственное действие «Добавить точку между» в редакторе перехода, не в футерах карточек.
- Demo-маршрут: conflict-free, покрывает pinning, headway/wait, notes, budget, checklist, event buffer.

## Trip checklist
- Айтемы на `trip.checklist` (`{ id, label, done }`), сид из `DEFAULT_CHECKLIST` (`src/data/checklist.ts`) при первом взаимодействии; мутации — только checklist-actions `useTripStore`.

## Retention & post-trip
- История завершений и streak — только `src/lib/tripHistory.ts` (localStorage; праздник поездки один раз: `wasTripCelebrated`/`markTripCelebrated`). Конфетти — `src/components/ui/Confetti.tsx` (reduced-motion safe).
- Share card: беззависимый canvas-рендерер `src/lib/shareCard.ts` (`shareTripImage` → Web Share API, fallback PNG-скачивание).
- Погода: Open-Meteo через `src/lib/weather.ts` + `useTripWeather` (in-memory cache, silent offline failure); не фетчить из компонентов.
- Фулскрин-оверлеи (`LiveTripScreen`, `PostTripScreen`) авто-открываются из `App.tsx` по `getLiveStatus`, ресетятся при смене поездки.

## Trip readiness
- Прогресс поездки — только `src/lib/tripReadiness.ts` (`getTripReadiness` — кольцо в сводке, `getTripAchievements` — бейджи).

## Navigation, import & multiday
- Deep links карт — только `src/lib/navLinks.ts`. Yandex Schedule API client и ключ localStorage — `src/lib/yandexSchedule.ts` (UI ключа — в сводке).
- Парсеры list/voice/ICS — `src/lib/textImport.ts`; импортированные точки вставляются только через `useRouteInsertion.addPoints` (finish-aware).
- Ночёвка — `Route.isOvernight`: каскад снаппит конец на 09:00 следующего дня в обе стороны (в `timeUtils`); тоггл — в контекстном меню карточки.
- Cost categories: `Route.costCategory` + `COST_CATEGORY_LABELS` (`src/types`).
- PWA shortcuts `?action=new|demo` — один раз в `App.tsx`; iOS standalone meta — в `index.html`.

## Export & printing
- `src/lib/exportUtils.ts`: ICS с alarms, plain-text summary, file download; `printTripSummary(trip)`/`buildTripPrintHtml(trip)` открывают отдельный printable-документ (не снапшот страницы).

## PWA
- `public/manifest.webmanifest` и `public/sw.js` — scope `/travel-planir/`; при изменении app-shell ассетов бампить `CACHE_VERSION` в `sw.js`.

## Mobile live experience
- На <768px инспектор/сводка/чек-лист — bottom-sheet в `App.tsx` (`rounded-t-3xl` + drag handle).
- `useColorTheme` автоподбирает `midnight` при первом визите 21:00–06:00.

## Сводка и предупреждения
- Кликабельные предупреждения сводки/HUD ведут через `scrollToCheckpoint(routeId)` (`src/lib/scrollTo.ts`).
- Формулировки feasibility-конфликтов — `src/lib/routeStatus.ts`.
- Кнопка «исправить» в main-карточке открывает `TimeDistributorDialog` с выбором: принять опоздание на финише (сохраняет `eventTime`, показывает отрицательный фактический буфер) или сократить пребывание в других точках (стартовый план `buildTimeDistributor` + `splitEvenly`, исходная карточка исключена). До «Применить» данные не меняются; применение trim — один `updateRouteStays` с undo, нехватка резерва показывает остаток. Ручной дистрибьютор в инспекторе и surplus-сценарий остаются без стартовой автозаполненной раздачи.

## Ворклог и планы
- `WORKLOG.md` — локальный (gitignored), читается только последняя запись; старьё — `_archive/WORKLOG-*.md`. `ROADMAP.md` — локальный. `plans/` — актуальные планы (сейчас `edge_plus_and_card_delete_plan.md`); выполненные/устаревшие — `_archive/`.
