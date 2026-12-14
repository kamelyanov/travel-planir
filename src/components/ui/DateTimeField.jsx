export function DateTimeField({ label, dateValue, timeValue, onDateChange, onTimeChange, timeClassName = 'ozon-input font-semibold' }) {
  return (
    <div>
      {label && <label className="ozon-label">{label}</label>}
      <div className="grid grid-cols-2 gap-2">
        <input
          type="date"
          value={dateValue || ''}
          onChange={(e) => onDateChange(e.target.value)}
          className="ozon-input"
        />
        <input
          type="time"
          value={timeValue || ''}
          onChange={(e) => onTimeChange(e.target.value)}
          className={timeClassName}
        />
      </div>
    </div>
  )
}
