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
      <header className="fixed inset-x-0 top-0 z-40 h-16 border-b border-line bg-surface-glass px-3 shadow-sm backdrop-blur-2xl sm:px-5 print-hidden">
        <div className="mx-auto flex h-full max-w-[1800px] items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
            <div className="brand-mark flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" aria-label="Travel Planner">
              <Plane size={17} strokeWidth={2.2} />
            </div>
            {!trip && <span className="hidden font-display text-sm font-semibold tracking-[-0.02em] text-ink sm:inline">Travel Planner</span>}

            <div className="relative flex-shrink-0" ref={tripsRef}>
              <button
                type="button"
                onClick={() => setTripsOpen((value) => !value)}
                className="topbar-button px-2 sm:px-3"
                aria-expanded={tripsOpen}
                aria-haspopup="menu"
                title="Переключить поездку"
              >
                <span className="hidden sm:inline">Поездки</span>
                {trips.length > 0 && <span className="text-ink-dim tnum">{trips.length}</span>}
                <ChevronDown size={13} className={`transition-transform ${tripsOpen ? 'rotate-180' : ''}`} />
              </button>

              {tripsOpen && (
                <div className="absolute left-0 top-full z-50 mt-2 w-[min(320px,calc(100vw-24px))] rounded-[20px] border border-line bg-surface p-2 shadow-dock animate-context-menu-in" role="menu">
                  <div className="mb-1 px-2.5 pb-1 pt-1.5 panel-kicker">Ваши маршруты</div>
                  <div className="max-h-64 space-y-0.5 overflow-y-auto">
                    {trips.map((item) => {
                      const isActive = item.id === activeTripId
                      const summary = getTripSummary(item)
                      return (
                        <div key={item.id} className={`group flex items-center gap-1 rounded-xl border px-2 py-1.5 transition-colors ${isActive ? 'border-accent/30 bg-accent-soft' : 'border-transparent hover:bg-surface-raised'}`}>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTrip(item.id)
                              setTripsOpen(false)
                            }}
                            className="min-h-11 min-w-0 flex-1 text-left"
                          >
                            <span className="block truncate text-sm font-medium text-ink">{item.title || getTripDisplayTitle({ ...item, title: '' })}</span>
                            <span className="mt-0.5 block truncate text-[11px] text-ink-muted tnum">
                              {item.routes.length} {pluralPoints(item.routes.length)}
                              {summary.hasSchedule && ` · ${summary.leaveTime} → ${summary.endTime}`}
                            </span>
                          </button>
                          <button type="button" onClick={() => duplicateTrip(item.id)} className="icon-button h-9 w-9 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100" title="Дублировать поездку" aria-label="Дублировать поездку">
                            <Copy size={14} />
                          </button>
                          <button type="button" onClick={() => handleDeleteTrip(item.id)} className="icon-button h-9 w-9 opacity-100 hover:bg-danger-soft hover:text-danger sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100" title="Удалить поездку" aria-label="Удалить поездку">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )
                    })}
                    {trips.length === 0 && <p className="px-3 py-5 text-center text-xs text-ink-muted">Пока нет поездок</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTripsOpen(false)
                      setPickerOpen(true)
                    }}
                    className="mt-1.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-xs font-medium text-ink-muted transition-colors hover:border-accent hover:text-accent"
                  >
                    <Plus size={14} />
                    Новая поездка
                  </button>
                </div>
              )}
            </div>

            {trip && (
              <>
                <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
                <input
                  type="text"
                  value={trip.title || getTripDisplayTitle({ ...trip, title: '' })}
                  onChange={(event) => updateTripTitle(trip.id, event.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 py-2 text-xs font-semibold text-ink outline-none transition-colors placeholder:text-ink-dim hover:border-line focus:border-accent focus:bg-surface-raised sm:max-w-64 sm:text-sm"
                  placeholder="Название поездки"
                  aria-label="Название поездки"
                />
                {lastSavedAt && (
                  <span className="hidden items-center gap-1.5 whitespace-nowrap text-[11px] text-ink-muted tnum xl:inline-flex" role="status">
                    <Check size={13} className="text-positive" />
                    Сохранено · {format(lastSavedAt, 'HH:mm')}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex flex-shrink-0 items-center gap-0.5 sm:gap-1">
            {trip && (
              <>
                <button type="button" onClick={onToggleSummary} className="topbar-button px-2.5 sm:px-3" data-active={summaryOpen} aria-pressed={summaryOpen} title="Сводка маршрута">
                  <PanelRight size={16} />
                  <span className="hidden md:inline">Сводка</span>
                  {conflictsCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-1.5 py-0.5 text-[10px] font-semibold text-warning tnum">
                      <TriangleAlert size={10} />
                      {conflictsCount}
                    </span>
                  )}
                </button>

                {checklistRelevant && (
                  <button type="button" onClick={onToggleChecklist} className="topbar-button px-2.5 sm:px-3" data-active={checklistOpen} aria-pressed={checklistOpen} title="Чек-лист перед выходом">
                    <ListChecks size={16} />
                    <span className="hidden lg:inline">Чек-лист</span>
                    {checklistTotal > 0 && <span className="text-[10px] text-ink-dim tnum">{checklistDone}/{checklistTotal}</span>}
                  </button>
                )}
              </>
            )}

            <ThemeSwitcher themeId={themeId} onChange={onThemeChange} />

            <div className="relative" ref={moreRef}>
              <button type="button" onClick={() => setMoreOpen((value) => !value)} className="icon-button" title="Меню" aria-label="Меню" aria-expanded={moreOpen}>
                <MoreHorizontal size={18} />
              </button>
              {moreOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-[20px] border border-line bg-surface p-2 shadow-dock animate-context-menu-in" role="menu">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false)
                      setPickerOpen(true)
                    }}
                    className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-xs font-medium text-ink-muted transition-colors hover:bg-surface-raised hover:text-ink"
                  >
                    <Plus size={15} />
                    Новая поездка из шаблона
                  </button>
                  <div className="mx-2 my-1 h-px bg-line" />
                  <button type="button" onClick={handleClearAll} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-xs font-medium text-danger transition-colors hover:bg-danger-soft">
                    <Trash2 size={15} />
                    Сбросить данные
                  </button>
                </div>
              )}
            </div>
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
