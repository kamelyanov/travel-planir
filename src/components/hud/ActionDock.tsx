import { useState, type ReactNode } from 'react'
import { Flag, GitBranch, LayoutTemplate, MapPin, PlayCircle, RotateCcw } from 'lucide-react'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { POINT_TYPES } from '../../constants/themes'
import { pickSuggestedFork } from '../../lib/alternatives'
import type { Trip } from '../../types'
import { ModeSwitch } from './ModeSwitch'
import { TemplatePickerDialog } from './TemplatePicker'

interface ActionDockProps {
  trip: Trip
  onAddRoute: (routeId: string) => void
}

export function ActionDock({ trip, onAddRoute }: ActionDockProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const {
    addRoute,
    addAlternative,
    setPointType,
    deleteTrip,
    createDemoTrip,
    createTripFromTemplate,
    setTripDirection,
    undoLastDelete,
  } = useTripStore()
  const { showConfirm, showToast } = useModalStore()

  const direction = trip.calcDirection || 'forward'
  const routes = trip.routes

  const addStart = () => {
    const created = addRoute(trip.id, { destination: { name: '' } }, routes[0]?.id ?? null, 'before')
    if (!created) return
    setPointType(trip.id, created.id, POINT_TYPES.start)
    onAddRoute(created.id)
  }

  const addFinish = () => {
    const created = addRoute(trip.id, { destination: { name: '' } })
    if (!created) return
    setPointType(trip.id, created.id, POINT_TYPES.finish)
    onAddRoute(created.id)
  }

  const addStop = () => {
    const lastRoute = routes[routes.length - 1]
    const insertsBeforeFinish = lastRoute?.pointType === POINT_TYPES.finish
    const created = insertsBeforeFinish
      ? addRoute(trip.id, { destination: { name: '' } }, lastRoute.id, 'before')
      : addRoute(trip.id, { destination: { name: '' } })
    if (!created) return
    if (!insertsBeforeFinish) setPointType(trip.id, created.id, POINT_TYPES.finish)
    onAddRoute(created.id)
  }

  const addAlternativePath = () => {
    const suggestion = pickSuggestedFork(routes)
    if (!suggestion) return
    const created = addAlternative(trip.id, suggestion.forkRouteId, suggestion.joinRouteId)
    const firstRoute = created?.routes[0]
    if (!created || !firstRoute) return
    onAddRoute(firstRoute.id)
    showToast(`Альтернатива «${created.name}» добавлена — перекрепите её концы на нужные карточки`)
  }

  const handleReset = () => {
    showConfirm(
      'Сбросить маршрут?',
      'Все точки маршрута будут удалены. После сброса можно нажать «Отменить» в уведомлении.',
      () => {
        deleteTrip(trip.id)
        showToast('Маршрут удалён', { label: 'Отменить', onClick: undoLastDelete }, 6000)
      }
    )
  }

  const handleSelectTemplate = (templateId: string) => {
    createTripFromTemplate(templateId)
    setPickerOpen(false)
  }

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex flex-col items-center gap-2 px-3 print-hidden">
        <ModeSwitch
          direction={direction}
          onChange={(nextDirection) => setTripDirection(trip.id, nextDirection)}
          className="pointer-events-auto"
        />
        <div className="hud-pill pointer-events-auto flex items-center gap-0.5 p-1.5 max-w-full overflow-x-auto">
          <DockButton icon={<PlayCircle size={15} className="text-positive" />} label="Старт" title="Добавить точку старта в начало маршрута" onClick={addStart} />
          <DockButton icon={<MapPin size={15} />} label="Остановка" title="Добавить остановку перед финишем" onClick={addStop} />
          <DockButton icon={<Flag size={14} className="text-rose-300" />} label="Финиш" title="Добавить финишную точку в конец маршрута" onClick={addFinish} />
          <DockButton
            icon={<GitBranch size={14} className="text-amber-300" />}
            label="Альтернатива"
            title="Добавить альтернативный путь к самому длинному переезду"
            onClick={addAlternativePath}
          />
          <span className="mx-0.5 h-6 w-px bg-line flex-shrink-0" aria-hidden="true" />
          <DockButton icon={<LayoutTemplate size={15} />} label="Шаблоны" title="Создать поездку из шаблона" onClick={() => setPickerOpen(true)} />
          <DockButton icon={<PlayCircle size={15} />} label="Демо" title="Открыть демо-маршрут со всеми возможностями" onClick={() => createDemoTrip()} />
          <span className="mx-0.5 h-6 w-px bg-line flex-shrink-0" aria-hidden="true" />
          <DockButton icon={<RotateCcw size={14} className="text-rose-300" />} label="Сброс" title="Сбросить маршрут" onClick={handleReset} />
        </div>
      </div>

      <TemplatePickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelectTemplate={handleSelectTemplate}
        onCreateBlank={() => {
          useTripStore.getState().createTrip()
          setPickerOpen(false)
        }}
      />
    </>
  )
}

interface DockButtonProps {
  icon: ReactNode
  label: string
  title: string
  onClick: () => void
}

function DockButton({ icon, label, title, onClick }: DockButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-medium text-ink-muted hover:text-ink hover:bg-white/[0.07] transition-colors whitespace-nowrap flex-shrink-0"
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}
