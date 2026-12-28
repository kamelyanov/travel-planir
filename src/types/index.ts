export type PointType = 'start' | 'normal' | 'finish'
export type CalcDirection = 'forward' | 'backward'
export type TransportType = 'walking' | 'bus' | 'tram' | 'train' | 'metro' | 'taxi' | 'flight' | 'car'
export type ColorTheme = 'gray' | 'white' | 'green' | 'blue' | 'orange' | 'pink' | 'red'
export type FixedField = 'arrival' | 'departure' | 'duration' | 'travelDuration'
export type RouteUpdatePosition = 'before' | 'after'

export interface RouteDates {
  startDate: string
  endDate: string
  startTime: string
  endTime: string
}

export interface RouteDestination {
  name: string
  address: string
}

export interface ChecklistItem {
  id: string
  label: string
  done: boolean
}

export interface CanvasPosition {
  x: number
  y: number
}

export interface Route {
  id: string
  destination: RouteDestination
  dates: RouteDates
  travelDuration: number
  distanceKm?: number
  headwayMinutes: number
  scheduleAnchorTime: string
  waitMinutes: number
  preEventBufferMinutes: number
  eventDate: string
  eventTime: string
  /** Minutes after the event the user explicitly agreed to arrive late. */
  acceptedLatenessMinutes?: number
  stayDuration: number
  cost: number
  notes: string
  details: string
  status: string
  priority: string
  pointType: PointType
  isFixedTime: boolean
  fixedField: FixedField[]
  isLocked: boolean
  isNew: boolean
  colorTheme: ColorTheme
  transportType: TransportType
  isOvernight?: boolean
  costCategory?: CostCategory
  checklist?: ChecklistItem[]
  creationOrder: number
}

export type CostCategory = 'transport' | 'food' | 'tickets' | 'other'

export const COST_CATEGORY_LABELS: Record<CostCategory, string> = {
  transport: 'Транспорт',
  food: 'Еда',
  tickets: 'Билеты',
  other: 'Прочее',
}

export type AlternativeLeg = Pick<
  Route,
  'transportType' | 'travelDuration' | 'headwayMinutes' | 'scheduleAnchorTime' | 'waitMinutes' | 'cost' | 'details'
>

export interface RouteAlternative {
  id: string
  name: string
  forkRouteId: string
  joinRouteId: string
  entryLeg: AlternativeLeg
  routes: Route[]
  layout?: Record<string, CanvasPosition>
}

export interface Trip {
  id: string
  title: string
  currency: string
  routes: Route[]
  detachedRoutes?: Route[]
  calcDirection: CalcDirection
  createdAt: string
  isDemo?: boolean
  checklist?: ChecklistItem[]
  layout?: Record<string, CanvasPosition>
  alternatives?: RouteAlternative[]
}

export type RouteDraft = Partial<Omit<Route, 'destination' | 'dates' | 'fixedField'>> & {
  destination?: Partial<RouteDestination>
  dates?: Partial<RouteDates>
  fixedField?: FixedField[]
}

export type RouteUpdates = Partial<Omit<Route, 'id'>> & {
  dates?: Partial<RouteDates>
  destination?: RouteDestination
}

export type RouteTimeField = 'startTime' | 'endTime' | 'eventTime'

export interface RouteTimeChangeResult {
  pinned: boolean
  switchedTo: CalcDirection | null
}

export type TripDraft = Partial<Omit<Trip, 'routes'>> & { routes?: Route[] }

export interface TripTemplate {
  id: string
  icon: string
  title: string
  description: string
  calcDirection: CalcDirection
  routes: Array<RouteDraft & { pointType: PointType; eventTime?: string }>
}

export interface DemoChecklistItem {
  label: string
  done: boolean
}

export interface DemoRouteSpec extends RouteDraft {
  pointType: PointType
  destination: RouteDestination
  lockedDepartureTime?: string
}

export interface DemoUseSpec {
  title: string
  currency: string
  calcDirection: CalcDirection
  lockedRouteIndex: number
  checklist: DemoChecklistItem[]
  routes: DemoRouteSpec[]
}

export interface RouteTimeConflict {
  type: 'stay' | 'travel'
  deficitMinutes: number
  field: 'arrival' | 'departure' | 'duration' | 'travelDuration'
}

export interface RouteTimingInsight {
  slackMinutes: number
  maxStayMinutes: number
  hasConflict: boolean
}

export type RouteTimingInsightOrNull = RouteTimingInsight | null

export interface TripStopSummary {
  id: string
  name: string
  stayMinutes: number
  maxStayMinutes: number | null
  hasConflict: boolean
}

export interface TripSummary {
  origin: string
  destination: string
  startDate: string
  startTime: string
  leaveDate: string
  leaveTime: string
  endDate: string
  endTime: string
  eventDate: string
  eventTime: string
  arrivalBufferMinutes: number
  actualArrivalBufferMinutes: number | null
  stops: TripStopSummary[]
  totalMinutes: number | null
  travelMinutes: number
  waitMinutes: number
  totalCost: number
  hasSchedule: boolean
}

export type FeasibilityReason = 'deadline' | 'pinned-time' | 'travel-order' | 'past' | 'lower-bound' | null

export interface FeasibilityResult {
  hasConflict: boolean
  shortfallMinutes: number
  conflictingRouteIndex: number
  reason: FeasibilityReason
}

export type LivePhase = 'preparation' | 'stay' | 'transit' | 'event' | 'finished'

export interface LiveStatus {
  phase: LivePhase
  title: string
  route: Route
  toRoute?: Route
  routeIndex: number
  countdownMinutes: number | null
  detail: string
  isLate: boolean
}

export interface StayFix {
  routeId: string
  routeName: string
  stayMinutes: number
  reductionMinutes: number
  newStayMinutes: number
  fullyResolves: boolean
}

export interface ConflictSuggestions {
  conflictRouteName: string
  conflictRouteId: string | null
  shortfallMinutes: number
  stayFix: StayFix | null
  anchorShiftMinutes: number
}

export interface DeletedSnapshot {
  type: 'route' | 'trip' | 'alternative'
  tripId?: string
  routes?: Route[]
  detachedRoutes?: Route[]
  layout?: Record<string, CanvasPosition>
  alternatives?: RouteAlternative[]
  routeName?: string
  trip?: Trip
  index?: number
  activeTripId?: string | null
  alternative?: RouteAlternative
  alternativeIndex?: number
}

export interface TransportMeta {
  icon: string
  name: string
  color: string
  gradient: string
}

export interface CardTheme {
  name: string
  card: string
  cardDark: string
  notes: string
  badge: string
  dot: string
  description: string
}

export interface ModalState {
  type: 'confirm' | 'alert'
  title: string
  message: string
  onConfirm?: () => void
  confirmLabel?: string
  tone?: 'danger' | 'primary'
}

export interface ToastState {
  message: string
  action: { label: string; onClick: () => void } | null
}
