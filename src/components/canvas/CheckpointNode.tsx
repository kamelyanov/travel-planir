import { memo, useEffect, useRef, useState } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Check, ChevronDown, Flag, Lock, Play, Plus, Trash2, TriangleAlert, Unlink, Unlock, X } from 'lucide-react'
import { nanoid } from 'nanoid'
import { CARD_THEMES, POINT_TYPES } from '../../constants/themes'
import { useFlashOnChange } from '../../hooks/useFlashOnChange'
import { MOBILE_LONG_PRESS_CANCEL_DISTANCE, MOBILE_LONG_PRESS_MS, NODE_WIDTH } from '../../lib/canvasLayout'
import type { ChecklistItem } from '../../types'
import type { CheckpointNodeData, CheckpointNodeType } from '../../types/canvas'
import { Collapsible } from '../ui/Collapsible'
import { DurationStepper } from '../ui/DurationStepper'
import { TimeInput } from '../ui/TimeInput'
import {
  formatDuration,
  formatShortDate,
  getActualArrivalBufferMinutes,
} from '../../utils/timeUtils'

interface CheckpointCardProps {
  data: CheckpointNodeData
  selected?: boolean
  isMobileList?: boolean
}

function CheckpointCardComponent({ data, selected = false, isMobileList = false }: CheckpointCardProps) {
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
    onResolveConflict,
    onDistribute,
    onTrimSelf,
    onTimeChange,
    onStayChange,
    onNotesChange,
    onAddressChange,
    onChecklistChange,
  } = data

  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const [newChecklistItem, setNewChecklistItem] = useState('')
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
    if (!isMobile || isMobileList) return
    const target = event.target as HTMLElement
    if (target.closest('button, input, a, [role="button"], .checkpoint-drag-handle')) return
    const touch = event.touches[0]
    swipeOriginRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() }
  }

  const handleTouchEnd = (event: React.TouchEvent) => {
    const origin = swipeOriginRef.current
    swipeOriginRef.current = null
    if (isMobileList || !origin || isPressing) return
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
    if (!isMobile || isMobileList) return
    const el = dragHandleRef.current
    if (!el) return
    const preventScrollWhileDragging = (event: TouchEvent) => {
      if (isDraggingRef.current) event.preventDefault()
    }
    el.addEventListener('touchmove', preventScrollWhileDragging, { passive: false })
    return () => el.removeEventListener('touchmove', preventScrollWhileDragging)
  }, [isMobile, isMobileList])

  // Track the press/drag gesture at window level: pointermove only fires on the
  // hit-tested element, so handlers on the small title lose events when the
  // finger drifts off it, and browser scroll takeover cancels the pointer stream.
  useEffect(() => {
    if (!isMobile || isMobileList) return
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
  const arrivalDateLabel = formatShortDate(route.dates.startDate)
  const departureDateLabel = formatShortDate(route.dates.endDate || route.dates.startDate)
  const eventDateLabel = formatShortDate(route.eventDate)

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

  const checklist = route.checklist || []
  const checklistDone = checklist.filter((item) => item.done).length

  const toggleChecklistItem = (itemId: string) => {
    navigator.vibrate?.(8)
    onChecklistChange?.(route.id, checklist.map((item) => item.id === itemId ? { ...item, done: !item.done } : item))
  }

  const removeChecklistItem = (itemId: string) => {
    onChecklistChange?.(route.id, checklist.filter((item) => item.id !== itemId))
  }

  const addChecklistItem = () => {
    const label = newChecklistItem.trim()
    if (!label) return
    onChecklistChange?.(route.id, [...checklist, { id: nanoid(), label, done: false } satisfies ChecklistItem])
    setNewChecklistItem('')
  }

  const metaLine = isDetached
    ? isMobileList ? 'Точка вне маршрута' : 'Перетащите на переезд или соедините порт'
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
      className={`checkpoint-card group relative rounded-node border shadow-node transition-[border-color,box-shadow,translate] duration-200 ${
        isAlternative && !hasConflict && !selected ? 'border-amber-400/40 hover:border-amber-300/70' : borderClass
      } ${isAlternative ? 'ring-1 ring-amber-400/10' : ''}`}
      style={{
        width: isMobileList ? '100%' : isMobile ? 'min(328px, calc(100vw - 32px))' : NODE_WIDTH,
        backgroundColor: 'var(--node-surface)',
        animationDelay: `${Math.min(Math.max(index, 0), 8) * 45}ms`,
      }}
      onTouchStart={isMobileList ? undefined : handleTouchStart}
      onTouchEnd={isMobileList ? undefined : handleTouchEnd}
      title={feasibilityMessage || (hasConflict ? 'Конфликт времени: проверьте длительность пребывания или сдвиньте дедлайн' : undefined)}
    >
      {!isMobileList && (
        <Handle
          type="target"
          position={isMobile ? Position.Top : Position.Left}
          className={isMobile ? '!left-1/2' : '!top-1/2'}
        />
      )}

      <div className="px-5 pb-4 pt-4">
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
            <span className="truncate text-[11px] font-medium text-ink-muted">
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
            className={`nodrag nopan flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl transition-colors sm:h-9 sm:w-9 ${
              route.isLocked
                ? 'text-accent bg-accent-soft'
                : `text-ink-dim hover:text-ink hover:bg-white/[0.06] ${isMobile ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`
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
              className={`nodrag nopan flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-ink-dim transition-colors hover:bg-danger-soft hover:text-danger sm:h-9 sm:w-9 ${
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
              className="nodrag nopan w-full rounded-xl border border-accent bg-surface-raised px-2 py-1 text-base font-semibold text-ink outline-none"
              placeholder="Название точки..."
            />
          ) : (
            <h3
              ref={dragHandleRef}
              className={`${isMobileList ? '' : 'checkpoint-drag-handle'} truncate select-none text-[18px] font-semibold tracking-[-0.025em] text-ink transition-[color,transform] ${
                isMobileList ? 'cursor-default py-0.5' : isMobile ? `${isPressing || isDragging ? 'touch-none' : 'touch-pan-y'} cursor-grab py-0.5 ${isPressing || isDragging ? 'text-accent scale-[1.01]' : ''}` : 'cursor-text'
              }`}
              onDoubleClick={(e) => {
                if (isMobile) return
                e.stopPropagation()
                setIsEditingTitle(true)
              }}
              onPointerDown={(event) => {
                if (!isMobile || isMobileList || event.button !== 0) return
                event.stopPropagation()
                pressOriginRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
                setIsPressing(true)
                pressTimerRef.current = window.setTimeout(beginMobileDrag, MOBILE_LONG_PRESS_MS)
              }}
              onContextMenu={(event) => {
                if (isMobile && !isMobileList) event.preventDefault()
              }}
              title={isMobileList ? 'Нажмите, чтобы открыть настройки точки' : isMobile ? 'Удерживайте заголовок, чтобы переместить точку' : 'Двойной клик — переименовать'}
            >
              {title}
            </h3>
          )}
        </div>

        {!isStart && (
          <div
            className={`mt-3 flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-transparent px-3 py-2 transition-colors focus-within:border-accent hover:border-line ${isLeftFlashing ? 'animate-flash-value' : ''}`}
            style={{ backgroundColor: 'var(--node-field)' }}
          >
            <div className="text-[11px] font-medium text-ink-muted">
              {`Прибытие${arrivalDateLabel ? ` · ${arrivalDateLabel}` : ''}`}
            </div>
            <TimeInput
              value={route.dates.startTime}
              onValueChange={(value) => onTimeChange?.(route.id, 'startTime', value)}
              placeholder="--:--"
              className="nodrag nopan min-h-11 w-[5.2em] bg-transparent text-right text-[22px] font-semibold leading-tight tracking-[-0.04em] text-ink tnum focus:outline-none"
              aria-label="Время прибытия"
            />
          </div>
        )}

        {!isFinish && (
          <div className="nodrag nopan mt-2">
            <DurationStepper
              label={isStart ? 'Сборы, мин' : 'Пребывание, мин'}
              value={stayDuration}
              onChange={(value) => onStayChange?.(route.id, value)}
            />
          </div>
        )}

        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="truncate">{metaLine}</span>
          {route.isLocked && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-accent flex-shrink-0">
              <Lock size={10} />
              закреплено
            </span>
          )}
        </div>

        <Collapsible isOpen={isExpanded}>
          <div className="mt-2 space-y-2">
            <textarea
              value={route.notes || ''}
              onChange={(event) => onNotesChange?.(route.id, event.target.value)}
              placeholder="Заметки: «В 14:00 футбол», адрес, вход, платформа…"
              rows={2}
              className="nodrag nopan w-full resize-none rounded-lg border border-line px-2 py-1.5 text-[13px] leading-5 text-ink placeholder:text-ink-dim focus:outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--node-field)' }}
              aria-label="Заметки к точке"
            />
            <input
              type="text"
              value={route.destination.address || ''}
              onChange={(event) => onAddressChange?.(route.id, event.target.value)}
              placeholder="Адрес места"
              className="nodrag nopan min-h-11 w-full rounded-xl border border-line px-3 py-2 text-[13px] leading-5 text-ink placeholder:text-ink-dim focus:outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--node-field)' }}
              aria-label="Адрес места"
            />
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-ink-muted">
                  Что сделать здесь
                </span>
                {checklist.length > 0 && (
                  <span className="text-[10px] text-ink-muted tnum">{checklistDone}/{checklist.length}</span>
                )}
              </div>
              {checklist.length > 0 && (
                <div className="space-y-0.5 mb-1.5">
                  {checklist.map((item) => (
                    <div key={item.id} className="flex items-center gap-2 group/item py-0.5">
                      <button
                        type="button"
                        onClick={() => toggleChecklistItem(item.id)}
                        className={`nodrag nopan w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-colors ${
                          item.done
                            ? 'bg-accent border-accent text-white'
                            : 'border-line-strong bg-white/[0.03] hover:border-accent'
                        }`}
                        aria-label={item.done ? `Снять отметку: ${item.label}` : `Отметить: ${item.label}`}
                      >
                        {item.done && <Check size={10} className="animate-check-pop" />}
                      </button>
                      <span className={`flex-1 text-[11px] min-w-0 truncate ${item.done ? 'line-through text-ink-dim' : 'text-ink'}`}>
                        {item.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeChecklistItem(item.id)}
                        className="nodrag nopan flex h-8 w-8 items-center justify-center rounded-lg text-ink-dim opacity-100 transition-colors hover:bg-danger-soft hover:text-danger focus:opacity-100 sm:opacity-0 sm:group-hover/item:opacity-100"
                        aria-label={`Удалить: ${item.label}`}
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newChecklistItem}
                  onChange={(event) => setNewChecklistItem(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && addChecklistItem()}
                  placeholder="Новый пункт: музей, билеты…"
                  className="nodrag nopan min-h-11 min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-[13px] leading-5 text-ink placeholder:text-ink-dim focus:outline-none focus:border-accent"
                  style={{ backgroundColor: 'var(--node-field)' }}
                  aria-label="Новый пункт чек-листа точки"
                />
                <button
                  type="button"
                  onClick={addChecklistItem}
                  disabled={!newChecklistItem.trim()}
                  className="nodrag nopan flex h-11 w-11 items-center justify-center rounded-xl border border-line text-ink-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
                  aria-label="Добавить пункт"
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>
            <p className="text-[10px] text-ink-dim">
              {isMobileList ? 'Нажмите на карточку, чтобы открыть расширенные настройки.' : 'Расширенные настройки — клик по карточке, панель справа.'}
            </p>
          </div>
        </Collapsible>

        <div
          className={`mt-3 flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-transparent px-3 py-2 transition-colors focus-within:border-accent hover:border-line ${isRightFlashing ? 'animate-flash-value' : ''}`}
          style={{ backgroundColor: 'var(--node-field)' }}
        >
          <div className="text-[11px] font-medium text-ink-muted">
            {isStart
              ? `${stayDuration > 0 ? 'Сборы · выход' : 'Выход'}${departureDateLabel ? ` · ${departureDateLabel}` : ''}`
              : `${isFinish ? 'Событие' : 'Отправление'}${isFinish ? (eventDateLabel ? ` · ${eventDateLabel}` : '') : (departureDateLabel ? ` · ${departureDateLabel}` : '')}`}
          </div>
          <TimeInput
            value={isFinish ? route.eventTime : (isStart ? route.dates.endTime || route.dates.startTime : route.dates.endTime)}
            onValueChange={(value) => onTimeChange?.(route.id, isFinish ? 'eventTime' : 'endTime', value)}
            placeholder="--:--"
            className={`nodrag nopan min-h-11 w-[5.2em] bg-transparent text-right text-[22px] font-semibold leading-tight tracking-[-0.04em] tnum focus:outline-none ${isFinish ? 'text-positive' : 'text-ink'}`}
            aria-label={isFinish ? 'Время события' : isStart ? 'Время выхода' : 'Время отправления'}
          />
        </div>

        {hasConflict && (
          <div className="nodrag nopan mt-2.5 flex w-full items-center gap-1.5 rounded-lg bg-danger-soft border border-danger/50 px-2 py-1.5">
            <TriangleAlert size={11} className="flex-shrink-0 text-rose-300" />
            <span className="truncate flex-1 text-[10px] font-semibold text-rose-300">{conflictShort}</span>
            {onResolveConflict ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  onResolveConflict(route.id)
                }}
                className="flex-shrink-0 rounded-md bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-rose-500 transition-colors"
                title="Принять опоздание или сократить пребывание в других точках"
              >
                исправить
              </button>
            ) : (
              <>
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
                {(onDistribute || onOpenEditor) && (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation()
                      if (onDistribute) onDistribute(route.id)
                      else onOpenEditor?.(route.id)
                    }}
                    className="flex-shrink-0 rounded-md px-1.5 py-1 text-[10px] font-semibold text-rose-300 underline underline-offset-2 hover:bg-danger/15 transition-colors"
                    title="Предпросмотреть, у каких точек взять недостающее время"
                  >
                    распределить
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          setIsExpanded((previous) => !previous)
        }}
        className="nodrag nopan flex min-h-11 w-full items-center justify-between rounded-b-node border-t border-line px-5 py-2.5 transition-colors hover:bg-surface-raised"
        style={{ backgroundColor: 'var(--node-footer)' }}
        aria-expanded={isExpanded}
        title={isExpanded ? 'Скрыть заметки и детали' : 'Показать заметки и детали места'}
      >
        <span className="text-[11px] text-ink-muted">
          {isAlternative
            ? 'Альтернативный путь'
            : isDetached
              ? isMobileList ? 'Вне маршрута' : 'Перетащите на переезд'
              : checklist.length > 0
                ? `Заметки и детали · ${checklistDone}/${checklist.length}`
                : (route.notes || route.destination.address)
                  ? 'Заметки и детали · есть'
                  : 'Заметки и детали'}
        </span>
        <ChevronDown size={12} className={`transition-transform text-ink-dim ${isExpanded ? 'rotate-180 text-accent' : ''}`} />
      </button>

      {!isMobileList && (
        <Handle
          type="source"
          position={isMobile ? Position.Bottom : Position.Right}
          className={isMobile ? '!left-1/2' : '!top-1/2'}
        />
      )}
    </div>
  )
}

export const CheckpointCard = memo(CheckpointCardComponent)

function CheckpointNodeComponent(props: NodeProps<CheckpointNodeType>) {
  return <CheckpointCard data={props.data} selected={props.selected} />
}

export const CheckpointNode = memo(CheckpointNodeComponent)
