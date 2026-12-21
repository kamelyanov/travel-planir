import { Lock } from 'lucide-react'
import { TimelineDot } from './TimelineDot'
import { POINT_TYPES, TRANSPORT_TYPES } from '../../constants/themes'
import { getPreparationTime } from '../../utils/timeUtils'
import { useFlashOnChange } from '../../hooks/useFlashOnChange'

export function TimelineItem({ route, isLast = false, hasConflict = false }) {
  const isStart = route.pointType === POINT_TYPES.start
  const isFinish = route.pointType === POINT_TYPES.finish
  const theme = hasConflict ? 'red' : (route.colorTheme || 'white')
  const transport = TRANSPORT_TYPES[route.transportType || 'walking'] || TRANSPORT_TYPES.walking
  const primaryTime = isStart ? route.dates.endTime : route.dates.startTime
  const secondaryTime = isStart
    ? route.stayDuration > 0 ? `сборы с ${getPreparationTime(route) || '--:--'}` : null
    : isFinish
      ? route.eventTime ? `событие ${route.eventTime}` : null
      : route.waitMinutes > 0 ? `ожидание ${route.waitMinutes} мин` : route.dates.endTime ? `до ${route.dates.endTime}` : null
  const isFlashing = useFlashOnChange(`${primaryTime}|${secondaryTime}`)

  return (
    <div className="flex flex-col items-center h-full pt-4 relative group">
      <div className="text-center mb-2 px-0.5">
        <div
          className={`text-xs font-bold tnum leading-tight w-fit mx-auto px-1 rounded ${isFlashing ? 'animate-flash-value' : ''} ${hasConflict ? 'text-red-600' : 'text-ozon-text-primary'}`}
          title={hasConflict ? 'Конфликт времени в этой точке' : undefined}
        >
          {primaryTime || '--:--'}
        </div>
        {secondaryTime && (
          <div className="text-[10px] text-ozon-text-secondary tnum leading-tight mt-0.5">
            {secondaryTime}
          </div>
        )}
      </div>

      <div className="relative z-10 bg-ozon-bg py-1">
        <TimelineDot
          theme={theme}
          isActive={isStart || isFinish}
          isLocked={route.isLocked}
          size={isStart || isFinish || route.isLocked ? 'lg' : 'sm'}
        />
        {route.isLocked && (
          <Lock size={9} className="absolute -top-1 -right-3 text-ozon-text-secondary" />
        )}
      </div>

      <div className="absolute right-full mr-1 top-12 px-2 py-1 bg-slate-900 text-white text-[10px] font-medium rounded-lg whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
        {route.destination.name || 'Без названия'}
      </div>

      {!isLast && (
        <div className="flex-1 w-px min-h-[10px] opacity-60">
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `repeating-linear-gradient(to bottom, ${transport.color} 0, ${transport.color} 3px, transparent 3px, transparent 7px)`,
            }}
          />
        </div>
      )}
    </div>
  )
}
