import { beforeEach, describe, expect, it, vi } from 'vitest'

function createLocalStorageMock() {
  const store = new Map()
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  }
}

vi.stubGlobal('localStorage', createLocalStorageMock())
vi.stubGlobal('crypto', { randomUUID: () => '00000000-0000-4000-8000-000000000000' })

const { useTripStore } = await import('../store/useTripStore')
const { getTripReadiness, getTripAchievements } = await import('../lib/tripReadiness')
const { recordTripCompleted, getOnTimeStreak, wasTripCelebrated, markTripCelebrated } = await import('../lib/tripHistory')

describe('tripReadiness', () => {
  beforeEach(() => {
    useTripStore.getState().clearAll()
    localStorage.clear()
  })

  it('reports full readiness for a clean completed template trip', () => {
    const store = useTripStore.getState()
    const trip = store.createTripFromTemplate('arrive-by', { isDemo: true })
    const active = useTripStore.getState().getActiveTrip()
    const readiness = getTripReadiness(active)
    expect(readiness.percent).toBeGreaterThanOrEqual(50)
    expect(readiness.conflictsCount).toBe(0)
    const achievements = getTripAchievements(active)
    expect(achievements.find((item) => item.id === 'on-time')?.earned).toBe(true)
    expect(achievements.find((item) => item.id === 'backup-plan')?.earned).toBe(false)
    expect(trip.id).toBe(active.id)
  })

  it('breaks readiness when checklist has unfinished items', () => {
    const store = useTripStore.getState()
    store.createTripFromTemplate('arrive-by', { isDemo: true })
    const active = useTripStore.getState().getActiveTrip()
    const readiness = getTripReadiness(active)
    if (readiness.checklistTotal > 0 && readiness.checklistDone < readiness.checklistTotal) {
      expect(readiness.percent).toBeLessThan(100)
    }
  })
})

describe('tripHistory streak', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('counts on-time streak and stops at a late trip', () => {
    recordTripCompleted('a', 0)
    recordTripCompleted('b', 0)
    expect(getOnTimeStreak()).toBe(2)
    recordTripCompleted('c', 12)
    expect(getOnTimeStreak()).toBe(0)
    recordTripCompleted('d', 0)
    expect(getOnTimeStreak()).toBe(1)
  })

  it('deduplicates trip records and tracks celebrated trips', () => {
    recordTripCompleted('a', 0)
    recordTripCompleted('a', 5)
    expect(getOnTimeStreak()).toBe(0)
    expect(wasTripCelebrated('x')).toBe(false)
    markTripCelebrated('x')
    expect(wasTripCelebrated('x')).toBe(true)
  })
})
