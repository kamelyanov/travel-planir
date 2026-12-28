const TIME_SEPARATORS = /[\s:.,/-]+/

/**
 * Parses a human-typed time into 24-hour HH:mm.
 * Accepts "7 50", "7:50", "7.50", "7-50", "750", "0750", "7".
 * Returns null for empty or invalid input.
 */
export function parseTimeInput(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null
  if (!/^[\d\s:.,/-]+$/.test(value)) return null

  const parts = value.split(TIME_SEPARATORS).filter(Boolean)
  if (parts.length === 0 || parts.length > 2) return null
  if (parts.some((part) => !/^\d+$/.test(part))) return null

  let hoursPart: string
  let minutesPart: string

  if (parts.length === 2) {
    [hoursPart, minutesPart] = parts
    if (hoursPart.length > 2 || minutesPart.length > 2) return null
  } else {
    const digits = parts[0]
    if (digits.length > 4) return null
    if (digits.length <= 2) {
      hoursPart = digits
      minutesPart = '0'
    } else {
      hoursPart = digits.slice(0, -2)
      minutesPart = digits.slice(-2)
    }
  }

  const hours = Number(hoursPart)
  const minutes = Number(minutesPart)
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}
