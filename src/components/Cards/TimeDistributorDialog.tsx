import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Clock3, Scissors, TriangleAlert, X } from 'lucide-react'
import type { CalcDirection, Route } from '../../types'
import {
  buildTimeDistributor,
  getScheduleDeficitMinutes,
} from '../../lib/timeDistributor'
import {
  applyAcceptedLateness,
  formatDuration,
  getActualArrivalBufferMinutes,
  getTimeConflicts,
} from '../../utils/timeUtils'
import { useModalStore } from '../../store/useModalStore'
import { useTripStore } from '../../store/useTripStore'
import { TimeDistributor } from './TimeDistributor'

interface TimeDistributorDialogProps {
  tripId: string
  routes: Route[]
  direction: CalcDirection
  targetMinutes: number
  sourceRouteId: string
  sourceRouteName: string
  onClose: () => void
  onOpenEditor: () => void
}

export function TimeDistributorDialog({
  tripId,
  routes,
  direction,
  targetMinutes,
  sourceRouteId,
  sourceRouteName,
  onClose,
  onOpenEditor,
}: TimeDistributorDialogProps) {
  const [step, setStep] = useState<'choice' | 'distribute'>('choice')
  const acceptFinishLateness = useTripStore((state) => state.acceptFinishLateness)
  const undo = useTripStore((state) => state.undo)
  const showToast = useModalStore((state) => state.showToast)

  const plan = useMemo(
    () => buildTimeDistributor(routes, 'deficit', targetMinutes, {
      excludeRouteIds: [sourceRouteId],
      direction,
    }),
    [routes, targetMinutes, sourceRouteId, direction]
  )
  const finish = routes[routes.length - 1]
  const latenessMinutes = Math.max(
    0,
    -(getActualArrivalBufferMinutes(finish) ?? 0)
  )
  const acceptedPreview = useMemo(() => {
    if (!finish?.eventTime || latenessMinutes <= 0) return null
    return applyAcceptedLateness(routes, direction, Math.max(latenessMinutes, targetMinutes))
  }, [routes, direction, finish?.eventTime, latenessMinutes, targetMinutes])
  const canAccept = Boolean(
    finish?.eventTime
    && latenessMinutes > 0
    && acceptedPreview
    && getTimeConflicts(acceptedPreview).length === 0
  )
  const availableTotal = plan
    ? plan.rows.reduce((sum, row) => sum + row.availableMinutes, 0)
    : 0
  const currentDeficit = getScheduleDeficitMinutes(routes)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  const handleAccept = () => {
    const minutes = Math.max(latenessMinutes, targetMinutes)
    acceptFinishLateness(tripId, minutes)
    showToast(
      `Опоздание на ${formatDuration(minutes)} принято · событие в ${finish?.eventTime}`,
      { label: 'Отменить', onClick: undo },
      6000
    )
    onClose()
  }

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 backdrop-blur-[2px] md:items-center md:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="distributor-title"
        aria-describedby="distributor-description"
        className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[28px] border border-line-strong bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-dock md:max-w-[560px] md:rounded-card md:p-6"
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong md:hidden" aria-hidden="true" />
        <header className="mb-4 flex items-start gap-3">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            {step === 'choice' ? <TriangleAlert size={20} /> : <Clock3 size={20} />}
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="distributor-title" className="text-lg font-semibold tracking-[-0.025em] text-ink">
              {step === 'choice' ? 'Исправить конфликт' : 'Сократить пребывание в других точках'}
            </h2>
            <p id="distributor-description" className="mt-1 text-[12px] leading-relaxed text-ink-muted">
              {step === 'choice'
                ? `Маршруту не хватает ${formatDuration(currentDeficit || targetMinutes)}. Выберите честное решение — данные изменятся только после вашего действия.`
                : `Нужно освободить ${formatDuration(targetMinutes)} для точки «${sourceRouteName}». Проверьте предложение перед применением.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-button flex-shrink-0"
            aria-label="Закрыть"
            autoFocus
          >
            <X size={16} />
          </button>
        </header>

        {step === 'choice' ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleAccept}
              disabled={!canAccept}
              className="group flex w-full items-start gap-3 rounded-inner border border-line bg-surface-raised p-3.5 text-left transition-colors hover:border-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
                <Clock3 size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-ink">
                  Принять опоздание на {formatDuration(Math.max(latenessMinutes, targetMinutes))}
                </span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-muted">
                  {canAccept && finish?.eventTime
                    ? `Событие останется в ${finish.eventTime}, прибытие — позже. В сводке опоздание останется видимым.`
                    : !finish?.eventTime
                      ? 'На финише не задано время события — опоздание не к чему привязать.'
                      : 'Этот конфликт не устраняется переносом прибытия на финиш — сократите пребывание или поправьте закреплённое время вручную.'}
                </span>
              </span>
              {canAccept && <ArrowRight size={15} className="mt-1 flex-shrink-0 text-ink-dim transition-transform group-hover:translate-x-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => setStep('distribute')}
              disabled={!plan || availableTotal <= 0}
              className="group flex w-full items-start gap-3 rounded-inner border border-line bg-surface-raised p-3.5 text-left transition-colors hover:border-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Scissors size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-ink">
                  Сократить пребывание в других точках
                </span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-muted">
                  {plan && availableTotal > 0
                    ? `Доступно ${formatDuration(availableTotal)} — можно собрать ${formatDuration(Math.min(availableTotal, currentDeficit || targetMinutes))}${availableTotal < (currentDeficit || targetMinutes) ? ' и честно увидеть остаток' : ''}. Маршрут пересчитается.`
                    : 'Других остановок с доступным запасом нет: они закреплены, ночуют или уже на минимуме.'}
                </span>
              </span>
              {plan && availableTotal > 0 && <ArrowRight size={15} className="mt-1 flex-shrink-0 text-ink-dim transition-transform group-hover:translate-x-0.5" />}
            </button>

            <p className="px-1 pt-1 text-[11px] leading-relaxed text-ink-dim">
              Старт, финиш, ночёвки, закреплённые точки и текущая карточка «{sourceRouteName}» не сокращаются.
            </p>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setStep('choice')}
              className="mb-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-muted transition-colors hover:text-ink"
            >
              <ArrowLeft size={14} />
              Назад к выбору
            </button>
            {plan && plan.rows.length > 0 ? (
              <>
                <TimeDistributor
                  key={`${targetMinutes}:${plan.rows.map((row) => `${row.routeId}-${row.currentMinutes}`).join(':')}`}
                  tripId={tripId}
                  routes={routes}
                  mode="deficit"
                  targetMinutes={targetMinutes}
                  direction={direction}
                  excludeRouteId={sourceRouteId}
                  distributeEvenlyOnMount
                  onApplied={onClose}
                />
                <p className="mt-3 text-[11px] leading-relaxed text-ink-dim">
                  У остальных точек останется не меньше 20 минут. Применение пересчитывает расписание; если запаса не хватает, остаток будет показан.
                </p>
              </>
            ) : (
              <div className="rounded-inner border border-line bg-surface-raised p-4">
                <h3 className="text-sm font-semibold text-ink">Нет времени, которое можно перераспределить</h3>
                <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                  Доступные остановки уже сокращены до минимума, закреплены или отмечены как ночёвки. Примите опоздание или измените дедлайн, переезд либо пребывание вручную.
                </p>
                <button
                  type="button"
                  onClick={onOpenEditor}
                  className="ozon-btn-secondary mt-4 w-full"
                >
                  Открыть настройки точки
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </>
        )}
      </motion.section>
    </motion.div>,
    document.body
  )
}
