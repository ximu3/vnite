import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@ui/accordion'
import { ScrollArea } from '@ui/scroll-area'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { GameSelectionProvider } from '~/components/GameBatchEditor/GameSelectionProvider'
import { LazyLoadComponent, trackWindowScroll } from 'react-lazy-load-image-component'
import { CollectionCM } from '~/components/contextMenu/CollectionCM'
import { useConfigState } from '~/hooks'
import { useGameCollectionStore } from '~/stores'
import { sortGames, useGameSortDependencies, useVisibleGameIds } from '~/stores/game'
import { cn } from '~/utils'
import { GameNav } from '../GameNav'
import { useGameListStore } from '../store'
import { AllGameComponent } from './AllGame'
import { GroupSortSummary } from './GroupSortSummary'
import { PlaceHolder } from './PlaceHolder'
import { RecentGames } from './RecentGames'

export function CollectionComponent({
  scrollPosition
}: {
  scrollPosition: { x: number; y: number }
}): React.JSX.Element {
  const [sort] = useConfigState('game.gameList.sort')
  const [overrideCollectionSort] = useConfigState('game.gameList.overrideCollectionSort')
  const collections = useGameCollectionStore((state) => state.documents)
  const visibleGameIds = useVisibleGameIds()
  const defaultValues = [...Object.keys(collections), '__empty__', 'all', 'recentGames']
  const [showAllGamesInGroup] = useConfigState('game.gameList.showAllGamesInGroup')

  const setOpenValues = useGameListStore((s) => s.setOpenValues)
  const openValues = useGameListStore((s) => s.getOpenValues('collection'))
  const handleAccordionChange = (v: string[]): void => {
    const valid = v.filter((key) => defaultValues.includes(key)) // Remove the zombie key in storge
    setOpenValues('collection', valid)
  }
  const { t } = useTranslation('game')

  // Sort collections by the sort field
  const sortedCollections = useMemo(() => {
    return Object.entries(collections).sort(([, a], [, b]) => a.sort - b.sort)
  }, [collections])

  const collectedGameIds = useMemo(
    () => new Set(Object.values(collections).flatMap((c) => c.games)),
    [collections]
  )
  const visibleGameIdSet = useMemo(() => new Set(visibleGameIds), [visibleGameIds])

  const uncollectedGameIds = useMemo(() => {
    return visibleGameIds.filter((id) => !collectedGameIds.has(id))
  }, [visibleGameIds, collectedGameIds])

  const sortDependencies = useGameSortDependencies()
  const { collectionGroups, sortedUncollectedGameIds } = useMemo(
    () => ({
      collectionGroups: sortedCollections.map(([key, value]) => {
        const gameIds = value.games.filter((gameId) => visibleGameIdSet.has(gameId))
        const sortedGameIds =
          overrideCollectionSort && gameIds.length > 0 ? sortGames(sort, gameIds) : gameIds
        return { key, value, gameIds, sortedGameIds }
      }),
      sortedUncollectedGameIds: sortGames(sort, uncollectedGameIds)
    }),
    [
      sortedCollections,
      visibleGameIdSet,
      overrideCollectionSort,
      sort,
      uncollectedGameIds,
      sortDependencies
    ]
  )

  return (
    <ScrollArea className={cn('w-full h-full pr-3 -mr-3 pt-1 pb-1')}>
      {defaultValues.length > 2 ? (
        <Accordion
          key={'collection'}
          type="multiple"
          value={openValues}
          onValueChange={handleAccordionChange}
          className={cn('min-w-0 text-xs flex flex-col gap-2')}
        >
          {/* Recent Games */}
          <RecentGames />
          {/* Split games into their respective collections */}
          {collectionGroups.map(({ key, value, gameIds, sortedGameIds }) => {
            if (gameIds.length === 0) return <></>

            return (
              <AccordionItem key={key} value={key}>
                <CollectionCM collectionId={key}>
                  <AccordionTrigger className={cn('text-xs p-1 pl-2')}>
                    <div className={cn('flex flex-row items-center justify-start gap-1')}>
                      <div className={cn('text-xs')}>{value.name}</div>
                      <GroupSortSummary gameIds={gameIds} sort={sort} />
                    </div>
                  </AccordionTrigger>
                </CollectionCM>
                <AccordionContent className={cn('rounded-none pt-1 flex flex-col gap-1 w-full')}>
                  <GameSelectionProvider
                    scopeId={`sidebar:collection:${key}`}
                    orderedGameIds={sortedGameIds}
                  >
                    {sortedGameIds.map((game) => (
                      <LazyLoadComponent
                        key={game}
                        threshold={300}
                        scrollPosition={scrollPosition}
                        placeholder={<PlaceHolder gameId={game} groupId={`collection:${key}`} />}
                      >
                        <GameNav key={game} gameId={game} groupId={`collection:${key}`} />
                      </LazyLoadComponent>
                    ))}
                  </GameSelectionProvider>
                </AccordionContent>
              </AccordionItem>
            )
          })}
          {uncollectedGameIds.length > 0 && (
            <AccordionItem key={'__empty__'} value={'__empty__'}>
              <AccordionTrigger className={cn('text-xs p-1 pl-2')}>
                <div className={cn('flex flex-row items-center justify-start gap-1')}>
                  <div className={cn('text-xs')}>{t('list.empty.collection')}</div>
                  <GroupSortSummary gameIds={uncollectedGameIds} sort={sort} />
                </div>
              </AccordionTrigger>
              <AccordionContent className={cn('rounded-none pt-1 flex flex-col gap-1 w-full')}>
                <GameSelectionProvider
                  scopeId="sidebar:uncollected"
                  orderedGameIds={sortedUncollectedGameIds}
                >
                  {sortedUncollectedGameIds.map((game) => (
                    <LazyLoadComponent
                      key={game}
                      threshold={300}
                      scrollPosition={scrollPosition}
                      placeholder={<PlaceHolder gameId={game} groupId={'all'} />}
                    >
                      <GameNav key={game} gameId={game} groupId={'all'} />
                    </LazyLoadComponent>
                  ))}
                </GameSelectionProvider>
              </AccordionContent>
            </AccordionItem>
          )}
          {/* All Games */}
          {showAllGamesInGroup && <AllGameComponent scrollPosition={scrollPosition} />}
        </Accordion>
      ) : (
        <Accordion
          key={'collection-no'}
          type="multiple"
          value={openValues}
          onValueChange={handleAccordionChange}
          className={cn('w-full text-xs flex flex-col gap-2 ')}
        >
          <RecentGames />
          <AllGameComponent scrollPosition={scrollPosition} />
        </Accordion>
      )}
    </ScrollArea>
  )
}

export const Collection = trackWindowScroll(CollectionComponent)
