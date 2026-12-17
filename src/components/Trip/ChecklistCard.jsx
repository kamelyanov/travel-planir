import { useState } from 'react'
import { Check, ListChecks, Plus, X } from 'lucide-react'
import { Collapsible } from '../ui/Collapsible'
import { useTripStore } from '../../store/useTripStore'

export function ChecklistCard({ trip }) {
  const [isOpen, setIsOpen] = useState(false)
  const [newItem, setNewItem] = useState('')
  const { toggleChecklistItem, addChecklistItem, deleteChecklistItem } = useTripStore()

  const items = trip.checklist || []
  const doneCount = items.filter((item) => item.done).length

  const handleAdd = () => {
    addChecklistItem(trip.id, newItem)
    setNewItem('')
  }

  return (
    <section className="w-full rounded-card border border-ozon-line bg-white shadow-card mb-5 overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-2.5 px-4 py-3 sm:px-5 text-left"
      >
        <ListChecks size={16} className="text-ozon-accent flex-shrink-0" />
        <span className="text-sm font-semibold text-ozon-text-primary">Чек-лист перед выходом</span>
        {items.length > 0 && (
          <span className="text-[11px] text-ozon-text-secondary tnum">
            {doneCount}/{items.length}
          </span>
        )}
        {items.length > 0 && (
          <span className="flex-1 h-1.5 rounded-full bg-ozon-card-gray overflow-hidden">
            <span
              className="block h-full rounded-full bg-ozon-accent transition-all"
              style={{ width: `${(doneCount / items.length) * 100}%` }}
            />
          </span>
        )}
      </button>

      <Collapsible isOpen={isOpen}>
        <div className="px-4 pb-4 sm:px-5 space-y-1.5">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-2 group">
              <button
                type="button"
                onClick={() => toggleChecklistItem(trip.id, item.id)}
                className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors ${
                  item.done
                    ? 'bg-ozon-accent border-ozon-accent text-white'
                    : 'border-ozon-line bg-white hover:border-ozon-accent'
                }`}
                aria-label={item.done ? `Снять отметку: ${item.label}` : `Отметить: ${item.label}`}
              >
                {item.done && <Check size={12} />}
              </button>
              <span
                className={`flex-1 text-xs min-w-0 truncate ${
                  item.done ? 'line-through text-ozon-text-secondary' : 'text-ozon-text-primary'
                }`}
              >
                {item.label}
              </span>
              <button
                type="button"
                onClick={() => deleteChecklistItem(trip.id, item.id)}
                className="p-1 rounded-md text-ozon-text-secondary opacity-0 group-hover:opacity-100 hover:text-red-500 hover:bg-red-50 transition-all"
                aria-label={`Удалить: ${item.label}`}
              >
                <X size={12} />
              </button>
            </div>
          ))}

          <div className="flex gap-2 pt-1.5">
            <input
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              placeholder="Добавить пункт..."
              className="ozon-input flex-1"
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newItem.trim()}
              className="ozon-btn-secondary text-xs px-3 disabled:opacity-50"
            >
              <Plus size={13} />
              Добавить
            </button>
          </div>
        </div>
      </Collapsible>
    </section>
  )
}
