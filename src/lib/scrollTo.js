const HIGHLIGHT_DURATION = 1100

export function scrollToCheckpoint(routeId) {
  if (!routeId || typeof document === 'undefined') return false
  const element = document.getElementById(`checkpoint-${routeId}`)
  if (!element) return false

  element.scrollIntoView({ behavior: 'smooth', block: 'start' })
  element.classList.add('animate-flash-value')
  window.setTimeout(() => element.classList.remove('animate-flash-value'), HIGHLIGHT_DURATION)
  return true
}
