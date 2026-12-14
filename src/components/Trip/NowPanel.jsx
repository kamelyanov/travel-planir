import { Coffee, Flag, Luggage, MapPin } from 'lucide-react'
import { TRANSPORT_TYPES } from '../../constants/themes'
import { formatDuration, getLiveStatus } from '../../utils/timeUtils'
import { useNow } from '../../hooks/useNow'

const PHASE_ICONS = {
  preparation: Luggage,
  stay: Coffee,
  transit: MapPin,
  event: Flag,
  finished: Flag,
}

export function NowPanel({ trip }) {
  const now = useNow()
  const status = getLiveStatus(trip, now)
  if (!status) return null
  if (status.phase === 'finished') return null
  if (status.phase === 'preparation' && status.countdownMinutes != null && status.countdownMinutes > 12 * 60) return null

  const Icon = PHASE_ICONS[status.phase] || MapPin
  const transport = status.phase === 'transit'
    ? TRANSPORT_TYPES[status.route?.transportType || 'walking'] || TRANSPORT_TYPES.walking
    : null
  const accentClass = status.phase === 'transit' && transport ? '' : 'text-ozon-accent'

  return (
    <section className="w-full rounded-card border border-ozon-line bg-white shadow-card px-4 py-3.5 sm:px-5 mb-5 flex items-center gap-3.5">
      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${status.phase === 'transit' ? 'text-white' : 'bg-blue-50'}`}
        style={status.phase === 'transit' && transport ? { background: transport.gradient } : undefined}
      >
        {transport?.icon && status.phase === 'transit' ? transport.icon : <Icon size={20} className={accentClass} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-ozon-text-secondary">
          Сейчас
        </div>
        <div className="text-sm font-semibold text-ozon-text-primary truncate">
          {status.title}
          {status.countdownMinutes != null && (
            <span className="tnum text-ozon-accent"> · через {formatDuration(status.countdownMinutes)}</span>
          )}
        </div>
        <div className="text-[11px] text-ozon-text-secondary truncate">
          {status.detail}
        </div>
      </div>
      {status.countdownMinutes != null && (
        <div className="text-right flex-shrink-0">
          <div className="text-lg font-bold tnum text-ozon-text-primary leading-tight">
            {formatDuration(status.countdownMinutes)}
          </div>
          <div className="text-[10px] text-ozon-text-secondary">осталось</div>
        </div>
      )}
    </section>
  )
}
