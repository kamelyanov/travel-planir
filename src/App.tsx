import { useCallback, useEffect, useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { useTripStore } from './store/useTripStore'
import { useNow } from './hooks/useNow'
import { useColorTheme } from './hooks/useColorTheme'
import { getTimeConflicts, getLiveStatus } from './utils/timeUtils'
import { isChecklistRelevant } from './lib/routeStatus'
import { getEdgeDescriptor } from './lib/alternatives'
import { wasTripCelebrated } from './lib/tripHistory'
import { scrollToCheckpoint } from './lib/scrollTo'
import type { Selection } from './types/canvas'
import { ModalDialog } from './components/ui/ModalDialog'
import { Toast } from './components/ui/Toast'
import { TripCanvas } from './components/canvas/TripCanvas'
import { TopBar } from './components/hud/TopBar'
import { TripSummaryPanel } from './components/hud/TripSummaryPanel'
import { InspectorPanel } from './components/hud/InspectorPanel'
import { ChecklistPanel } from './components/hud/ChecklistPanel'
import { ActionDock } from './components/hud/ActionDock'
import { NowBadge } from './components/hud/NowBadge'
import { LiveTripScreen } from './components/hud/LiveTripScreen'
import { PostTripScreen } from './components/hud/PostTripScreen'
import { StartScreen } from './components/hud/StartScreen'

function App() {
  const trips = useTripStore((state) => state.trips)
  const activeTripId = useTripStore((state) => state.activeTripId)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [summaryOpen, setSummaryOpen] = useState(true)
  const [checklistOpen, setChecklistOpen] = useState(false)
  const [tripKey, setTripKey] = useState<string | null>(null)
  const [liveOpen, setLiveOpen] = useState(false)
  const [postTripDismissed, setPostTripDismissed] = useState(false)
  const now = useNow()
  const { themeId, setThemeId } = useColorTheme()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const action = params.get('action')
    if (action === 'new' || action === 'demo') {
      const store = useTripStore.getState()
      if (action === 'new') store.createTrip()
      else store.createDemoTrip()
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      const key = event.key.toLowerCase()
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) useTripStore.getState().redo()
        else useTripStore.getState().undo()
      } else if (key === 'y') {
        event.preventDefault()
        useTripStore.getState().redo()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const activeTrip = trips.find((trip) => trip.id === activeTripId) || null

  if (activeTrip && tripKey !== activeTrip.id) {
    setTripKey(activeTrip.id)
    setSelection(null)
    setSummaryOpen(true)
    setChecklistOpen(false)
    setLiveOpen(false)
    setPostTripDismissed(false)
  }

  const routes = activeTrip?.routes || []
  const conflictsCount = activeTrip ? getTimeConflicts(routes).length : 0
  const checklistTotal = activeTrip?.checklist?.length || 0
  const checklistDone = activeTrip?.checklist?.filter((item) => item.done).length || 0
  const checklistRelevant = activeTrip ? isChecklistRelevant(activeTrip) : false

  const validSelection: Selection | null = (() => {
    if (!activeTrip || !selection) return null
    if (selection.kind === 'route') {
      const isMainRoute = routes.some((route) => route.id === selection.id)
      const isDetachedRoute = (activeTrip.detachedRoutes || []).some((route) => route.id === selection.id)
      const isAlternativeRoute = (activeTrip.alternatives || []).some((alternative) =>
        alternative.routes.some((route) => route.id === selection.id)
      )
      return isMainRoute || isDetachedRoute || isAlternativeRoute ? selection : null
    }
    return getEdgeDescriptor(activeTrip, selection.id) ? selection : null
  })()

  const handleSelectionChange = useCallback((next: Selection | null) => {
    setSelection(next)
    if (next) setSummaryOpen(false)
  }, [])

  const handleToggleSummary = useCallback(() => {
    setSelection(null)
    setChecklistOpen(false)
    setSummaryOpen((value) => !value)
  }, [])

  const handleToggleChecklist = useCallback(() => {
    setSelection(null)
    setSummaryOpen(false)
    setChecklistOpen((value) => !value)
  }, [])

  const handleCloseInspector = useCallback(() => setSelection(null), [])
  const handleCloseSummary = useCallback(() => setSummaryOpen(false), [])
  const handleAddRoute = useCallback((routeId: string) => {
    setSelection({ kind: 'route', id: routeId })
    window.setTimeout(() => scrollToCheckpoint(routeId), 80)
  }, [])

  const showInspector = Boolean(activeTrip && validSelection)
  const showChecklist = Boolean(activeTrip && !validSelection && checklistOpen && checklistRelevant)
  const showSummary = Boolean(activeTrip && !validSelection && !showChecklist && summaryOpen)
  const showPostTrip = Boolean(
    activeTrip
    && !postTripDismissed
    && getLiveStatus(activeTrip, now)?.phase === 'finished'
    && !wasTripCelebrated(activeTrip.id)
  )

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-canvas text-ink transition-colors duration-300" style={{ backgroundColor: 'rgb(var(--color-canvas))' }}>
      <ModalDialog />
      <Toast />

      {activeTrip ? (
        <>
          <div className="absolute inset-0 z-0">
            <ReactFlowProvider>
              <TripCanvas
                trip={activeTrip}
                now={now}
                selection={validSelection}
                sidePanelOpen={showInspector || showChecklist || showSummary}
                onSelectionChange={handleSelectionChange}
              />
            </ReactFlowProvider>
          </div>

          <TopBar
            trip={activeTrip}
            conflictsCount={conflictsCount}
            summaryOpen={showSummary}
            checklistOpen={showChecklist}
            checklistRelevant={checklistRelevant}
            checklistDone={checklistDone}
            checklistTotal={checklistTotal}
            themeId={themeId}
            onThemeChange={setThemeId}
            onToggleSummary={handleToggleSummary}
            onToggleChecklist={handleToggleChecklist}
          />

          {(showInspector || showChecklist || showSummary) && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 right-3 top-[72px] z-30 sm:right-4 sm:top-[76px] md:inset-x-auto md:right-5 md:top-[84px]">
              <div className="pointer-events-auto h-full overflow-y-auto md:h-auto md:overflow-visible rounded-t-3xl md:rounded-t-none">
                <div className="md:hidden mx-auto mt-2 mb-1 h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
                {showInspector && validSelection && (
                  <InspectorPanel
                    trip={activeTrip}
                    selection={validSelection}
                    onSelect={handleSelectionChange}
                    onClose={handleCloseInspector}
                  />
                )}
                {!showInspector && showChecklist && <ChecklistPanel trip={activeTrip} />}
                {!showInspector && !showChecklist && showSummary && (
                  <TripSummaryPanel trip={activeTrip} conflictsCount={conflictsCount} onClose={handleCloseSummary} onOpenLive={() => setLiveOpen(true)} />
                )}
              </div>
            </div>
          )}

          {liveOpen && (
            <LiveTripScreen trip={activeTrip} onClose={() => setLiveOpen(false)} />
          )}

          {showPostTrip && (
            <PostTripScreen trip={activeTrip} onClose={() => setPostTripDismissed(true)} />
          )}

          <NowBadge trip={activeTrip} onOpen={() => setLiveOpen(true)} />
          <ActionDock trip={activeTrip} onAddRoute={handleAddRoute} />
        </>
      ) : (
        <>
          <TopBar
            trip={null}
            conflictsCount={0}
            summaryOpen={false}
            checklistOpen={false}
            checklistRelevant={false}
            checklistDone={0}
            checklistTotal={0}
            themeId={themeId}
            onThemeChange={setThemeId}
            onToggleSummary={handleToggleSummary}
            onToggleChecklist={handleToggleChecklist}
          />
          <StartScreen />
        </>
      )}
    </div>
  )
}

export default App
