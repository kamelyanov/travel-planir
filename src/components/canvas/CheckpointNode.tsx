import { memo, useEffect, useRef, useState } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { ChevronRight, Flag, Lock, Play, Trash2, TriangleAlert, Unlink, Unlock } from 'lucide-react'
import { CARD_THEMES, POINT_TYPES } from '../../constants/themes'
import { useFlashOnChange } from '../../hooks/useFlashOnChange'
import { MOBILE_LONG_PRESS_CANCEL_DISTANCE, MOBILE_LONG_PRESS_MS, NODE_WIDTH } from '../../lib/canvasLayout'
import type { CheckpointNodeType } from '../../types/canvas'
import { DurationStepper } from '../ui/DurationStepper'
import {
  formatDuration,
  getActualArrivalBufferMinutes,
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
    isMobile,
    onMobileDragStart,
    onMobileDragMove,
    onMobileDragEnd,
    onToggleLock,
    onRename,
    onDelete,
    onInsertAfter,
    onOpenEditor,
    onTrimSelf,
    onTimeChange,
    onStayChange,
    onDistanceChange,
    onNotesChange,
  } = data

  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [titleValue, setTitleValue] = useState(route.destination.name || '')
  const [isPressing, setIsPressing] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const pressTimerRef = useRef<number | null>(null)
  const pressOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null)
  const dragHandleRef = useRef<HTMLHeadingElement>(null)
  const isDraggingRef = useRef(false)
  const mobileDragMovedRef = useRef(false)
  const swipeOriginRef = useRef<{ x: number; y: number; time: number } | null>(null)

  const handleTouchStart = (event: React.TouchEvent) => {
    if (!isMobile) return
    const target = event.target as HTMLElement
    if (target.closest('button, input, a, [role="button"], .checkpoint-drag-handle')) return
    const touch = event.touches[0]
    swipeOriginRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() }
  }

  const handleTouchEnd = (event: React.TouchEvent) => {
    const origin = swipeOriginRef.current
    swipeOriginRef.current = null
    if (!origin || isPressing) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - origin.x
    const dy = touch.clientY - origin.y
    if (Math.abs(dx) < 72 || Math.abs(dy) > 32 || Date.now() - origin.time > 350) return
    if (dx < 0 && onDelete) {
      navigator.vibrate?.(12)
      onDelete(route.id)
    } else if (dx > 0 && onInsertAfter) {
      navigator.vibrate?.(12)
      onInsertAfter(route.id)
    }
  }

  useEffect(() => {
    setTitleValue(route.destination.name || '')
  }, [route.destination.name])

  useEffect(() => {
    if (isEditingTitle && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditingTitle])

  useEffect(() => () => {
    if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current)
  }, [])

  const finishMobileDrag = (moved = mobileDragMovedRef.current) => {
    if (!isDraggingRef.current) return
    isDraggingRef.current = false
    setIsDragging(false)
    onMobileDragEnd?.(route.id, moved)
  }

  const cancelLongPress = () => {
    if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current)
    pressTimerRef.current = null
    setIsPressing(false)
    finishMobileDrag()
    pressOriginRef.current = null
    mobileDragMovedRef.current = false
  }

  const beginMobileDrag = () => {
    const origin = pressOriginRef.current
    if (!origin || isDraggingRef.current) return
    pressTimerRef.current = null
    setIsPressing(false)
    isDraggingRef.current = true
    mobileDragMovedRef.current = false
    setIsDragging(true)
    try {
      dragHandleRef.current?.setPointerCapture(origin.pointerId)
    } catch {
      // pointer may already be released; window-level move handlers still work
    }
    callbacksRef.current.onMobileDragStart?.(route.id)
    navigator.vibrate?.(18)
  }

  const callbacksRef = useRef({ onMobileDragStart, onMobileDragMove, onMobileDragEnd })
  callbacksRef.current = { onMobileDragStart, onMobileDragMove, onMobileDragEnd }

  useEffect(() => {
    if (!isMobile) return
    const el = dragHandleRef.current
    if (!el) return
    const preventScrollWhileDragging = (event: TouchEvent) => {
      if (isDraggingRef.current) event.preventDefault()
    }
    el.addEventListener('touchmove', preventScrollWhileDragging, { passive: false })
    return () => el.removeEventListener('touchmove', preventScrollWhileDragging)
  }, [isMobile])

  // Track the press/drag gesture at window level: pointermove only fires on the
  // hit-tested element, so handlers on the small title lose events when the
  // finger drifts off it, and browser scroll takeover cancels the pointer stream.
  useEffect(() => {
    if (!isMobile) return
    const handleMove = (event: PointerEvent) => {
      const origin = pressOriginRef.current
      if (!origin || event.pointerId !== origin.pointerId) return
      const movement = Math.hypot(event.clientX - origin.x, event.clientY - origin.y)
      if (isDraggingRef.current) {
        event.preventDefault()
        mobileDragMovedRef.current = mobileDragMovedRef.current || movement > MOBILE_LONG_PRESS_CANCEL_DISTANCE
        callbacksRef.current.onMobileDragMove?.(route.id, event.clientX - origin.x, event.clientY - origin.y)
        return
      }
      if (pressTimerRef.current !== null && movement > MOBILE_LONG_PRESS_CANCEL_DISTANCE) cancelLongPress()
    }
    const handleEnd = () => cancelLongPress()
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleEnd)
    window.addEventListener('pointercancel', handleEnd)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleEnd)
      window.removeEventListener('pointercancel', handleEnd)
    }
  })

  const isStart = !isDetached && route.pointType === POINT_TYPES.start
  const isFinish = !isDetached && route.pointType === POINT_TYPES.finish
  const themeConfig = CARD_THEMES[route.colorTheme || 'white'] || CARD_THEMES.white
  const stayDuration = route.stayDuration || 0
  const kindLabel = route.isOvernight
    ? 'Ночёвка'
    : isAlternative
    ? `Альтернатива · ${alternativeName || 'вариант'}`
    : isDetached ? 'Вне маршрута'
      : isStart ? 'Старт' : isFinish ? 'Финиш' : isFirst ? 'Первая точка' : isLast ? 'Последняя точка' : 'Остановка'
  const title = route.destination.name || (isStart ? 'Точка отправления' : isFinish ? 'Пункт назначения' : 'Новая точка')
  const actualBuffer = isFinish ? getActualArrivalBufferMinutes(route) : null

  const isLeftFlashing = useFlashOnChange(route.dates.startTime)
  const isRightFlashing = useFlashOnChange(isFinish ? route.eventTime : route.dates.endTime)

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
    ? 'Перетащите на переезд или соедините порт'
    : route.isOvernight
      ? 'Ночь — выход в 09:00 следующего дня'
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
      className={`checkpoint-card group relative rounded-node border backdrop-blur-xl shadow-node transition-[border-color,box-shadow,translate] duration-300 ${
        isAlternative && !hasConflict && !selected ? 'border-amber-400/40 hover:border-amber-300/70' : borderClass
      } ${isAlternative ? 'ring-1 ring-amber-400/10' : ''}`}
      style={{
        width: isMobile ? 'min(328px, calc(100vw - 32px))' : NODE_WIDTH,
        backgroundColor: 'var(--node-surface)',
        animationDelay: `${Math.min(Math.max(index, 0), 8) * 45}ms`,
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      title={feasibilityMessage || (hasConflict ? 'Конфликт времени: проверьте длительность пребывания или сдвиньте дедлайн' : isMobile ? 'Свайп влево — удалить, вправо — добавить точку после' : undefined)}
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

      <Handle
        type="target"
        position={isMobile ? Position.Top : Position.Left}
        className={isMobile ? '!left-1/2' : '!top-1/2'}
      />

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
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(route.id)
              }}
              className={`nodrag nopan p-1.5 rounded-lg transition-all flex-shrink-0 text-ink-dim hover:text-rose-300 hover:bg-rose-500/10 ${
                isMobile ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
              title="Удалить точку"
              aria-label="Удалить точку"
            >
              <Trash2 size={12} />
            </button>
          )}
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
              ref={dragHandleRef}
              className={`checkpoint-drag-handle text-[15px] font-medium text-ink truncate select-none transition-[color,transform] ${
                isMobile ? `${isPressing || isDragging ? 'touch-none' : 'touch-pan-y'} cursor-grab py-0.5 ${isPressing || isDragging ? 'text-accent scale-[1.01]' : ''}` : 'cursor-text'
              }`}
              onDoubleClick={(e) => {
                if (isMobile) return
                e.stopPropagation()
                setIsEditingTitle(true)
              }}
              onPointerDown={(event) => {
                if (!isMobile || event.button !== 0) return
                event.stopPropagation()
                pressOriginRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
                setIsPressing(true)
                pressTimerRef.current = window.setTimeout(beginMobileDrag, MOBILE_LONG_PRESS_MS)
              }}
              onContextMenu={(event) => {
                if (isMobile) event.preventDefault()
              }}
              title={isMobile ? 'Удерживайте заголовок, чтобы переместить точку' : 'Двойной клик — переименовать'}
            >
              {title}
            </h3>
          )}
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {isStart ? (
            <div
              className={`col-span-2 rounded-xl border border-line px-2.5 py-2 ${isRightFlashing ? 'animate-flash-value' : ''}`}
              style={{ backgroundColor: 'var(--node-field)' }}
            >
              <div className="text-[9px] font-medium uppercase tracking-[0.14em] text-ink-dim">
                {stayDuration > 0 ? 'Сборы · выход' : 'Выход'}
              </div>
              <input
                type="time"
                value={route.dates.endTime || route.dates.startTime}
                onChange={(event) => onTimeChange?.(route.id, 'endTime', event.target.value)}
                className="nodrag nopan w-full bg-transparent text-lg font-semibold tnum leading-tight text-ink focus:outline-none"
                aria-label="Время выхода"
              />
            </div>
          ) : (
            <>
              <div
                className={`rounded-xl border border-line px-2.5 py-2 ${isLeftFlashing ? 'animate-flash-value' : ''}`}
                style={{ backgroundColor: 'var(--node-field)' }}
              >
                <div className="text-[9px] font-medium uppercase tracking-[0.14em] text-ink-dim">Прибытие</div>
                <input
                  type="time"
                  value={route.dates.startTime}
                  onChange={(event) => onTimeChange?.(route.id, 'startTime', event.target.value)}
                  className="nodrag nopan w-full bg-transparent text-lg font-semibold tnum leading-tight text-ink focus:outline-none"
                  aria-label="Время прибытия"
                />
              </div>
              <div
                className={`rounded-xl border border-line px-2.5 py-2 ${isRightFlashing ? 'animate-flash-value' : ''}`}
                style={{ backgroundColor: 'var(--node-field)' }}
              >
                <div className="text-[9px] font-medium uppercase tracking-[0.14em] text-ink-dim">
                  {isFinish ? 'Событие' : 'Отправление'}
                </div>
                <input
                  type="time"
                  value={isFinish ? route.eventTime : route.dates.endTime}
                  onChange={(event) => onTimeChange?.(route.id, isFinish ? 'eventTime' : 'endTime', event.target.value)}
                  className={`nodrag nopan w-full bg-transparent text-lg font-semibold tnum leading-tight focus:outline-none ${isFinish ? 'text-emerald-300' : 'text-ink'}`}
                  aria-label={isFinish ? 'Время события' : 'Время отправления'}
                />
              </div>
            </>
          )}
        </div>

        {!isFinish && (
          <div className="mt-2 flex items-start gap-2">
            <div className="nodrag nopan min-w-0 flex-1">
              <DurationStepper
                label={isStart ? 'Сборы, мин' : 'Пребывание, мин'}
                value={stayDuration}
                onChange={(value) => onStayChange?.(route.id, value)}
              />
            </div>
            {!isDetached && !isLast && (
              <div className="w-24 flex-shrink-0">
                <label className="ozon-label">км до след.</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={route.distanceKm ?? ''}
                  placeholder="—"
                  onChange={(event) => onDistanceChange?.(route.id, event.target.value === '' ? null : Number(event.target.value))}
                  className="nodrag nopan ozon-input tnum"
                  aria-label="Расстояние до следующей точки в километрах"
                />
              </div>
            )}
          </div>
        )}

        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
          <span className="truncate">{metaLine}</span>
          {route.isLocked && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-accent flex-shrink-0">
              <Lock size={10} />
              закреплено
            </span>
          )}
        </div>

        <div className="mt-2">
          <textarea
            value={route.notes || ''}
            onChange={(event) => onNotesChange?.(route.id, event.target.value)}
            placeholder="Комментарий: адрес, вход, платформа…"
            rows={1}
            className="nodrag nopan w-full resize-none rounded-lg border border-line px-2 py-1.5 text-[11px] text-ink placeholder:text-ink-dim focus:outline-none focus:border-accent"
            style={{ backgroundColor: 'var(--node-field)' }}
            aria-label="Комментарий к точке"
          />
        </div>

        {hasConflict && (
          <div className="nodrag nopan mt-2.5 flex w-full items-center gap-1.5 rounded-lg bg-danger-soft border border-danger/50 px-2 py-1.5">
            <TriangleAlert size={11} className="flex-shrink-0 text-rose-300" />
            <span className="truncate flex-1 text-[10px] font-semibold text-rose-300">{conflictShort}</span>
            {onTrimSelf && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  onTrimSelf(route.id)
                }}
                className="flex-shrink-0 rounded-md bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-rose-500 transition-colors"
                title="Урезать пребывание в этой точке до максимально возможного"
              >
                исправить
              </button>
            )}
            {onOpenEditor && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  onOpenEditor(route.id)
                }}
                className="flex-shrink-0 rounded-md px-1.5 py-1 text-[10px] font-semibold text-rose-300 underline underline-offset-2 hover:bg-danger/15 transition-colors"
                title="Выбрать, у каких точек взять недостающее время"
              >
                распределить
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-4 py-2 border-t border-line rounded-b-node" style={{ backgroundColor: 'var(--node-footer)' }}>
        <span className="text-[10px] text-ink-dim">
          {isAlternative
            ? 'Альтернативный путь'
            : isDetached
              ? 'Перетащите на переезд'
              : isMobile ? 'Редактируется прямо в карточке' : selected ? 'Ещё параметры справа' : 'Клик — параметры справа'}
        </span>
        <ChevronRight size={12} className={`transition-transform ${selected ? 'text-accent translate-x-0.5' : 'text-ink-dim'}`} />
      </div>

      <Handle
        type="source"
        position={isMobile ? Position.Bottom : Position.Right}
        className={isMobile ? '!left-1/2' : '!top-1/2'}
      />
    </div>
  )
}

export const CheckpointNode = memo(CheckpointNodeComponent)
