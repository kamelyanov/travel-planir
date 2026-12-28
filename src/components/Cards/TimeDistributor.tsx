import { useMemo, useState } from 'react'
import { AlarmClock, Check, Minus, Moon, PiggyBank, Plus } from 'lucide-react'
import type { CalcDirection, Route } from '../../types'
import { formatDuration, recalculateRoutes } from '../../utils/timeUtils'
import {
  buildTimeDistributor,
  getScheduleDeficitMinutes,
  previewStays,
  splitEvenly,
  type DistributorMode,
} from '../../lib/timeDistributor'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'

interface TimeDistributorProps {
  tripId: string
  routes: Route[]
  mode: DistributorMode
  /** Deficit: minutes missing. Surplus: minutes free to spend. */
  targetMinutes: number
  /** Surplus: current desired buffer before the event. */
  bufferMinutes?: number
  /** Preview dialogs can open with a proportional proposal. */
  distributeEvenlyOnMount?: boolean
  /** Conflict source: its own stay must not be used as a donor. */
  excludeRouteId?: string
  /** Enables honest post-recalculation checks and pin-aware donor caps. */
  direction?: CalcDirection
  onApplied?: () => void
}

export function TimeDistributor({
  tripId,
  routes,
  mode,
  targetMinutes,
  bufferMinutes = 0,
  distributeEvenlyOnMount = false,
  excludeRouteId,
  direction,
  onApplied,
}: TimeDistributorProps) {
  const plan = useMemo(
    () => buildTimeDistributor(routes, mode, targetMinutes, {
      excludeRouteIds: excludeRouteId ? [excludeRouteId] : undefined,
      direction,
    }),
    [routes, mode, targetMinutes, excludeRouteId, direction]
  )
  const [allocations, setAllocations] = useState<Record<string, number>>(() => (
    distributeEvenlyOnMount && plan ? splitEvenly(plan.rows, plan.targetMinutes) : {}
  ))
  const [spentOnBuffer, setSpentOnBuffer] = useState(0)
  const updateRouteStays = useTripStore((state) => state.updateRouteStays)
  const shiftTrip = useTripStore((state) => state.shiftTrip)
  const updateRoute = useTripStore((state) => state.updateRoute)
  const undo = useTripStore((state) => state.undo)
  const showToast = useModalStore((state) => state.showToast)

  const allocatedTotal = Object.values(allocations).reduce((sum, value) => sum + value, 0)
  const remaining = plan ? Math.max(0, plan.targetMinutes - allocatedTotal - spentOnBuffer) : 0
  const progress = plan ? Math.min(100, Math.round(((allocatedTotal + spentOnBuffer) / plan.targetMinutes) * 100)) : 0
  const preview = useMemo(() => (plan ? previewStays(plan, allocations) : []), [plan, allocations])
  const actualRemaining = useMemo(() => {
    if (mode !== 'deficit' || !direction || preview.length === 0) return null
    const nextRoutes = routes.map((route) => {
      const row = preview.find((item) => item.routeId === route.id)
      return row ? { ...route, stayDuration: row.to } : route
    })
    return getScheduleDeficitMinutes(recalculateRoutes(nextRoutes, direction))
  }, [mode, direction, preview, routes])
  const remainingAfterApply = actualRemaining ?? remaining

  if (!plan || plan.rows.length === 0) return null

  const setAllocation = (routeId: string, value: number) => {
    const row = plan.rows.find((item) => item.routeId === routeId)
    if (!row) return
    const clamped = Math.max(0, Math.min(value, row.availableMinutes))
    setAllocations((previous) => {
      const next = { ...previous }
      if (clamped === 0) delete next[routeId]
      else next[routeId] = clamped
      return next
    })
  }

  const handleEven = () => {
    setAllocations(splitEvenly(plan.rows, plan.targetMinutes))
    setSpentOnBuffer(0)
  }

  const handleApply = () => {
    const stays = preview.map((row) => ({ routeId: row.routeId, stayDuration: row.to }))
    if (stays.length > 0) updateRouteStays(tripId, stays)
    if (spentOnBuffer > 0) {
      const finish = routes[routes.length - 1]
      if (finish) updateRoute(tripId, finish.id, { preEventBufferMinutes: bufferMinutes + spentOnBuffer })
    }
    showToast(
      mode === 'deficit'
        ? remainingAfterApply > 0
          ? `Собрано ${formatDuration(allocatedTotal)} · осталось ${formatDuration(remainingAfterApply)}`
          : `Собрано ${formatDuration(allocatedTotal)} — маршрут пересчитан`
        : `Раздано ${formatDuration(allocatedTotal + spentOnBuffer)} — время пошло в дело`,
      { label: 'Отменить', onClick: undo },
      6000
    )
    onApplied?.()
  }

  const handleShiftLater = () => {
    shiftTrip(tripId, plan.targetMinutes)
    showToast('Отправление сдвинуто позже — можно не торопиться утром')
    onApplied?.()
  }

  const step = 5
  const title = mode === 'deficit'
    ? `Откуда возьмём ${formatDuration(plan.targetMinutes)}?`
    : `Куда денем ${formatDuration(plan.targetMinutes)}?`

  return (
    <div className="rounded-inner border border-line bg-white/[0.03] px-3 py-3">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
        {title}
      </div>
      <div className="mb-1.5 flex items-center justify-between text-[11px] text-ink-muted tnum">
        <span>{mode === 'deficit' ? 'Собрано' : 'Раздано'}: {formatDuration(allocatedTotal + spentOnBuffer)} / {formatDuration(plan.targetMinutes)}</span>
        <span className={remaining === 0 ? 'text-positive' : ''}>{remaining === 0 ? 'готово ✓' : `осталось ${formatDuration(remaining)}`}</span>
      </div>
      <div className="mb-2.5 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${remaining === 0 ? 'bg-positive' : mode === 'deficit' ? 'bg-warning' : 'bg-accent'}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="space-y-1.5">
        {plan.rows.map((row) => {
          const value = allocations[row.routeId] || 0
          const nextStay = mode === 'deficit'
            ? Math.max(20, row.currentMinutes - value)
            : row.currentMinutes + value
          return (
            <div key={row.routeId} className="flex items-center gap-2 min-w-0">
              <span className="flex-1 text-[12px] text-ink min-w-0 truncate">{row.routeName}</span>
              <span className="text-[11px] text-ink-muted tnum whitespace-nowrap">
                {formatDuration(row.currentMinutes)} → <span className={value > 0 ? (mode === 'deficit' ? 'text-amber-200' : 'text-emerald-200') : 'text-ink-muted'}>{formatDuration(nextStay)}</span>
              </span>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setAllocation(row.routeId, value - step)}
                  disabled={value === 0}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-line bg-white/[0.04] text-ink-muted hover:text-ink disabled:opacity-30 transition-colors"
                  aria-label={`Уменьшить для ${row.routeName}`}
                >
                  <Minus size={13} />
                </button>
                <span className="w-12 text-center text-[11px] font-semibold tnum text-ink">
                  {value > 0 ? `${mode === 'deficit' ? '-' : '+'}${value}` : '—'}
                </span>
                <button
                  type="button"
                  onClick={() => setAllocation(row.routeId, Math.min(
                    value + step,
                    row.availableMinutes,
                    mode === 'surplus' ? remaining : Number.POSITIVE_INFINITY
                  ))}
                  disabled={value >= row.availableMinutes || (mode === 'surplus' && remaining <= 0)}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-line bg-white/[0.04] text-ink-muted hover:text-ink disabled:opacity-30 transition-colors"
                  aria-label={`Увеличить для ${row.routeName}`}
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {mode === 'surplus' && (
        <div className="mt-2 space-y-1.5 border-t border-line pt-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex-1 text-[12px] text-ink min-w-0 truncate">Запас до события</span>
            <span className="text-[11px] text-ink-muted tnum whitespace-nowrap">
              {formatDuration(bufferMinutes)} → <span className={spentOnBuffer > 0 ? 'text-emerald-200' : ''}>{formatDuration(bufferMinutes + spentOnBuffer)}</span>
            </span>
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={() => setSpentOnBuffer((value) => Math.max(0, value - step))}
                disabled={spentOnBuffer === 0}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-line bg-white/[0.04] text-ink-muted hover:text-ink disabled:opacity-30 transition-colors"
                aria-label="Уменьшить запас до события"
              >
                <Minus size={13} />
              </button>
              <span className="w-12 text-center text-[11px] font-semibold tnum text-ink">{spentOnBuffer > 0 ? `+${spentOnBuffer}` : '—'}</span>
              <button
                type="button"
                onClick={() => setSpentOnBuffer((value) => Math.min(value + step, remaining))}
                disabled={remaining <= 0}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-line bg-white/[0.04] text-ink-muted hover:text-ink disabled:opacity-30 transition-colors"
                aria-label="Увеличить запас до события"
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={handleShiftLater}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-white/[0.04] px-2.5 py-2.5 text-[11px] font-medium text-ink hover:border-line-strong transition-colors"
          >
            <Moon size={12} />
            Выспаться — выйти позже на все {formatDuration(plan.targetMinutes)}
          </button>
        </div>
      )}

      {mode === 'deficit' && allocatedTotal > 0 && remainingAfterApply > 0 && (
        <p className="mt-2.5 rounded-lg border border-warning/25 bg-warning-soft px-2.5 py-2 text-[11px] leading-relaxed text-warning" role="status">
          После применения всё ещё будет не хватать {formatDuration(remainingAfterApply)}. Можно сохранить частичный результат или изменить раздачу вручную.
        </p>
      )}

      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={handleEven}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-white/[0.04] px-2 py-2.5 text-[11px] font-medium text-ink-muted hover:text-ink transition-colors"
        >
          <PiggyBank size={12} />
          {mode === 'deficit' ? 'Собрать пропорционально' : 'Раздать пропорционально'}
        </button>
        <button
          type="button"
          onClick={handleApply}
          disabled={allocatedTotal === 0 && spentOnBuffer === 0}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-2 py-2.5 text-[11px] font-semibold text-white hover:bg-accent-hover disabled:opacity-40 transition-colors"
        >
          <Check size={12} />
          {mode === 'deficit' ? `Применить · ${formatDuration(allocatedTotal)}` : `Раздать ${formatDuration(allocatedTotal + spentOnBuffer)}`}
        </button>
      </div>
      {mode === 'deficit' && (
        <p className="mt-1.5 flex items-center gap-1 text-[10px] text-ink-dim">
          <AlarmClock size={10} />
          Закреплённые точки не трогаем — их время под вашим контролем
        </p>
      )}
    </div>
  )
}
