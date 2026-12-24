import type { Route, TransportType } from '../types'

function mapsMode(transport?: TransportType): string {
  return transport === 'walking' ? 'pd' : 'auto'
}

function hasCoords(route: Route): boolean {
  return Boolean(route.destination?.address?.trim())
}

export function buildMapsDirectionsUrl(from: Route, to: Route): string | null {
  if (!hasCoords(from) || !hasCoords(to)) return null
  const fromName = encodeURIComponent(from.destination.address.trim() || from.destination.name.trim())
  const toName = encodeURIComponent(to.destination.address.trim() || to.destination.name.trim())
  return `https://yandex.ru/maps/?rtext=${fromName}~${toName}&rtt=${mapsMode(from.transportType)}`
}

export function buildGoogleDirectionsUrl(from: Route, to: Route): string | null {
  if (!hasCoords(from) || !hasCoords(to)) return null
  const fromName = encodeURIComponent(from.destination.address.trim() || from.destination.name.trim())
  const toName = encodeURIComponent(to.destination.address.trim() || to.destination.name.trim())
  const api = from.transportType === 'walking' ? 'walking' : 'driving'
  return `https://www.google.com/maps/dir/?api=1&origin=${fromName}&destination=${toName}&travelmode=${api}`
}
