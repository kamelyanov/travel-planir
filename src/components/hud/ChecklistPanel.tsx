import { useState } from 'react'
import { Check, ListChecks, Plus, X } from 'lucide-react'
import type { Trip } from '../../types'
import { useTripStore } from '../../store/useTripStore'

interface ChecklistPanelProps {
  trip: Trip
}

export function ChecklistPanel({ trip }: ChecklistPanelProps) {
  const [newItem, setNewItem] = useState('')
  const { toggleChecklistItem, addChecklistItem, deleteChecklistItem } = useTripStore()

  const items = trip.checklist || []
  const doneCount = items.filter((item) => item.done).length

  const handleAdd = () => {
    if (!newItem.trim()) return
    addChecklistItem(trip.id, newItem)
    setNewItem('')
  }

  return (
    <div className="glass-panel w-[min(320px,calc(100vw-24px))] p-4" role="dialog" aria-label="Чек-лист перед выходом">
      <div className="flex items-center gap-2 mb-3">
        <ListChecks size={15} className="text-accent flex-shrink-0" />
        <span className="text-xs font-semibold text-ink">Чек-лист перед выходом</span>
        {items.length > 0 && (
          <span className="text-[11px] text-ink-muted tnum ml-auto">
            {doneCount}/{items.length}
          </span>
        )}
      </div>

      {items.length > 0 && (
        <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden mb-3">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${(doneCount / items.length) * 100}%` }}
          />
        </div>
      )}

      <div className="space-y-1 max-h-[40vh] overflow-y-auto pr-0.5">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-2 group py-1">
            <button
              type="button"
              onClick={() => toggleChecklistItem(trip.id, item.id)}
              className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors ${
                item.done
                  ? 'bg-accent border-accent text-white'
                  : 'border-line-strong bg-white/[0.03] hover:border-accent'
              }`}
              aria-label={item.done ? `Снять отметку: ${item.label}` : `Отметить: ${item.label}`}
            >
              {item.done && <Check size={12} />}
            </button>
            <span className={`flex-1 text-xs min-w-0 truncate ${
              item.done ? 'line-through text-ink-dim' : 'text-ink'
            }`}>
              {item.label}
            </span>
            <button
              type="button"
              onClick={() => deleteChecklistItem(trip.id, item.id)}
              className="p-1 rounded-md text-ink-dim opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-rose-300 hover:bg-danger-soft transition-all"
              aria-label={`Удалить: ${item.label}`}
            >
              <X size={12} />
            </button>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-[11px] text-ink-dim py-2">Пока пусто — добавьте первый пункт.</p>
        )}
      </div>

      <div className="flex gap-2 pt-3 mt-2 border-t border-line">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="Новый пункт..."
          className="ozon-input flex-1 py-2 text-xs"
          aria-label="Новый пункт чек-листа"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!newItem.trim()}
          className="ozon-btn-primary text-xs px-3 py-2"
        >
          <Plus size={13} />
          Добавить
        </button>
      </div>
    </div>
  )
}
