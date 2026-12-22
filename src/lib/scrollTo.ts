export const FOCUS_CHECKPOINT_EVENT = 'travel-planner:focus-checkpoint'

const HIGHLIGHT_DURATION = 1100

/**
 * Focuses a checkpoint on the canvas (handled by TripCanvas via setCenter) and flashes its node.
 * Falls back to the DOM id contract `checkpoint-<id>` so warnings keep working anywhere in the app.
 */
export function scrollToCheckpoint(routeId: string | null | undefined): boolean {
  if (!routeId || typeof window === 'undefined') return false
  window.dispatchEvent(new CustomEvent<string>(FOCUS_CHECKPOINT_EVENT, { detail: routeId }))
  const element = document.getElementById(`checkpoint-${routeId}`)
  if (!element) return false

  element.classList.add('animate-flash-value')
  window.setTimeout(() => element.classList.remove('animate-flash-value'), HIGHLIGHT_DURATION)
  return true
}
