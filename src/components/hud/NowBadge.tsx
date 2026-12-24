import { Coffee, Flag, Luggage, MapPin } from 'lucide-react'
import { TRANSPORT_TYPES } from '../../constants/themes'
import type { LivePhase, Trip } from '../../types'
import { formatDuration, getLiveStatus } from '../../utils/timeUtils'
import { useNow } from '../../hooks/useNow'

const PHASE_ICONS: Record<LivePhase, typeof MapPin> = {
  preparation: Luggage,
  stay: Coffee,
  transit: MapPin,
  event: Flag,
  finished: Flag,
}

interface NowBadgeProps {
  trip: Trip
  className?: string
  onOpen?: () => void
}

export function NowBadge({ trip, className = '', onOpen }: NowBadgeProps) {
  const now = useNow()
  const status = getLiveStatus(trip, now)
  if (!status) return null
  if (status.phase === 'finished') return null
  if (status.phase === 'preparation' && status.countdownMinutes != null && status.countdownMinutes > 12 * 60) return null

  const Icon = PHASE_ICONS[status.phase] || MapPin
  const transport = status.phase === 'transit'
    ? TRANSPORT_TYPES[status.route?.transportType || 'walking'] || TRANSPORT_TYPES.walking
    : null

  const content = (
    <>
      <div
        className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg ${
          status.phase === 'transit' && transport ? 'text-white shadow-accent-glow' : 'bg-accent-soft text-accent'
        }`}
        style={status.phase === 'transit' && transport ? { background: transport.gradient } : undefined}
      >
        {transport?.icon && status.phase === 'transit' ? transport.icon : <Icon size={18} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[9px] font-medium uppercase tracking-[0.16em] text-ink-dim">
          Сейчас
        </div>
        <div className="text-sm font-medium text-ink truncate">
          {status.title}
        </div>
        <div className="text-[11px] text-ink-muted truncate">
          {status.detail}
        </div>
      </div>
      {status.countdownMinutes != null && (
        <div className="text-right flex-shrink-0">
          <div className="text-base font-semibold tnum text-ink leading-tight">
            {formatDuration(status.countdownMinutes)}
          </div>
          <div className="text-[10px] text-ink-dim">осталось</div>
        </div>
      )}
    </>
  )

  const classes = `pointer-events-auto absolute left-3 right-3 bottom-[76px] md:left-4 md:right-auto md:bottom-5 md:w-[300px] z-20 glass-panel px-3.5 py-3 flex items-center gap-3 print-hidden ${className}`

  if (onOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={`${classes} text-left cursor-pointer active:scale-[0.99] transition-transform`}
        aria-label="Что происходит сейчас — открыть живой режим"
      >
        {content}
      </button>
    )
  }

  return (
    <section className={classes} aria-label="Что происходит сейчас">
      {content}
    </section>
  )
}
