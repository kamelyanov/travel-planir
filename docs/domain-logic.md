# Domain Logic (читать при задачах на расчёты времени, каскады, конфликты, расписания)

## Направление расчёта
- Поездка хранит `calcDirection` (`'forward'`/`'backward'`), видимого переключателя нет. Направление выводится автоматически при вводе времени через единый store action `changeRouteTime` (его используют и карточка, и инспектор/`CheckpointEditor`): время на финише (arrival/event) → `'backward'` и пересчёт всех предыдущих точек от финиша (даже если старт/промежуточные закреплены — их fixedField соблюдаются при пересчёте); время на старте → `'forward'`, если финиш не закреплён явным `eventTime`/locked-якорем. Ручной `updateRoute` без `changeRouteTime` направление не меняет.
- Правка участка каскадирует только в активном направлении: `cascadeRecalculate` / `cascadeRecalculateBackward`; полный пересчёт от якоря — `recalculateRoutes(routes, direction)`. Шаблоны/демо задают `calcDirection` явно.
- Вставка промежуточной точки внутрь существующего участка (`addRoute` с `before`/`after` между соседями или `insertRouteOnEdge`) делит исходный `travelDuration` источника через `splitTravelDuration`: время в пути 1→2 + 2→3 равно исходному 1→3 (нечётный остаток уходит на второй участок). Повторная вставка точки в её же позицию не делит длительность ещё раз.

## Fixed fields
- `fixedField` (`arrival`, `departure`, `duration`, `travelDuration`) защищает значения от каскадов, но инпуты остаются редактируемыми (дедлайны ставятся вручную). Зафиксированный финальный departure не перезаписывается backward-пересчётом.

## Deadline feasibility & conflicts
- `getRouteTimingInsights(routes)` — slack, `maxStayMinutes`, конфликты дедлайнов со следующей fixed-точкой; `getTimeConflicts(routes)` — плюс хронологические конфликты. Длительности пользователя показывать всегда, при нехватке — точную цифру, не клампить молча.
- Разбор конфликтов и чек-лист-релевантность — `src/lib/routeStatus.ts` (`getFeasibilityConflict`, `isChecklistRelevant`).
- Подсказки по исправлению — `src/lib/conflictSuggestions.ts` (trim stay + сдвиг якоря); primary one-click fix сокращает самую длинную *конфликтующую* стоянку (не start-preparation по умолчанию).

## Transit schedules
- `headwayMinutes` — опциональный целый интервал (`0` = отправление сразу); `scheduleAnchorTime` — дневная фаза. `snapToSchedule(route, time, direction)` — единственная реализация округления; производный `waitMinutes` принадлежит точке, чей исходящий транспорт ожидается.

## Endpoint timing
- Start `stayDuration` — информационное «Время сборов» (arrival = departure); finish `preEventBufferMinutes` — желаемый буфер перед событием. Ни то ни другое не сдвигает расчёты; backward-прибытие целится в само событие.
- `getTripSummary().startTime` = leaveTime − подготовка; `.leaveTime` — реальный выезд из первой точки. `arrivalBufferMinutes` (желаемый) и `actualArrivalBufferMinutes` (событие − факт. прибытие) держать различимыми; per-finish — `getActualArrivalBufferMinutes(route)`. Для карточек/live/экспорта подготовки — `getPreparationStart`/`getPreparationTime`.

## Wait minutes
- `waitMinutes` — только ожидание исходящего транспорта в точке (`syncWaitMinutes`); ранний приезд перед дедлайном события — НЕ wait и на finish не пишется.

## Сдвиги расписания
- Сдвиги задержки/старта — `shiftTripSchedule(routes, offsetMinutes, direction)`. Live-кнопки «Я опаздываю» идут через store action `shiftTrip`.
- `getTripSummary(trip)` принимает объект поездки `{ routes }`, не голый массив.

## Feasibility & валидация события
- `getRouteFeasibility(routes, { direction, now, minStartHour })` (нижняя граница по умолчанию 05:00) и `hasEventTimeError(routes, direction)` (`src/utils/timeUtils.js`) — красный баннер «Маршрут не помещается: не хватает N мин», красная обводка карточки, блокирующая ошибка пустого «Времени события» в режиме «К прибытию».

## Signed time conflicts
- Разности со знаком — `signedDiffMinutes(start, end)`; длительности не заворачивать по модулю 24ч. Хранимые prep/stay/travel клампятся на 0, а `getRouteTimeConflict` сохраняет реальный дефицит и source-поле. Правки запиненного времени валидировать через `previewRouteUpdate` до коммита.
- Правка `stayDuration` у точки с запиненным `departure` двигает её начало, не departure.

## Free time & actual buffer
- `getTripSummary(trip).stops` — per intermediate point: `stayMinutes`, `maxStayMinutes`, `hasConflict` (чипы свободного времени в сводке). `actualArrivalBufferMinutes` — отрицательный = опоздание, красное «опоздание» в сводке.
- Backward с незапиненным стартом: `maxStayMinutes` всегда = текущему stay → показывать хинт «выйдете раньше, будет больше» вместо «запас 0 мин»; кнопка «Поставить максимум» в `CheckpointCard` применяет `maxStayMinutes`.

## Распределение времени
- Один компонент `src/components/Cards/TimeDistributor.tsx` + чистые планы `src/lib/timeDistributor.ts` (`buildTimeDistributor`): дефицит — give-cap через `maxStayMinutes` с полом 20 мин, пропуск locked/endpoint/overnight и `excludeRouteIds`; surplus — grow-cap ×1.5 и slack. С `direction` дефицит считает только минуты, которые реальный `recalculateRoutes` превращает в уменьшение `getScheduleDeficitMinutes` (закреплённые поля не дают фиктивного запаса).
- Применение только через store action `updateRouteStays` (один пересчёт); «поспать» — `shiftTrip(+)`, цель буфера — `preEventBufferMinutes`.
- Интеграции: сводка (дефицит в подсказках конфликтов, surplus при `actualBuffer − desired ≥ 10`) и инспектор точки.
- Дефицит — фиксированный красный баннер в `TripCanvas` (`top-[68px]`, из `getRouteTimingInsights`, tap → `scrollToCheckpoint`); живо уменьшается по мере распределения; оверлеи канваса держать подальше от этого слота.
- Конфликт-полоса на карточке — одна кнопка «исправить» (`onResolveConflict`) для main-маршрута: `TimeDistributorDialog` (mobile bottom sheet / desktop dialog) предлагает два честных решения. 1) Принять опоздание: `acceptFinishLateness` (`applyAcceptedLateness`) сохраняет `eventTime`, пишет `acceptedLatenessMinutes`, пересчитывает маршрут; `getFixedDeadline` учитывает принятое опоздание, поэтому дедлайн-конфликт снят, но `actualArrivalBufferMinutes` остаётся отрицательным и видимым в сводке. 2) Сократить пребывание в других точках: preview строит `buildTimeDistributor` с исключением исходной карточки; применение — один `updateRouteStays`, toast с undo. При нехватке резерва показывается точный остаток, при отсутствии источников — empty-state и переход к ручным настройкам. Альтернативные ветки сохраняют прежний trim/переход в инспектор.

## Live-trip status
- `getLiveStatus(trip, now)` (`src/utils/timeUtils.js`) — единый источник фаз «что сейчас» (подготовка/пребывание/в пути/событие/завершено); тикающий UI — `src/hooks/useNow.js`. На телефоне — полноэкранный `LiveTripScreen` (coffee hint при slack ≥ 15 мин).
