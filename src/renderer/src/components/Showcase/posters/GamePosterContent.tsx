import { useNavigate } from '@tanstack/react-router'
import { memo, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { NSFWBlurLevel } from '@appTypes/models'
import { HoverCardAnimation } from '~/components/animations/HoverCard'
import { useGameBatchEditorStore } from '~/components/GameBatchEditor/store'
import { useGameSelection } from '~/components/GameBatchEditor/useGameSelection'
import { GameImage } from '~/components/ui/game-image'
import { useConfigState } from '~/hooks'
import { useRunningGames } from '~/pages/Library/store'
import { getGameStore, useGameRegistry } from '~/stores/game'
import { cn, navigateToGame } from '~/utils'
import { PlayButton } from './PlayButton'

interface GamePosterContentProps {
  gameId: string
  nsfwBlurLevel: NSFWBlurLevel
  groupId?: string
  className?: string
}

function GamePosterOverlay({
  gameId,
  groupId,
  isSelected,
  onSelect
}: {
  gameId: string
  groupId?: string
  isSelected: boolean
  onSelect: (event: MouseEvent) => void
}): React.JSX.Element {
  const { t } = useTranslation('game')
  const playTime = getGameStore(gameId)((state) => state.getValue('record.playTime'))
  const lastRunDate = useGameRegistry((state) => state.gameMetaIndex[gameId]?.lastRunDate)
  const isRunning = useRunningGames((state) => state.runningGames.includes(gameId))
  const [showPlayButtonOnPoster] = useConfigState('appearances.showcase.showPlayButtonOnPoster')

  return (
    <div
      className={cn(
        'absolute inset-x-0 bottom-0 h-full bg-accent/50',
        'transition-opacity duration-300 ease-in-out',
        'flex flex-col p-[10px] text-accent-foreground',
        isSelected
          ? 'opacity-100'
          : 'opacity-0 group-hover:opacity-100 starting:group-hover:opacity-0',
        'overflow-hidden'
      )}
    >
      {/* Multi-select dot */}
      <div
        className={cn(
          'absolute left-2 top-2 shadow-md z-20 rounded-full w-4 h-4 flex items-center justify-center cursor-pointer',
          'transition-colors duration-200',
          isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted/70 hover:bg-muted/90'
        )}
        onClick={onSelect}
      >
        {isSelected && <span className="icon-[mdi--check] w-3 h-3" />}
      </div>

      {/* Play button */}
      <div className="absolute inset-0 flex items-center justify-center flex-grow">
        {showPlayButtonOnPoster && !isSelected && (
          <PlayButton type={isRunning ? 'stop' : 'play'} gameId={gameId} groupId={groupId} />
        )}
      </div>

      {/* Game info */}
      <div className="flex flex-col gap-2 mt-auto text-xs font-semibold select-none">
        {/* Play time */}
        <div className="flex flex-row items-center justify-start gap-2">
          <span className="icon-[mdi--access-time] w-4 h-4"></span>
          <div>
            {playTime
              ? t('utils:format.gameTime', { time: playTime })
              : t('showcase.gameCard.noPlayRecord')}
          </div>
        </div>

        {/* Last run time */}
        <div className="flex flex-row items-center justify-start gap-2">
          <span className="icon-[mdi--calendar-blank-outline] w-4 h-4"></span>
          <div>
            {lastRunDate
              ? t('utils:format.niceDate', { date: new Date(lastRunDate) })
              : t('showcase.gameCard.neverRun')}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Shared poster content for showcase views, including the cover, title, and hover controls.
 *
 * AllGames re-renders as its visible row range changes during scrolling.
 * Memo skips those repeated renders for posters with unchanged props, improving
 * scrolling performance in the homepage's virtualized grid.
 */
export const GamePosterContent = memo(function GamePosterContent({
  gameId,
  nsfwBlurLevel,
  groupId,
  className
}: GamePosterContentProps): React.JSX.Element {
  const navigate = useNavigate()
  const name = useGameRegistry((state) => state.gameMetaIndex[gameId]?.name ?? '')
  const useGameStore = getGameStore(gameId)
  const gameName = useGameStore((state) => state.getValue('metadata.name'))
  const nsfw = useGameStore((state) => state.getValue('apperance.nsfw'))

  // Batch selection state and shared range-selection handling
  const isSelected = useGameBatchEditorStore((state) => !!state.selectedGamesMap[gameId])

  // Range selection can activate a poster before its first hover.
  const [hasActivated, setHasActivated] = useState(isSelected)
  if (isSelected && !hasActivated) setHasActivated(true)

  // Modifier clicks select games; normal clicks keep the existing navigation.
  const { handleSelect, handleGameClick } = useGameSelection(gameId, {
    onNormalClick: () => navigateToGame(navigate, gameId, groupId || 'all')
  })

  const hideTitle = nsfw && nsfwBlurLevel >= NSFWBlurLevel.BlurImageAndTitle
  const obfuscatedName = hideTitle
    ? btoa(String.fromCharCode(...new TextEncoder().encode(name))).slice(0, name.length)
    : ''

  return (
    <div
      className="flex flex-col items-center justify-center gap-[8px] cursor-pointer group"
      onClick={handleGameClick}
      onMouseEnter={hasActivated ? undefined : () => setHasActivated(true)}
    >
      <div
        className={cn(
          'rounded-lg shadow-md',
          'transition-all duration-300 ease-in-out',
          isSelected
            ? 'ring-2 ring-primary'
            : 'ring-0 ring-border group-hover:ring-2 group-hover:ring-primary',
          'relative overflow-hidden group'
        )}
      >
        <HoverCardAnimation>
          <GameImage
            draggable="false"
            gameId={gameId}
            type="cover"
            blur={nsfw && nsfwBlurLevel >= NSFWBlurLevel.BlurImage}
            blurType="poster"
            alt={gameId}
            className={cn(
              'w-[148px] aspect-[2/3] cursor-pointer select-none object-cover rounded-lg',
              className
            )}
            fallback={
              <div
                className={cn(
                  'w-[148px] aspect-[2/3] cursor-pointer object-cover flex items-center justify-center bg-muted/50',
                  className
                )}
              >
                <div className="p-1 font-bold truncate select-none">{gameName}</div>
              </div>
            }
          />
        </HoverCardAnimation>

        {/* Hover overlay */}
        {hasActivated && (
          <GamePosterOverlay
            gameId={gameId}
            groupId={groupId}
            isSelected={isSelected}
            onSelect={handleSelect}
          />
        )}
      </div>

      <div className="text-xs text-foreground truncate cursor-pointer select-none hover:underline w-[148px] text-center decoration-foreground">
        {hideTitle ? (
          <>
            <span className="block group-hover:hidden truncate">{obfuscatedName}</span>
            <span className="hidden group-hover:block truncate">{name}</span>
          </>
        ) : (
          name
        )}
      </div>
    </div>
  )
})
