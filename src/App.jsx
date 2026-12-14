import { Plane, Trash2 } from 'lucide-react'
import { useTripStore } from './store/useTripStore'
import { useModalStore } from './store/useModalStore'
import { TripHeader } from './components/Trip/TripHeader'
import { TripSummaryCard } from './components/Trip/TripSummaryCard'
import { TimelineView } from './components/Trip/TimelineView'
import { NowPanel } from './components/Trip/NowPanel'
import { ChecklistCard } from './components/Trip/ChecklistCard'
import { ModalDialog } from './components/ui/ModalDialog'

function App() {
  const { trips, activeTripId, setTripDirection, recalculateTrip, shiftTrip, updateTripCurrency, checkTimeConflicts, clearAll } = useTripStore()
  const { showConfirm } = useModalStore()
  const activeTrip = trips.find((t) => t.id === activeTripId)
  const conflictsCount = activeTrip ? checkTimeConflicts(activeTrip.id).length : 0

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
              <p className="text-[11px] text-ozon-text-secondary">
                Точный расчёт времени выезда и прибытия
              </p>
            </div>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-ozon-text-secondary bg-white border border-ozon-line px-2 py-1 rounded-lg">
            v2.1
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 sm:py-7">
        <TripHeader />
        {activeTrip && (
          <TripSummaryCard
            trip={activeTrip}
            conflictsCount={conflictsCount}
            onDirectionChange={(direction) => setTripDirection(activeTrip.id, direction)}
            onRecalculate={() => recalculateTrip(activeTrip.id)}
            onShift={(minutes) => shiftTrip(activeTrip.id, minutes)}
            onCurrencyChange={(currency) => updateTripCurrency(activeTrip.id, currency)}
          />
        )}
        {activeTrip && activeTrip.routes.length > 0 && (
          <>
            <NowPanel trip={activeTrip} />
            <ChecklistCard trip={activeTrip} />
          </>
        )}
        <TimelineView />
      </main>

      <footer className="max-w-3xl mx-auto px-4 py-6 border-t border-ozon-line mt-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[11px] text-ozon-text-secondary">
            Travel Planner · Данные хранятся локально в вашем браузере
          </p>
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ozon-text-secondary hover:text-red-600 transition-colors py-1"
          >
            <Trash2 size={12} />
            Сбросить данные
          </button>
        </div>
      </footer>
    </div>
  )
}

export default App
