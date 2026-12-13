import { TRANSPORT_TYPES } from '../../constants/themes'
import { formatDuration, normalizeTravelDuration } from '../../utils/timeUtils'

export function TransitionTimelineItem({ transportType = 'walking', travelDuration = 0 }) {
  const transport = TRANSPORT_TYPES[transportType] || TRANSPORT_TYPES.walking
  const duration = normalizeTravelDuration(travelDuration, 0)
  const dashLine = `repeating-linear-gradient(to bottom, ${transport.color} 0, ${transport.color} 4px, transparent 4px, transparent 8px)`

  return (
    <div className="flex flex-col items-center justify-center py-0.5 relative z-10 w-full">
      <div className="w-0.5 h-2" style={{ backgroundImage: dashLine }} />
      <div className="w-6 h-6 rounded-full bg-white border border-ozon-line shadow-sm flex items-center justify-center text-[11px]">
        {transport.icon}
      </div>
      <div className="w-0.5 h-2" style={{ backgroundImage: dashLine }} />
      <div className="text-[9px] font-semibold text-ozon-text-secondary tnum whitespace-nowrap">
        {formatDuration(duration)}
      </div>
    </div>
  )
}
