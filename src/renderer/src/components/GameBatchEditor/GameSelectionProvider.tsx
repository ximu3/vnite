import { useEffect, useMemo, type ReactNode } from 'react'
import { useGameBatchEditorStore, type SelectionScope } from './store'
import { GameSelectionContext } from './useGameSelection'

export function GameSelectionProvider({
  scopeId,
  orderedGameIds,
  enableSelectAll = false,
  children
}: SelectionScope & { enableSelectAll?: boolean; children: ReactNode }): React.JSX.Element {
  const value = useMemo(() => ({ scopeId, orderedGameIds }), [scopeId, orderedGameIds])

  // Keyboard shortcut handling
  useEffect(() => {
    // Only the main list handles Ctrl+A. Sidebar and recent lists can be mounted alongside it.
    if (!enableSelectAll) return

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (!e.ctrlKey || e.key !== 'a') return

      // Check if any dialog element is active
      const isDialogActive =
        document.querySelector('dialog[open]') !== null ||
        document.querySelector('.modal.active') !== null ||
        document.querySelector('[role="dialog"]') !== null

      // When a dialog is open, do not execute shortcut key functions
      if (isDialogActive) return

      // Ctrl + A select all games
      e.preventDefault()
      useGameBatchEditorStore.getState().updateSelection({ gameIds: orderedGameIds, mode: 'add' })
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [enableSelectAll, orderedGameIds])

  // Removing a list (including collapsed accordion content) invalidates its anchor.
  useEffect(() => () => useGameBatchEditorStore.getState().clearSelectionAnchor(scopeId), [scopeId])

  // Reordering preserves the anchor; filtering or deleting it does not.
  useEffect(() => {
    const store = useGameBatchEditorStore.getState()
    if (
      store.selectionAnchor?.scopeId === scopeId &&
      !orderedGameIds.includes(store.selectionAnchor.gameId)
    ) {
      store.clearSelectionAnchor(scopeId)
    }
  }, [scopeId, orderedGameIds])

  return <GameSelectionContext.Provider value={value}>{children}</GameSelectionContext.Provider>
}
