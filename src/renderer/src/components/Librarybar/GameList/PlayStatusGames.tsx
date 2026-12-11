import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@ui/accordion'
import { ScrollArea } from '@ui/scroll-area'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { GameSelectionProvider } from '~/components/GameBatchEditor/GameSelectionProvider'
import { LazyLoadComponent, trackWindowScroll } from 'react-lazy-load-image-component'
import { useConfigState } from '~/hooks'
import {
  filterGames,
  getAllValuesInKey,
  sortGames,
  useGameSortDependencies,
  useVisibleGameIds
} from '~/stores/game'
import { cn } from '~/utils'
import { GameNav } from '../GameNav'
import { useGameListStore, usePlayStatusOrderStore } from '../store'
import { AllGameComponent } from './AllGame'
import { GroupSortSummary } from './GroupSortSummary'
import { PlaceHolder } from './PlaceHolder'
import { RecentGames } from './RecentGames'

export function PlayStatusGamesComponent({
  scrollPosition
}: {
  scrollPosition: { x: number; y: number }
}): React.JSX.Element {
  const [sort] = useConfigState('game.gameList.sort')
  const [showAllGamesInGroup] = useConfigState('game.gameList.showAllGamesInGroup')
  const playStatusOrder = usePlayStatusOrderStore((s) => s.playStatusOrder)
  const visibleGameIds = useVisibleGameIds()

  const sortDependencies = useGameSortDependencies()
  const groups = useMemo(() => {
    const statuses = getAllValuesInKey('record.playStatus', visibleGameIds)
    return playStatusOrder
      .filter((status) => statuses.includes(status))
      .map((field) => {
        const gameIds = filterGames({ 'record.playStatus': [field] }, visibleGameIds)
        return {
          field,
          gameIds,
          sortedGameIds: gameIds.length > 0 ? sortGames(sort, gameIds) : gameIds
        }
      })
  }, [playStatusOrder, visibleGameIds, sort, sortDependencies])

  const setOpenValues = useGameListStore((s) => s.setOpenValues)
  const openValues = useGameListStore((s) => s.getOpenValues('record.playStatus'))
  const handleAccordionChange = (v: string[]): void => {
    setOpenValues('record.playStatus', v)
  }

  const { t } = useTranslation('game')

  return (
    <ScrollArea className={cn('w-full h-full pr-3 -mr-3 pt-1 pb-1')}>
      {groups.length > 0 ? (
        <Accordion
          key={`record.playStatus`}
          value={openValues}
          onValueChange={handleAccordionChange}
          type="multiple"
          className={cn('w-full text-xs flex flex-col gap-2')}
        >
          {/* Recent Games */}
          <RecentGames />
          {/* Split games into their respective play status */}
          {groups.map(({ field, gameIds, sortedGameIds }) => {
            if (gameIds.length === 0) return <></>

            return (
              <AccordionItem key={field} value={field}>
                <AccordionTrigger className={cn('text-xs p-1 pl-2')}>
                  <div className={cn('flex flex-row items-center justify-start gap-1')}>
                    <div className={cn('text-xs')}>{t(`utils:game.playStatus.${field}`)}</div>
                    <GroupSortSummary gameIds={gameIds} sort={sort} />
                  </div>
                </AccordionTrigger>
                <AccordionContent className={cn('rounded-none pt-1 flex flex-col gap-1')}>
                  <GameSelectionProvider
                    scopeId={`sidebar:record.playStatus:${field}`}
                    orderedGameIds={sortedGameIds}
                  >
                    {sortedGameIds.map((game) => (
                      <LazyLoadComponent
                        key={game}
                        threshold={300}
                        scrollPosition={scrollPosition}
                        placeholder={
                          <PlaceHolder gameId={game} groupId={`record.playStatus:${field}`} />
                        }
                      >
                        <GameNav key={game} gameId={game} groupId={`record.playStatus:${field}`} />
                      </LazyLoadComponent>
                    ))}
                  </GameSelectionProvider>
                </AccordionContent>
              </AccordionItem>
            )
          })}
          {/* All Games */}
          {showAllGamesInGroup && <AllGameComponent scrollPosition={scrollPosition} />}
        </Accordion>
      ) : (
        <Accordion
          key={`record.playStatus_no`}
          type="multiple"
          className={cn('w-full text-xs flex flex-col gap-2')}
          defaultValue={['all', 'recentGames']}
        >
          <RecentGames />
          <AllGameComponent scrollPosition={scrollPosition} />
        </Accordion>
      )}
    </ScrollArea>
  )
}

export const PlayStatusGames = trackWindowScroll(PlayStatusGamesComponent)
