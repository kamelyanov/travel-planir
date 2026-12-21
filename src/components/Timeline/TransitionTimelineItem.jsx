import { TRANSPORT_TYPES } from '../../constants/themes'

export function TransitionTimelineItem({ transportType = 'walking' }) {
  const transport = TRANSPORT_TYPES[transportType] || TRANSPORT_TYPES.walking
  const dashLine = `repeating-linear-gradient(to bottom, ${transport.color} 0, ${transport.color} 3px, transparent 3px, transparent 7px)`

  return (
    <div className="flex flex-col items-center justify-center py-1 relative z-10 w-full opacity-80">
      <div className="w-px h-2" style={{ backgroundImage: dashLine }} />
      <div className="w-5 h-5 rounded-full bg-white border border-ozon-line flex items-center justify-center text-[10px] leading-none">
        {transport.icon}
      </div>
      <div className="w-px h-2" style={{ backgroundImage: dashLine }} />
    </div>
  )
}
