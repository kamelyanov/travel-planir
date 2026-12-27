import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeftRight, Flag, GitBranch, LayoutTemplate, ListPlus, MapPin, Mic, MoreHorizontal, PlayCircle, RotateCcw, X } from 'lucide-react'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { pickSuggestedFork } from '../../lib/alternatives'
import { parseTextPoints, parseVoiceCommand, type ImportedPoint } from '../../lib/textImport'
import { DOCK_DRAG_MIME, useRouteInsertion, type DockRouteKind } from '../../hooks/useRouteInsertion'
import { ContextMenu, type ContextMenuItem } from '../../components/ui/ContextMenu'
import type { Trip } from '../../types'
import { TemplatePickerDialog } from './TemplatePicker'

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

interface ActionDockProps {
  trip: Trip
  onAddRoute: (routeId: string) => void
}

const ONBOARDING_KEY = 'travel_onboarding_dismissed'

export function ActionDock({ trip, onAddRoute }: ActionDockProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [onboardingDismissed, setOnboardingDismissed] = useState(() => {
    try {
      return localStorage.getItem(ONBOARDING_KEY) === '1'
    } catch {
      return true
    }
  })
  const {
    addAlternative,
    deleteTrip,
    createDemoTrip,
    createTripFromTemplate,
    undoLastDelete,
    reverseTrip,
  } = useTripStore()
  const { showConfirm, showToast } = useModalStore()

  const { addStart, addStop, addFinish, addPoints } = useRouteInsertion(trip, onAddRoute)
  const [showListImport, setShowListImport] = useState(false)
  const [listText, setListText] = useState('')
  const [listening, setListening] = useState(false)
  const [moreMenu, setMoreMenu] = useState<{ x: number; y: number } | null>(null)
  const moreButtonRef = useRef<HTMLButtonElement>(null)
  const recognitionCtor = getRecognitionCtor()

  const openMoreMenu = () => {
    const rect = moreButtonRef.current?.getBoundingClientRect()
    if (!rect) return
    setMoreMenu({ x: rect.left, y: rect.top })
  }

  const routes = trip.routes

  const showOnboarding = !onboardingDismissed && routes.length === 1
  const dismissOnboarding = () => {
    setOnboardingDismissed(true)
    try {
      localStorage.setItem(ONBOARDING_KEY, '1')
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (!onboardingDismissed && routes.length > 1) dismissOnboarding()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes.length])

  const addAlternativePath = () => {
    const suggestion = pickSuggestedFork(routes)
    if (!suggestion) return
    const created = addAlternative(trip.id, suggestion.forkRouteId, suggestion.joinRouteId)
    const firstRoute = created?.routes[0]
    if (!created || !firstRoute) return
    onAddRoute(firstRoute.id)
    showToast(`Альтернатива «${created.name}» добавлена — перекрепите её концы на нужные карточки`)
  }

  const handleListImport = () => {
    const points = parseTextPoints(listText)
    if (points.length === 0) {
      showToast('Напишите точки списком — например: «Вокзал, 30 мин»')
      return
    }
    const createdId = addPoints(points)
    if (createdId) {
      setListText('')
      setShowListImport(false)
      showToast(`Добавлено точек: ${points.length}`)
    }
  }

  const handleVoice = () => {
    if (!recognitionCtor || listening) return
    const recognition = new recognitionCtor()
    recognition.lang = 'ru-RU'
    recognition.interimResults = false
    setListening(true)
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || ''
      const point: ImportedPoint | null = parseVoiceCommand(transcript)
      if (point) {
        const createdId = addPoints([point])
        if (createdId) showToast(`Добавлено: ${point.name}`)
      } else {
        showToast(`Не разобрал: «${transcript}» — попробуйте «добавь Кофейня, 40 минут»`)
      }
    }
    recognition.onerror = () => showToast('Голос не распознан — проверьте микрофон')
    recognition.onend = () => setListening(false)
    recognition.start()
  }

  const handleReverse = () => {
    showConfirm(
      'Развернуть маршрут?',
      'Точки выстроятся в обратном порядке: старт и финиш поменяются местами, транспортные ноги сохранятся, альтернативные пути будут удалены. Направление пересчёта останется прежним.',
      () => {
        reverseTrip(trip.id)
        showToast('Маршрут развёрнут в обратную сторону')
      }
    )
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

  const moreMenuItems: ContextMenuItem[] = [
    { label: 'Из списка', icon: <ListPlus size={13} />, onClick: () => setShowListImport(true) },
    ...(recognitionCtor
      ? [{ label: listening ? 'Голос: слушаю…' : 'Голос', icon: <Mic size={13} />, onClick: handleVoice }]
      : []),
    { label: 'Альтернатива', icon: <GitBranch size={13} />, onClick: addAlternativePath },
    { label: 'Развернуть маршрут', icon: <ArrowLeftRight size={13} />, onClick: handleReverse },
    { label: 'Шаблоны', icon: <LayoutTemplate size={13} />, onClick: () => setPickerOpen(true) },
    { label: 'Демо-маршрут', icon: <PlayCircle size={13} />, onClick: () => createDemoTrip() },
    { label: 'Сбросить маршрут', icon: <RotateCcw size={13} />, danger: true, onClick: handleReset },
  ]

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex flex-col items-center gap-2 px-3 print-hidden">
        {showOnboarding && (
          <div className="pointer-events-auto hud-pill flex items-center gap-2 px-3 py-2 animate-context-menu-in">
            <span className="text-[11px] text-ink">
              Начните с одной точки — нажмите{' '}
              <button
                type="button"
                onClick={() => {
                  dismissOnboarding()
                  addStop()
                }}
                className="font-semibold text-accent underline underline-offset-2"
              >
                «Остановка»
              </button>
            </span>
            <button
              type="button"
              onClick={dismissOnboarding}
              className="p-1 rounded-md text-ink-dim hover:text-ink"
              aria-label="Скрыть подсказку"
            >
              <X size={12} />
            </button>
          </div>
        )}
        {showListImport && (
          <div className="pointer-events-auto hud-pill flex flex-col gap-2 px-3 py-2.5 w-[min(360px,calc(100vw-24px))] animate-context-menu-in">
            <textarea
              value={listText}
              onChange={(event) => setListText(event.target.value)}
              rows={4}
              placeholder={'Вокзал, 30 мин\nКофейня, 45 мин\nМузей'}
              className="ozon-input text-xs resize-none"
              aria-label="Список точек для импорта"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleListImport}
                className="ozon-btn-primary text-xs px-3 py-1.5"
              >
                Добавить точки
              </button>
              <button
                type="button"
                onClick={() => setShowListImport(false)}
                className="ozon-btn-secondary text-xs px-3 py-1.5"
              >
                Закрыть
              </button>
            </div>
          </div>
        )}
        <div className="hud-pill pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto p-1.5">
          <DockButton icon={<PlayCircle size={15} className="text-positive" />} label="Старт" title="Добавить точку старта в начало маршрута (можно перетащить на стрелку)" kind="start" onClick={addStart} />
          <DockButton icon={<MapPin size={15} />} label="Остановка" title="Добавить остановку перед финишем (можно перетащить на стрелку)" kind="stop" onClick={addStop} />
          <DockButton icon={<Flag size={15} className="text-danger" />} label="Финиш" title="Добавить финишную точку в конец маршрута (можно перетащить на стрелку)" kind="finish" onClick={addFinish} />
          <span className="mx-0.5 h-6 w-px bg-line flex-shrink-0" aria-hidden="true" />
          <button
            ref={moreButtonRef}
            type="button"
            onClick={openMoreMenu}
            title="Ещё: импорт, альтернатива, шаблоны, демо, сброс"
            aria-label="Ещё действия"
            aria-expanded={Boolean(moreMenu)}
            className="inline-flex min-h-11 flex-shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
          >
            <MoreHorizontal size={15} />
            <span className="hidden sm:inline">Ещё</span>
          </button>
        </div>
      </div>

      {moreMenu && <ContextMenu x={moreMenu.x} y={moreMenu.y} items={moreMenuItems} onClose={() => setMoreMenu(null)} />}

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
  kind?: DockRouteKind
}

function DockButton({ icon, label, title, onClick, kind }: DockButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      draggable={Boolean(kind)}
      onDragStart={(event) => {
        if (!kind) return
        event.dataTransfer.setData(DOCK_DRAG_MIME, kind)
        event.dataTransfer.effectAllowed = 'copy'
      }}
      className={`inline-flex min-h-11 flex-shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-[background-color,color,transform] duration-200 active:scale-[0.98] ${
        kind === 'stop'
          ? 'bg-[rgb(var(--accent-solid))] text-white shadow-sm hover:brightness-105'
          : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
