export interface TripWeather {
  city: string
  tempMin: number
  tempMax: number
  code: number
}

const cache = new Map<string, TripWeather | null>()

const WEATHER_EMOJI: Record<number, string> = {
  0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️',
  45: '🌫️', 48: '🌫️',
  51: '🌦️', 53: '🌦️', 55: '🌦️',
  61: '🌧️', 63: '🌧️', 65: '🌧️',
  71: '🌨️', 73: '🌨️', 75: '🌨️', 77: '🌨️',
  80: '🌦️', 81: '🌧️', 82: '🌧️',
  85: '🌨️', 86: '🌨️',
  95: '⛈️', 96: '⛈️', 99: '⛈️',
}

export function weatherEmoji(code: number): string {
  return WEATHER_EMOJI[code] || '🌡️'
}

async function geocode(city: string): Promise<{ lat: number; lon: number } | null> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=ru&format=json`
  const response = await fetch(url)
  if (!response.ok) return null
  const data = await response.json()
  const result = data?.results?.[0]
  return result ? { lat: result.latitude, lon: result.longitude } : null
}

export async function fetchTripWeather(city: string, date: string): Promise<TripWeather | null> {
  const key = `${city}|${date}`
  if (cache.has(key)) return cache.get(key) ?? null
  try {
    const coords = await geocode(city)
    if (!coords) {
      cache.set(key, null)
      return null
    }
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&daily=temperature_2m_max,temperature_2m_min,weathercode&start_date=${date}&end_date=${date}&timezone=auto`
    const response = await fetch(url)
    if (!response.ok) {
      cache.set(key, null)
      return null
    }
    const data = await response.json()
    const weather: TripWeather = {
      city,
      tempMin: Math.round(data?.daily?.temperature_2m_min?.[0] ?? 0),
      tempMax: Math.round(data?.daily?.temperature_2m_max?.[0] ?? 0),
      code: data?.daily?.weathercode?.[0] ?? -1,
    }
    cache.set(key, weather)
    return weather
  } catch {
    cache.set(key, null)
    return null
  }
}
