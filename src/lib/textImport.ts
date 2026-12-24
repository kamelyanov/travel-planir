export interface ImportedPoint {
  name: string
  stayMinutes: number
  startTime: string | null
}

export function parseIcsEvents(text: string): ImportedPoint[] {
  const events: ImportedPoint[] = []
  const blocks = text.split('BEGIN:VEVENT').slice(1)
  for (const block of blocks) {
    const end = block.indexOf('END:VEVENT')
    const body = end >= 0 ? block.slice(0, end) : block
    const unfold = body.replace(/\r?\n[ \t]/g, '')
    const get = (key: string): string | null => {
      const match = unfold.match(new RegExp(`${key}[^:\\r\\n]*:(.*)`))
      return match ? match[1].trim() : null
    }
    const dtStart = get('DTSTART')
    const summary = get('SUMMARY')
    if (!dtStart) continue
    const startTime = dtStart.length >= 15
      ? `${dtStart.slice(9, 11)}:${dtStart.slice(11, 13)}`
      : null
    events.push({
      name: summary || 'Точка',
      stayMinutes: 60,
      startTime,
    })
  }
  return events
}

export function parseTextPoints(text: string): ImportedPoint[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(.*?)[,—–-]\s*(\d+)\s*(мин|min|м)?\.?$/i)
      if (match) {
        return { name: match[1].trim(), stayMinutes: Math.max(5, Number(match[2])), startTime: null }
      }
      const timeMatch = line.match(/^(.*?)\s+(\d{1,2}):(\d{2})$/)
      if (timeMatch) {
        return {
          name: timeMatch[1].trim(),
          stayMinutes: 60,
          startTime: `${timeMatch[2].padStart(2, '0')}:${timeMatch[3]}`,
        }
      }
      return { name: line, stayMinutes: 60, startTime: null }
    })
    .filter((point) => point.name)
}

export function parseVoiceCommand(text: string): ImportedPoint | null {
  const match = text.trim().match(/^(?:добавь(?:те)?\s+)?(?:точку\s+)?(.+?)(?:,?\s+(?:на\s+)?(\d+)\s*(?:минут(?:ы|у)?|мин))?$/i)
  if (!match) return null
  const name = (match[1] || '').trim()
  if (!name) return null
  return { name, stayMinutes: match[2] ? Math.max(5, Number(match[2])) : 60, startTime: null }
}
