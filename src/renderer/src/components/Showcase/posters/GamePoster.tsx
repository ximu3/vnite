import { useEffect, useRef, useState } from 'react'
import { GameNavCM } from '~/components/contextMenu/GameNavCM'
import { AddCollectionDialog } from '~/components/dialog/AddCollectionDialog'
import { PlayTimeEditorDialog } from '~/components/Game/Config/ManageMenu/PlayTimeEditorDialog'
import { GamePropertiesDialog } from '~/components/Game/Config/Properties'
import { InformationDialog } from '~/components/Game/Overview/Information/InformationDialog'
import { CalculateStorageSizeDialog } from '~/components/Game/Overview/Record/CalculateStorageSizeDialog'
import { BatchGameNavCM } from '~/components/GameBatchEditor/BatchGameNavCM'
import { selectIsBatchMode, useGameBatchEditorStore } from '~/components/GameBatchEditor/store'
import { useDragContext } from '~/components/Showcase/CollectionGames'
import { ContextMenu, ContextMenuTrigger } from '~/components/ui/context-menu'
import { useConfigState } from '~/hooks'
import { useGameCollectionStore, useGameRegistry } from '~/stores/game'
import { cn } from '~/utils'
import {
  attachClosestEdge,
  calPreviewOffset,
  combine,
  createPortal,
  draggable,
  DropIndicator,
  dropTargetForElements,
  extractClosestEdge,
  invariant,
  setCustomNativeDragPreview,
  type Edge,
  type PreviewState
} from '~/utils/dnd-utills'
import { GamePosterContent } from './GamePosterContent'

function Preview({
  title,
  transparentBackground = false
}: {
  title: string
  transparentBackground?: boolean
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'relative w-[148px] aspect-[2/3] rounded-lg',
        'border-4 border-dashed border-primary',
        !transparentBackground && 'bg-background'
      )}
    >
      <div className="absolute top-[25%] z-20 flex justify-center pointer-events-none w-full h-[50%]">
        <div className="text-accent-foreground w-[90%] text-center break-words whitespace-normal overflow-hidden">
          {title}
        </div>
      </div>
    </div>
  )
}

export function GamePoster({
  gameId,
  groupId,
  className,
  dragScenario,
  parentGap = 0,
  position = 'center',
  showRemoveFromRecent = false
}: {
  gameId: string
  groupId?: string
  className?: string
  dragScenario?: string
  parentGap?: number
  position?: 'right' | 'left' | 'center'
  showRemoveFromRecent?: boolean
}): React.JSX.Element {
  const gameName = useGameRegistry((state) => state.gameMetaIndex[gameId]?.name ?? '')
  const [nsfwBlurLevel] = useConfigState('appearances.nsfwBlurLevel')
  const reorderGamesInCollection = useGameCollectionStore((state) => state.reorderGamesInCollection)
  const collectionId = groupId?.split(':')[1]
  const [isAddCollectionDialogOpen, setIsAddCollectionDialogOpen] = useState(false)
  const [isPlayTimeEditorDialogOpen, setIsPlayTimeEditorDialogOpen] = useState(false)
  const [isInformationDialogOpen, setIsInformationDialogOpen] = useState(false)
  const [isPropertiesDialogOpen, setIsPropertiesDialogOpen] = useState(false)
  const [isStorageSizeDialogOpen, setIsStorageSizeDialogOpen] = useState(false)
  const { setIsDraggingGlobal } = useDragContext()
  const ref_ = useRef<HTMLDivElement>(null)
  const [closestEdge, setClosestEdge] = useState<Edge | null>(null)
  const [dragging, setDragging] = useState<boolean>(false)
  const [previewState, setPreviewState] = useState<PreviewState>({ type: 'idle' })
  const isBatchMode = useGameBatchEditorStore(selectIsBatchMode)

  useEffect(() => {
    if (!dragScenario || !collectionId) return

    const el = ref_.current
    invariant(el)

    return combine(
      draggable({
        element: el,
        onGenerateDragPreview({ nativeSetDragImage }) {
          setCustomNativeDragPreview({
            getOffset: calPreviewOffset(0.66, 0.66),
            render({ container }) {
              setPreviewState({ type: 'preview', container })
              return (): void => setPreviewState({ type: 'idle' })
            },
            nativeSetDragImage
          })
        },
        getInitialData: () => ({ dragScenario: dragScenario, uuid: gameId }),
        onDragStart: () => {
          setIsDraggingGlobal(true)
          setDragging(true)
        },
        onDrop: () => {
          setTimeout(() => {
            setIsDraggingGlobal(false)
          }, 500)
          setTimeout(() => {
            setIsDraggingGlobal(true)
          }, 750)
          setTimeout(() => {
            setIsDraggingGlobal(false)
          }, 1000)
          setDragging(false)
        }
      }),
      dropTargetForElements({
        element: el,
        canDrop: ({ source }) => source.data.dragScenario === dragScenario,
        getData: ({ input, element }) => {
          // your base data you want to attach to the drop target
          const data = { uuid: gameId }
          // this will 'attach' the closest edge to your `data` object
          return attachClosestEdge(data, { input, element, allowedEdges: ['right', 'left'] })
        },
        onDrag({ self, source }) {
          if (source.element === el) {
            setClosestEdge(null)
            return
          }
          const closestEdge = extractClosestEdge(self.data)
          setClosestEdge(closestEdge)
        },
        onDragLeave: () => setClosestEdge(null),
        onDrop: ({ self, source }): void => {
          reorderGamesInCollection(
            collectionId,
            source.data.uuid as string,
            self.data.uuid as string,
            extractClosestEdge(self.data) === 'left' ? 'front' : 'back'
          )
          setClosestEdge(null)
        }
      })
    )
  }, [dragScenario, collectionId, gameId, reorderGamesInCollection, setIsDraggingGlobal])

  const posterBody = (
    <div className="relative">
      <GamePosterContent
        gameId={gameId}
        nsfwBlurLevel={nsfwBlurLevel}
        groupId={groupId}
        className={className}
      />
    </div>
  )

  return (
    <div ref={ref_} className="relative overflow-visible select-none">
      {dragging ? (
        <Preview title={gameName} transparentBackground={true} />
      ) : (
        <ContextMenu>
          <ContextMenuTrigger asChild>{posterBody}</ContextMenuTrigger>

          {/* Switch context menu based on batch mode */}
          {isBatchMode ? (
            <BatchGameNavCM openAddCollectionDialog={() => setIsAddCollectionDialogOpen(true)} />
          ) : (
            <GameNavCM
              gameId={gameId}
              openAddCollectionDialog={() => setIsAddCollectionDialogOpen(true)}
              openInformationEditorDialog={() => setIsInformationDialogOpen(true)}
              openPlayTimeEditorDialog={() => setIsPlayTimeEditorDialogOpen(true)}
              openStorageSizeEditorDialog={() => setIsStorageSizeDialogOpen(true)}
              openPropertiesDialog={() => setIsPropertiesDialogOpen(true)}
              showRemoveFromRecent={showRemoveFromRecent}
            />
          )}
        </ContextMenu>
      )}

      {isAddCollectionDialogOpen && (
        <AddCollectionDialog gameIds={[gameId]} setIsOpen={setIsAddCollectionDialogOpen} />
      )}
      {isInformationDialogOpen && (
        <InformationDialog
          gameId={gameId}
          isOpen={isInformationDialogOpen}
          setIsOpen={setIsInformationDialogOpen}
        />
      )}
      {isPlayTimeEditorDialogOpen && (
        <PlayTimeEditorDialog gameId={gameId} setIsOpen={setIsPlayTimeEditorDialogOpen} />
      )}
      {isPropertiesDialogOpen && (
        <GamePropertiesDialog
          gameId={gameId}
          isOpen={isPropertiesDialogOpen}
          setIsOpen={setIsPropertiesDialogOpen}
        />
      )}
      {isStorageSizeDialogOpen && (
        <CalculateStorageSizeDialog
          gameId={gameId}
          isOpen={isStorageSizeDialogOpen}
          setIsOpen={setIsStorageSizeDialogOpen}
        />
      )}

      {closestEdge && (
        <DropIndicator
          edge={closestEdge}
          gap={closestEdge === position ? '16px' : `${parentGap}px`}
        />
      )}
      {previewState.type === 'preview'
        ? createPortal(<Preview title={gameName} />, previewState.container)
        : null}
    </div>
  )
}
