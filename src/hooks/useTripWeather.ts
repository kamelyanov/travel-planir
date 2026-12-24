import { useEffect, useState } from 'react'
import type { Trip } from '../types'
import { fetchTripWeather, type TripWeather } from '../lib/weather'

export function useTripWeather(trip: Trip | null): TripWeather | null {
  const [weather, setWeather] = useState<TripWeather | null>(null)

  useEffect(() => {
    setWeather(null)
    if (!trip) return
    const finish = trip.routes[trip.routes.length - 1]
    const city = finish?.destination?.name?.trim()
    const date = finish?.dates?.startDate
    if (!city || !date) return
    let cancelled = false
    fetchTripWeather(city, date).then((result) => {
      if (!cancelled) setWeather(result)
    })
    return () => {
      cancelled = true
    }
  }, [trip])

  return weather
}
