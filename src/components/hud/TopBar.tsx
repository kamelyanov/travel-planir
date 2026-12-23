import { useRef, useState } from 'react'
import { format } from 'date-fns'
import {
  Check,
  ChevronDown,
  Copy,
  ListChecks,
  MoreHorizontal,
  PanelRight,
  Plane,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { useClickOutside } from '../../hooks/useClickOutside'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { getTripDisplayTitle } from '../../lib/tripFactory'
import { getTripSummary } from '../../utils/timeUtils'
import type { Trip } from '../../types'
import type { ColorThemeId } from '../../data/colorThemes'
import { TemplatePickerDialog } from './TemplatePicker'
import { ThemeSwitcher } from './ThemeSwitcher'

function pluralPoints(count: number): string {
  if (count === 1) return 'точка'
  if (count > 1 && count < 5) return 'точки'
  return 'точек'
}

interface TopBarProps {
  trip: Trip | null
  conflictsCount: number
  summaryOpen: boolean
  checklistOpen: boolean
  checklistRelevant: boolean
  checklistDone: number
  checklistTotal: number
  themeId: ColorThemeId
  onThemeChange: (themeId: ColorThemeId) => void
  onToggleSummary: () => void
  onToggleChecklist: () => void
}

export function TopBar({
  trip,
  conflictsCount,
  summaryOpen,
  checklistOpen,
  checklistRelevant,
  checklistDone,
  checklistTotal,
  themeId,
  onThemeChange,
  onToggleSummary,
  onToggleChecklist,
}: TopBarProps) {
  const [tripsOpen, setTripsOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const tripsRef = useRef<HTMLDivElement>(null)
  const moreRef = useRef<HTMLDivElement>(null)

  const {
    trips,
    activeTripId,
    lastSavedAt,
    setActiveTrip,
    duplicateTrip,
    deleteTrip,
    createTrip,
    createTripFromTemplate,
    updateTripTitle,
    undoLastDelete,
    clearAll,
  } = useTripStore()
  const { showConfirm, showToast } = useModalStore()

  useClickOutside(tripsRef, () => setTripsOpen(false), tripsOpen)
  useClickOutside(moreRef, () => setMoreOpen(false), moreOpen)

  const handleDeleteTrip = (tripId: string) => {
    showConfirm(
      'Удалить поездку?',
      'Все точки маршрута будут удалены. После удаления можно нажать «Отменить» в уведомлении.',
      () => {
        deleteTrip(tripId)
        showToast('Поездка удалена', { label: 'Отменить', onClick: undoLastDelete }, 6000)
      }
    )
    setTripsOpen(false)
  }

  const handleClearAll = () => {
    setMoreOpen(false)
    showConfirm(
      'Удалить все данные?',
      'Все поездки и настройки будут удалены из браузера. Это действие нельзя отменить.',
      clearAll
    )
  }

  return (
    <>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start justify-between gap-2 p-3 print-hidden">
        <div className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-2xl border border-line bg-surface-glass px-2 py-1.5 shadow-dock backdrop-blur-2xl">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-accent-glow">
            <Plane size={15} />
          </div>

          <div className="relative" ref={tripsRef}>
            <button
              type="button"
              onClick={() => setTripsOpen((value) => !value)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-ink-muted hover:bg-white/[0.06] hover:text-ink transition-colors"
              aria-expanded={tripsOpen}
              aria-haspopup="menu"
              title="Переключить поездку"
            >
              Поездки
              {trips.length > 0 && <span className="tnum text-ink-dim">· {trips.length}</span>}
              <ChevronDown size={12} className={`transition-transform ${tripsOpen ? 'rotate-180' : ''}`} />
            </button>

            {tripsOpen && (
              <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-card border border-line-strong bg-surface/95 p-2 shadow-dock backdrop-blur-2xl animate-sheet-up" role="menu">
                <div className="max-h-64 space-y-0.5 overflow-y-auto">
                  {trips.map((item) => {
                    const isActive = item.id === activeTripId
                    const summary = getTripSummary(item)
                    return (
                      <div
                        key={item.id}
                        className={`group flex items-center gap-1 rounded-inner border px-2 py-1.5 transition-colors ${
                          isActive
                            ? 'border-accent/40 bg-accent-soft'
                            : 'border-transparent hover:border-line hover:bg-white/[0.04]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTrip(item.id)
                            setTripsOpen(false)
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <span className="block truncate text-xs font-medium text-ink">
                            {item.title || getTripDisplayTitle({ ...item, title: '' })}
                          </span>
                          <span className="mt-0.5 block truncate text-[10px] text-ink-dim tnum">
                            {item.routes.length} {pluralPoints(item.routes.length)}
                            {summary.hasSchedule && ` · ${summary.leaveTime} → ${summary.endTime}`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateTrip(item.id)}
                          className="rounded-md p-1.5 text-ink-dim opacity-0 transition-all hover:bg-white/[0.08] hover:text-accent group-hover:opacity-100 focus:opacity-100"
                          title="Дублировать поездку"
                          aria-label="Дублировать поездку"
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTrip(item.id)}
                          className="rounded-md p-1.5 text-ink-dim opacity-0 transition-all hover:bg-danger-soft hover:text-rose-300 group-hover:opacity-100 focus:opacity-100"
                          title="Удалить поездку"
                          aria-label="Удалить поездку"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )
                  })}
                  {trips.length === 0 && (
                    <p className="px-2 py-3 text-center text-[11px] text-ink-dim">Пока нет поездок</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTripsOpen(false)
                    setPickerOpen(true)
                  }}
                  className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-inner border border-dashed border-line-strong py-2 text-[11px] font-medium text-ink-muted hover:border-line-accent hover:text-accent transition-colors"
                >
                  <Plus size={13} />
                  Новая поездка
                </button>
              </div>
            )}
          </div>

          {trip && (
            <>
              <span className="hidden text-ink-dim sm:inline" aria-hidden="true">/</span>
              <input
                type="text"
                value={trip.title || getTripDisplayTitle({ ...trip, title: '' })}
                onChange={(event) => updateTripTitle(trip.id, event.target.value)}
                className="w-[min(36vw,180px)] min-w-0 truncate rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-xs font-semibold text-ink outline-none transition-colors placeholder:text-ink-dim hover:border-line focus:border-accent focus:bg-surface-raised sm:w-56"
                placeholder="Название поездки..."
                aria-label="Название поездки"
              />
              {lastSavedAt && (
                <span className="hidden items-center gap-1 whitespace-nowrap pr-1 text-[10px] text-positive tnum md:inline-flex" role="status">
                  <Check size={11} />
                  Сохранено · {format(lastSavedAt, 'HH:mm')}
                </span>
              )}
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-line bg-surface-glass p-1.5 shadow-dock backdrop-blur-2xl">
          {trip && (
            <>
              <button
                type="button"
                onClick={onToggleSummary}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-medium transition-colors ${
                  summaryOpen
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:bg-white/[0.06] hover:text-ink'
                }`}
                aria-pressed={summaryOpen}
                title="Сводка маршрута"
              >
                <PanelRight size={14} />
                <span className="hidden sm:inline">Сводка</span>
                {conflictsCount > 0 && (
                  <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tnum ${
                    summaryOpen ? 'bg-white/20 text-white' : 'bg-warning-soft text-amber-200'
                  }`}>
                    <TriangleAlert size={10} />
                    {conflictsCount}
                  </span>
                )}
              </button>

              {checklistRelevant && (
                <button
                  type="button"
                  onClick={onToggleChecklist}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-medium transition-colors ${
                    checklistOpen
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-ink-muted hover:bg-white/[0.06] hover:text-ink'
                  }`}
                  aria-pressed={checklistOpen}
                  title="Чек-лист перед выходом"
                >
                  <ListChecks size={14} />
                  <span className="hidden lg:inline">Чек-лист</span>
                  {checklistTotal > 0 && (
                    <span className="tnum text-[10px] opacity-75">{checklistDone}/{checklistTotal}</span>
                  )}
                </button>
              )}
            </>
          )}

          <ThemeSwitcher themeId={themeId} onChange={onThemeChange} />

          <div className="relative" ref={moreRef}>
            <button
              type="button"
              onClick={() => setMoreOpen((value) => !value)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-white/[0.06] hover:text-ink transition-colors"
              title="Меню"
              aria-label="Меню"
              aria-expanded={moreOpen}
            >
              <MoreHorizontal size={16} />
            </button>
            {moreOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-card border border-line-strong bg-surface/95 p-1.5 shadow-dock backdrop-blur-2xl animate-sheet-up" role="menu">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false)
                    setPickerOpen(true)
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink-muted hover:bg-white/[0.06] hover:text-ink transition-colors"
                >
                  <Plus size={13} />
                  Новая поездка из шаблона
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-300 hover:bg-danger-soft transition-colors"
                >
                  <Trash2 size={13} />
                  Сбросить данные
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <TemplatePickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelectTemplate={(templateId) => {
          createTripFromTemplate(templateId)
          setPickerOpen(false)
        }}
        onCreateBlank={() => {
          createTrip()
          setPickerOpen(false)
        }}
      />
    </>
  )
}
