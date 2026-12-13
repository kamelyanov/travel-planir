import { useState } from 'react'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { getTripDisplayTitle } from '../../lib/tripFactory'
import { getTripSummary } from '../../utils/timeUtils'
import { TemplatePickerDialog } from './TemplatePicker'

export function TripHeader() {
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const {
    trips,
    activeTripId,
    createTrip,
    createTripFromTemplate,
    duplicateTrip,
    deleteTrip,
    setActiveTrip,
    updateTripTitle,
  } = useTripStore()
  const { showConfirm } = useModalStore()

  const handleDeleteTrip = (tripId, e) => {
    e.stopPropagation()
    showConfirm(
      'Удалить поездку?',
      'Это действие нельзя отменить. Все точки маршрута будут удалены.',
      () => deleteTrip(tripId)
    )
  }

  const handleDuplicateTrip = (tripId, e) => {
    e.stopPropagation()
    duplicateTrip(tripId)
  }

  const handleSelectTemplate = (templateId) => {
    createTripFromTemplate(templateId)
    setIsPickerOpen(false)
  }

  const handleCreateBlank = () => {
    createTrip()
    setIsPickerOpen(false)
  }

  return (
    <section className="mb-4">
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-xs font-bold uppercase tracking-widest text-ozon-text-secondary">
          Мои поездки
        </h2>
        <button
          type="button"
          onClick={() => setIsPickerOpen(true)}
          className="ozon-btn-primary text-xs py-2 px-3.5"
        >
          <Plus size={14} />
          Новая поездка
        </button>
      </div>

      {trips.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1.5 -mx-1 px-1">
          {trips.map((trip) => {
            const isActive = trip.id === activeTripId
            const summary = getTripSummary(trip)

            return (
              <div
                key={trip.id}
                onClick={() => setActiveTrip(trip.id)}
                className={`group flex items-center gap-1 px-3.5 py-2.5 rounded-inner cursor-pointer transition-all min-w-[210px] border ${
                  isActive
                    ? 'bg-white border-ozon-accent/40 shadow-card ring-1 ring-ozon-accent/10'
                    : 'bg-white/60 border-transparent hover:bg-white hover:border-ozon-line'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={trip.title || getTripDisplayTitle({ ...trip, title: '' })}
                    onChange={(e) => updateTripTitle(trip.id, e.target.value)}
                    className="w-full bg-transparent border-none text-xs font-semibold truncate focus:outline-none focus:ring-0 cursor-text text-ozon-text-primary"
                    placeholder="Название поездки..."
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div className="text-[10px] text-ozon-text-secondary mt-0.5 tnum">
                    {trip.routes.length} {trip.routes.length === 1 ? 'точка' : trip.routes.length < 5 ? 'точки' : 'точек'}
                    {summary.hasSchedule && ` · ${summary.leaveTime} → ${summary.endTime}`}
                  </div>
                </div>
                <div className="flex items-center opacity-0 group-hover:opacity-100 transition-all">
                  <button
                    type="button"
                    onClick={(e) => handleDuplicateTrip(trip.id, e)}
                    className="p-1.5 rounded-lg text-ozon-text-secondary hover:text-ozon-accent hover:bg-blue-50 transition-all"
                    title="Дублировать поездку"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteTrip(trip.id, e)}
                    className="p-1.5 rounded-lg text-ozon-text-secondary hover:text-red-600 hover:bg-red-50 transition-all"
                    title="Удалить поездку"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <TemplatePickerDialog
        open={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onSelectTemplate={handleSelectTemplate}
        onCreateBlank={handleCreateBlank}
      />
    </section>
  )
}
