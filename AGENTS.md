# Project Guidelines

## Stack & Directory Rules
- React 18 + Vite + strict TypeScript (`.ts`/`.tsx`), Zustand, Tailwind CSS, `@xyflow/react` (React Flow), Framer Motion.
- `src/components/` — мелкие UI-компоненты по фичам (`canvas/`, `hud/`, `Cards/`, `ui/`); `src/sections/` — page-level секции; `src/hooks/` — кастомные хуки; `src/lib/` — чистые хелперы и адаптеры; `src/data/` — статика и шаблоны; `src/types/` — общие интерфейсы (`index.ts`, `canvas.ts`); `src/store/` — Zustand-сторы (`useTripStore`, `useModalStore`); `src/constants/`, `src/utils/` — существующие константы и доменная логика времени.
- Рабочий код — только под `src/`; legacy MVC удалён 2026-12-14, не возвращать.

## Mandatory Workflow (`WORKLOG.md`)
1. Прочитать этот `AGENTS.md` полностью.
2. **Прочитать только последнюю запись в `WORKLOG.md`** (заголовок `## [дата]` у конца файла) — полный ворклог не читать, он архивирован по месяцам в `_archive/`.
3. Перед правками — короткий план в `WORKLOG.md` (датированная запись: файлы, переиспользуемая логика).
4. Прочитать **только те `docs/*.md`, которые относятся к задаче** (см. карту ниже) — не всё подряд.
5. Внести правки, прогнать проверки по конвенции «Resource-Efficient Verification».
6. Обновить текущую запись `WORKLOG.md` (Completed Changes / Architectural-DRY Notes / Next Steps / Verification). Новые конвенции — в `AGENTS.md`.

## Карта документации (читать по необходимости)
- `docs/canvas.md` — канвас React Flow: ноды/рёбра, layout, drag-to-insert, альтернативные ветки, undo/redo, мобильный канвас, темы, скролл к точке, пиннинг в карточках.
- `docs/domain-logic.md` — расчёты времени: направление расчёта, каскады, фиксированные поля, дедлайны и конфликты, расписания/headway, wait/buffer, жизненный цикл поездки.
- `docs/features.md` — фичи: фабрики/шаблоны, retention/post-trip, импорт/экспорт, печать, PWA, живой экран, распределение времени, чек-лист.

## Resource-Efficient Verification (экономия ресурсов)
- Точечные правки: `npm test -- <подстрока файла>` вместо полного прогона. Полный `npm test` — перед коммитом или при изменении shared-логики (`src/store/`, `src/utils/timeUtils`, `src/lib/canvasLayout`, `src/types/`).
- `npm run typecheck` — при любых изменениях `.ts/.tsx` (всегда). `npm run lint` — при изменениях кода. `npm run build` — только перед коммитом/релизом или при изменении конфигурации; чисто UI-правки — typecheck + lint + целевой тест.
- Браузерная проверка с touch-эмуляцией — только при изменении жестов/канваса.

## DRY & Component Standards
- Ноль дублирующей логики: переиспользовать хелперы `src/lib/`/`src/hooks/` или выносить общее в параметризованный хелпер/хук.
- Вариации UI — через props и конфиг-объекты, не копированием компонентов.
- Статика и большие массивы — в `src/data/`, общие интерфейсы — в `src/types/`; не хардкодить данные в компонентах.
- Короткие чистые функции, строгая типизация, без `any`. Поведение, роуты и контракты данных не менять без явной просьбы.

## Базовые конвенции (кратко, детали — в docs/)
- Длительности (`travelDuration`, `stayDuration`) — целые минуты; миграция legacy `{hours, minutes}` — на границе хранилища (`src/lib/storage.js`).
- Иконки/цвета транспорта — только из `TRANSPORT_TYPES` (`src/constants/themes.js`).
- Часы и минуты — класс `.tnum`; классы форм — `ozon-label`, `ozon-input`, `ozon-btn-*`.
- Хедер фиксированный `h-16` (`z-30`), компактная сводка `top-[68px]` (`z-20`, IntersectionObserver `-69px 0px 0px 0px`); sticky-элементам нельзя менять высоту по скроллу — только `fixed`-оверлей.
- Шапка `plans/edge_plus_and_card_delete_plan.md` — свежий план; старые планы и legacy-требования архивированы в `_archive/`.
- `WORKLOG.md` и `ROADMAP.md` gitignored; `_archive/` тоже gitignored — это локальные файлы, не коммитить.

## TypeScript & Code Style
- Strict TS (`.ts`/`.tsx`), тесты — `.js` Vitest. Типизировать props, состояние сторов, модели; общие типы — в `src/types/`.
- Gates: `npm run typecheck`, `npm run lint`, `npm test`; self-explanatory код, минимум комментариев, устаревшие комментарии обновлять.
