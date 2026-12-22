import { memo, useEffect, useRef, useState } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { ChevronRight, Flag, Lock, Play, StickyNote, TriangleAlert, Unlink, Unlock } from 'lucide-react'
import { CARD_THEMES, POINT_TYPES } from '../../constants/themes'
import { NODE_WIDTH } from '../../lib/canvasLayout'
import type { CheckpointNodeType } from '../../types/canvas'
import {
  formatDuration,
  getActualArrivalBufferMinutes,
  getPreparationTime,
} from '../../utils/timeUtils'

function CheckpointNodeComponent({ data, selected }: NodeProps<CheckpointNodeType>) {
  const {
    route,
    index,
    isFirst,
    isLast,
    hasConflict,
    feasibilityMessage,
    isActive,
    timingInsight,
    isAlternative,
    alternativeName,
    isDetached,
    onToggleLock,
    onRename,
  } = data

  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [titleValue, setTitleValue] = useState(route.destination.name || '')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setTitleValue(route.destination.name || '')
  }, [route.destination.name])

  useEffect(() => {
    if (isEditingTitle && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditingTitle])

  const isStart = !isDetached && route.pointType === POINT_TYPES.start
  const isFinish = !isDetached && route.pointType === POINT_TYPES.finish
  const themeConfig = CARD_THEMES[route.colorTheme || 'white'] || CARD_THEMES.white
  const stayDuration = route.stayDuration || 0
  const kindLabel = isAlternative
    ? `Альтернатива · ${alternativeName || 'вариант'}`
    : isDetached ? 'Вне маршрута'
      : isStart ? 'Старт' : isFinish ? 'Финиш' : isFirst ? 'Первая точка' : isLast ? 'Последняя точка' : 'Остановка'
  const title = route.destination.name || (isStart ? 'Точка отправления' : isFinish ? 'Пункт назначения' : 'Новая точка')
  const actualBuffer = isFinish ? getActualArrivalBufferMinutes(route) : null

  const leftLabel = isStart ? 'Сборы' : 'Прибытие'
  const leftValue = isStart
    ? (stayDuration > 0 ? getPreparationTime(route) || '--:--' : route.dates.endTime || route.dates.startTime || '--:--')
    : route.dates.startTime || '--:--'
  const rightLabel = isFinish ? 'Событие' : isStart ? 'Выход' : 'Отправление'
  const rightValue = isFinish
    ? route.eventTime || '--:--'
    : isStart
      ? route.dates.endTime || route.dates.startTime || '--:--'
      : route.dates.endTime || '--:--'

  const saveTitle = () => {
    setIsEditingTitle(false)
    const trimmed = titleValue.trim()
    if (trimmed && trimmed !== route.destination.name) onRename(route.id, trimmed)
    else setTitleValue(route.destination.name || '')
  }

  const conflictShort = timingInsight?.hasConflict && timingInsight.slackMinutes < 0
    ? `Не хватает ${formatDuration(-timingInsight.slackMinutes)}`
    : feasibilityMessage || 'Конфликт времени'

  const metaLine = isDetached
    ? 'Вне маршрута · соедините порт с точкой маршрута'
    : isStart
    ? (stayDuration > 0 ? `Сборы ${formatDuration(stayDuration)}` : 'Начало маршрута')
    : isFinish
      ? (route.eventTime
          ? actualBuffer !== null && actualBuffer < 0
            ? `Опоздание на ${formatDuration(-actualBuffer)}`
            : 'Прибытие к событию'
          : 'Укажите время события')
      : `Пребывание ${formatDuration(stayDuration)}${timingInsight && timingInsight.maxStayMinutes > stayDuration
          ? ` · можно до ${formatDuration(timingInsight.maxStayMinutes)}`
          : ''}`

  const borderClass = hasConflict
    ? 'border-danger/70 ring-2 ring-danger/25'
    : selected
      ? 'border-accent/80 shadow-node-selected'
      : isDetached
        ? 'border-dashed border-ink-muted/50 hover:border-line-strong'
        : 'border-line hover:border-line-strong hover:shadow-node-hover'

  return (
    <div
      id={`checkpoint-${route.id}`}
      className={`group relative rounded-node border bg-[#141416]/95 backdrop-blur-xl shadow-node transition-[border-color,box-shadow] duration-200 ${
        isAlternative && !hasConflict && !selected ? 'border-amber-400/40 hover:border-amber-300/70' : borderClass
      } ${isAlternative ? 'ring-1 ring-amber-400/10' : ''}`}
      style={{ width: NODE_WIDTH }}
      title={feasibilityMessage || (hasConflict ? 'Конфликт времени: проверьте длительность пребывания или сдвиньте дедлайн' : undefined)}
    >
      <div
        className="absolute left-0 top-4 bottom-4 w-[3px] rounded-full opacity-80"
        style={{
          backgroundColor: hasConflict
            ? '#F43F5E'
            : isAlternative
              ? '#F59E0B'
              : isDetached
                ? '#94A3B8'
                : themeConfig.dot,
        }}
        aria-hidden="true"
      />

      <Handle type="target" position={Position.Left} className="!top-1/2" />

      <div className="px-4 pt-3.5 pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 text-[10px] font-semibold tnum"
              style={{
                backgroundColor: `${isAlternative ? '#F59E0B' : isDetached ? '#94A3B8' : themeConfig.dot}22`,
                color: isAlternative ? '#FBBF24' : isDetached ? '#CBD5E1' : themeConfig.dot,
              }}
            >
              {isDetached
                ? <Unlink size={11} />
                : isStart ? <Play size={11} fill="currentColor" /> : isFinish ? <Flag size={11} /> : index + 1}
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted truncate">
              {kindLabel}
            </span>
            {isActive && (
              <span className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-positive">
                <span className="w-1.5 h-1.5 rounded-full bg-positive animate-pulse-soft" />
                сейчас
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleLock(route.id)
            }}
            className={`nodrag nopan p-1.5 rounded-lg transition-colors flex-shrink-0 ${
              route.isLocked
                ? 'text-accent bg-accent-soft'
                : 'text-ink-dim hover:text-ink hover:bg-white/[0.06]'
            }`}
            title={route.isLocked ? 'Снять закрепление времени' : 'Закрепить время'}
            aria-label={route.isLocked ? 'Снять закрепление времени' : 'Закрепить время'}
            aria-pressed={route.isLocked}
          >
            {route.isLocked ? <Lock size={12} /> : <Unlock size={12} />}
          </button>
        </div>

        <div className="mt-2 min-h-[24px]">
          {isEditingTitle ? (
            <input
              ref={inputRef}
              type="text"
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveTitle()
                if (e.key === 'Escape') {
                  setIsEditingTitle(false)
                  setTitleValue(route.destination.name || '')
                }
              }}
              className="nodrag nopan w-full bg-surface-raised border border-accent rounded-lg outline-none px-2 py-1 text-[15px] font-medium text-ink"
              placeholder="Название точки..."
            />
          ) : (
            <h3
              className="text-[15px] font-medium text-ink truncate cursor-text select-none"
              onDoubleClick={(e) => {
                e.stopPropagation()
                setIsEditingTitle(true)
              }}
              title="Двойной клик — переименовать"
            >
              {title}
            </h3>
          )}
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-white/[0.035] border border-line px-2.5 py-2">
            <div className="text-[9px] font-medium uppercase tracking-[0.14em] text-ink-dim">{leftLabel}</div>
            <div className={`text-lg font-semibold tnum leading-tight ${isStart && stayDuration > 0 ? 'text-ink-muted' : 'text-ink'}`}>
              {leftValue}
            </div>
          </div>
          <div className="rounded-xl bg-white/[0.035] border border-line px-2.5 py-2">
            <div className="text-[9px] font-medium uppercase tracking-[0.14em] text-ink-dim">{rightLabel}</div>
            <div className={`text-lg font-semibold tnum leading-tight ${isFinish ? 'text-emerald-300' : 'text-ink'}`}>
              {rightValue}
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
          <span className="truncate">{metaLine}</span>
          {route.isLocked && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-accent flex-shrink-0">
              <Lock size={10} />
              закреплено
            </span>
          )}
        </div>

        {route.notes && (
          <div className="mt-2 flex items-center gap-1.5 text-[10px] text-ink-muted min-w-0">
            <StickyNote size={10} className="flex-shrink-0 text-ink-dim" />
            <span className="truncate">{route.notes}</span>
          </div>
        )}

        {hasConflict && (
          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-danger-soft border border-danger/30 px-2 py-1.5 text-[10px] font-medium text-rose-200" title={feasibilityMessage || undefined}>
            <TriangleAlert size={11} className="flex-shrink-0 text-rose-300" />
            <span className="truncate">{conflictShort}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-4 py-2 border-t border-line bg-white/[0.015] rounded-b-node">
        <span className="text-[10px] text-ink-dim">
          {isAlternative
            ? 'Альтернативный путь'
            : isDetached
              ? 'Вне маршрута · потяните порт'
              : selected ? 'Редактирование справа' : 'Открыть параметры'}
        </span>
        <ChevronRight size={12} className={`transition-transform ${selected ? 'text-accent translate-x-0.5' : 'text-ink-dim'}`} />
      </div>

      <Handle type="source" position={Position.Right} className="!top-1/2" />
    </div>
  )
}

export const CheckpointNode = memo(CheckpointNodeComponent)
