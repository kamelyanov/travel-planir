interface ReadinessRingProps {
  percent: number
  size?: number
  strokeWidth?: number
}

export function ReadinessRing({ percent, size = 44, strokeWidth = 4 }: ReadinessRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - Math.min(Math.max(percent, 0), 100) / 100)
  const tone = percent >= 100
    ? 'text-positive'
    : percent >= 50
      ? 'text-accent'
      : 'text-amber-300'

  return (
    <div
      className="relative flex-shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Поездка собрана на ${percent}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-white/[0.08]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={`${tone} transition-[stroke-dashoffset] duration-500`}
        />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center text-[10px] font-semibold tnum ${tone}`}>
        {percent}%
      </span>
    </div>
  )
}
