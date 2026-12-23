import { useCallback, useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { useTripStore } from './store/useTripStore'
import { useNow } from './hooks/useNow'
import { useColorTheme } from './hooks/useColorTheme'
import { getTimeConflicts } from './utils/timeUtils'
import { isChecklistRelevant } from './lib/routeStatus'
import { getEdgeDescriptor } from './lib/alternatives'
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
import { StartScreen } from './components/hud/StartScreen'

function App() {
  const trips = useTripStore((state) => state.trips)
  const activeTripId = useTripStore((state) => state.activeTripId)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [summaryOpen, setSummaryOpen] = useState(true)
  const [checklistOpen, setChecklistOpen] = useState(false)
  const [tripKey, setTripKey] = useState<string | null>(null)
  const now = useNow()
  const { themeId, setThemeId } = useColorTheme()

  const activeTrip = trips.find((trip) => trip.id === activeTripId) || null

  if (activeTrip && tripKey !== activeTrip.id) {
    setTripKey(activeTrip.id)
    setSelection(null)
    setSummaryOpen(true)
    setChecklistOpen(false)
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
            <div className="pointer-events-none absolute right-3 top-[72px] z-30 sm:right-4 sm:top-[76px] md:right-5 md:top-[84px]">
              <div className="pointer-events-auto">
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
                  <TripSummaryPanel trip={activeTrip} conflictsCount={conflictsCount} onClose={handleCloseSummary} />
                )}
              </div>
            </div>
          )}

          <NowBadge trip={activeTrip} />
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
