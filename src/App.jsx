import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import { Check, MoreHorizontal, Plane, Trash2 } from 'lucide-react'
import { useTripStore } from './store/useTripStore'
import { useModalStore } from './store/useModalStore'
import { TripHeader } from './components/Trip/TripHeader'
import { TripSummaryCard } from './components/Trip/TripSummaryCard'
import { TimelineView } from './components/Trip/TimelineView'
import { NowPanel } from './components/Trip/NowPanel'
import { ChecklistCard } from './components/Trip/ChecklistCard'
import { CalculationModeSwitch } from './components/Trip/CalculationModeSwitch'
import { ModalDialog } from './components/ui/ModalDialog'
import { Toast } from './components/ui/Toast'
import { POINT_TYPES } from './constants/themes'

function isChecklistRelevant(trip) {
  if ((trip.checklist || []).length > 0) return true
  const startRoute = trip.routes.find((route) => route.pointType === POINT_TYPES.start) || trip.routes[0]
  const startDate = startRoute?.dates?.startDate
  if (!startDate) return false
  const twoDaysFromNow = Date.now() + 48 * 60 * 60 * 1000
  const start = new Date(`${startDate}T${startRoute.dates?.startTime || '23:59'}`).getTime()
  return start <= twoDaysFromNow
}

function App() {
  const { trips, activeTripId, lastSavedAt, setTripDirection, recalculateTrip, shiftTrip, updateTripCurrency, checkTimeConflicts, clearAll } = useTripStore()
  const { showConfirm } = useModalStore()
  const [showHeaderMenu, setShowHeaderMenu] = useState(false)
  const headerMenuRef = useRef(null)
  const activeTrip = trips.find((t) => t.id === activeTripId)
  const conflictsCount = activeTrip ? checkTimeConflicts(activeTrip.id).length : 0

  useEffect(() => {
    if (!showHeaderMenu) return
    const handleClick = (event) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(event.target)) setShowHeaderMenu(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [showHeaderMenu])

  const handleClearAll = () => {
    showConfirm(
      'Удалить все данные?',
      'Все поездки и настройки будут удалены из браузера. Это действие нельзя отменить.',
      clearAll
    )
  }

  return (
    <div className="min-h-screen bg-ozon-bg">
      <ModalDialog />
      <Toast />

      <header className="sticky top-0 z-30 h-16 bg-ozon-bg/85 backdrop-blur-md border-b border-ozon-line/80">
        <div className="max-w-3xl mx-auto px-4 h-full flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-ozon-accent text-white flex items-center justify-center shadow-sm">
              <Plane size={18} />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-ozon-text-primary leading-tight">
                Travel Planner
              </h1>
              <div className="flex items-center gap-2 text-[11px] text-ozon-text-secondary">
                <span className="hidden sm:inline">Точный расчёт времени выезда и прибытия</span>
                {lastSavedAt && (
                  <span className="inline-flex items-center gap-1 text-emerald-600 tnum whitespace-nowrap" role="status">
                    <Check size={11} />
                    Сохранено · {format(lastSavedAt, 'HH:mm')}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="relative" ref={headerMenuRef}>
            <button
              type="button"
              onClick={() => setShowHeaderMenu(!showHeaderMenu)}
              className="p-2 rounded-lg text-ozon-text-secondary hover:bg-white hover:text-ozon-text-primary transition-colors"
              title="Меню"
              aria-expanded={showHeaderMenu}
              aria-label="Меню"
            >
              <MoreHorizontal size={18} />
            </button>
            {showHeaderMenu && (
              <div className="absolute right-0 top-full mt-1.5 w-52 rounded-inner bg-white border border-ozon-line shadow-hero py-1 z-40">
                <button
                  type="button"
                  onClick={() => {
                    setShowHeaderMenu(false)
                    handleClearAll()
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Trash2 size={13} />
                  Сбросить данные
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 sm:py-7">
        <TripHeader />
        {activeTrip && (
          <TripSummaryCard
            trip={activeTrip}
            conflictsCount={conflictsCount}
            onRecalculate={() => recalculateTrip(activeTrip.id)}
            onShift={(minutes) => shiftTrip(activeTrip.id, minutes)}
            onCurrencyChange={(currency) => updateTripCurrency(activeTrip.id, currency)}
          />
        )}
        {activeTrip && activeTrip.routes.length > 0 && (
          <NowPanel trip={activeTrip} />
        )}
        {activeTrip && activeTrip.routes.length > 0 && isChecklistRelevant(activeTrip) && (
          <ChecklistCard trip={activeTrip} />
        )}
        {activeTrip && (
          <CalculationModeSwitch
            direction={activeTrip.calcDirection || 'forward'}
            onChange={(direction) => setTripDirection(activeTrip.id, direction)}
          />
        )}
        <TimelineView />
      </main>

      <footer className="max-w-3xl mx-auto px-4 py-6 border-t border-ozon-line mt-4">
        <p className="text-[11px] text-ozon-text-secondary">
          Travel Planner · Данные хранятся локально в вашем браузере
        </p>
      </footer>
    </div>
  )
}

export default App
