import type { Route, RouteAlternative, Trip } from '../types'
import { normalizeMinutes, normalizeTravelDuration } from '../utils/timeUtils'
import { normalizeAlternativeLeg } from './alternatives'

const STORAGE_KEY_TRIPS = 'travel_trips_v2'
const STORAGE_KEY_OLD_ROUTES = 'travel_routes'
const STORAGE_KEY_COLLAPSED = 'travel_collapsed_routes'

type StoredRoute = Omit<Route, 'destination' | 'dates'> & {
  destination?: Partial<Route['destination']>
  dates?: Partial<Route['dates']>
}

type StoredTrip = Omit<Trip, 'routes'> & { routes?: StoredRoute[] }

function normalizeRoute(route: StoredRoute): Route {
  return {
    ...route,
    destination: { name: route.destination?.name ?? '', address: route.destination?.address ?? '' },
    dates: {
      startDate: route.dates?.startDate ?? '',
      startTime: route.dates?.startTime ?? '',
      endDate: route.dates?.endDate ?? '',
      endTime: route.dates?.endTime ?? '',
    },
    fixedField: [...(route.fixedField || [])],
    travelDuration: normalizeTravelDuration(route.travelDuration),
    headwayMinutes: normalizeMinutes(route.headwayMinutes, 0),
    scheduleAnchorTime: route.scheduleAnchorTime || '00:00',
    waitMinutes: normalizeMinutes(route.waitMinutes, 0),
    preEventBufferMinutes: normalizeMinutes(route.preEventBufferMinutes, 0),
    eventDate: route.eventDate || '',
    eventTime: route.eventTime || '',
    cost: normalizeMinutes(route.cost, 0),
  }
}

type StoredAlternative = Omit<RouteAlternative, 'routes' | 'entryLeg'> & {
  routes?: StoredRoute[]
  entryLeg?: Partial<RouteAlternative['entryLeg']>
}

function normalizeAlternative(alternative: StoredAlternative): RouteAlternative {
  return {
    ...alternative,
    routes: (alternative.routes || []).map(normalizeRoute),
    entryLeg: normalizeAlternativeLeg(alternative.entryLeg),
  }
}

function normalizeTrip(trip: StoredTrip): Trip {
  return {
    ...trip,
    calcDirection: trip.calcDirection || 'forward',
    currency: trip.currency || '₽',
    routes: (trip.routes || []).map(normalizeRoute),
    detachedRoutes: (trip.detachedRoutes || []).map(normalizeRoute),
    alternatives: (trip.alternatives || []).map((alternative) =>
      normalizeAlternative(alternative as StoredAlternative)
    ),
  }
}

/**
 * Сервис хранения данных в localStorage
 */
export class StorageService {
  /**
   * Загружает все поездки из хранилища
   */
  loadTrips(): Trip[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_TRIPS)
      if (!data) return []
      return (JSON.parse(data) as StoredTrip[]).map(normalizeTrip)
    } catch (error) {
      console.error('Ошибка при загрузке поездок:', error)
      return []
    }
  }

  /**
   * Сохраняет все поездки в хранилище
   */
  saveTrips(trips: Trip[]): boolean {
    try {
      localStorage.setItem(STORAGE_KEY_TRIPS, JSON.stringify(trips))
      return true
    } catch (error) {
      console.error('Ошибка при сохранении поездок:', error)
      return false
    }
  }

  /**
   * Мигрирует данные из старого формата
   */
  migrateOldData(): Trip[] | null {
    const oldData = localStorage.getItem(STORAGE_KEY_OLD_ROUTES)
    if (oldData) {
      try {
        const oldRoutes = JSON.parse(oldData) as Route[]
        if (oldRoutes && oldRoutes.length > 0) {
          const trip: Trip = {
            id: crypto.randomUUID(),
            title: '',
            routes: oldRoutes,
            calcDirection: 'forward',
            currency: '₽',
            createdAt: new Date().toISOString(),
          }
          this.saveTrips([trip])
          localStorage.removeItem(STORAGE_KEY_OLD_ROUTES)
          console.log('Миграция старых данных завершена')
          return [trip]
        }
      } catch (e) {
        console.error('Ошибка миграции:', e)
        localStorage.removeItem(STORAGE_KEY_OLD_ROUTES)
      }
    }
    return null
  }

  /**
   * Очищает все данные
   */
  clearAll(): boolean {
    try {
      localStorage.removeItem(STORAGE_KEY_TRIPS)
      localStorage.removeItem(STORAGE_KEY_OLD_ROUTES)
      localStorage.removeItem(STORAGE_KEY_COLLAPSED)
      return true
    } catch (error) {
      console.error('Ошибка при очистке:', error)
      return false
    }
  }

  /**
   * Загружает состояние свёрнутых карточек
   */
  loadCollapsedRoutes(): Record<string, boolean> {
    try {
      const data = localStorage.getItem(STORAGE_KEY_COLLAPSED)
      if (!data) return {}
      return JSON.parse(data) as Record<string, boolean>
    } catch (error) {
      console.error('Ошибка при загрузке состояния сворачивания:', error)
      return {}
    }
  }

  /**
   * Сохраняет состояние свёрнутых карточек
   */
  saveCollapsedRoutes(collapsedRoutes: Record<string, boolean>): boolean {
    try {
      localStorage.setItem(STORAGE_KEY_COLLAPSED, JSON.stringify(collapsedRoutes))
      return true
    } catch (error) {
      console.error('Ошибка при сохранении состояния сворачивания:', error)
      return false
    }
  }
}
