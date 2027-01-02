import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@ui/accordion'
import { ScrollArea } from '@ui/scroll-area'
import { useTranslation } from 'react-i18next'
import { GameSelectionProvider } from '~/components/GameBatchEditor/GameSelectionProvider'
import { LazyLoadComponent, trackWindowScroll } from 'react-lazy-load-image-component'
import { useConfigState } from '~/hooks'
import { searchGames, useSortedGames } from '~/stores/game'
import { cn } from '~/utils'
import { GameNav } from '../GameNav'
import { GroupSortSummary } from './GroupSortSummary'
import { PlaceHolder } from './PlaceHolder'

export function SearchComponent({
  query,
  scrollPosition
}: {
  query: string
  scrollPosition: { x: number; y: number }
}): React.JSX.Element {
  const [sort] = useConfigState('game.gameList.sort')
  const { t } = useTranslation('game')
  const games = useSortedGames(sort, searchGames(query))
  return (
    <ScrollArea className={cn('w-full h-full pr-3 -mr-3 pt-1 pb-1')}>
      <Accordion
        type="multiple"
        defaultValue={['all']}
        className={cn('w-full text-xs flex flex-col gap-2')}
      >
        <AccordionItem value="all">
          <AccordionTrigger className={cn('text-xs p-1 pl-2')}>
            <div className={cn('flex flex-row items-center justify-start gap-1')}>
              <div className={cn('text-xs')}>{t('list.search.results')}</div>
              <GroupSortSummary gameIds={games} sort={sort} />
            </div>
          </AccordionTrigger>
          <AccordionContent className={cn('rounded-none pt-1 flex flex-col gap-1')}>
            <GameSelectionProvider scopeId="sidebar:search" orderedGameIds={games}>
              {games.map((game) => (
                <LazyLoadComponent
                  key={game}
                  threshold={300}
                  scrollPosition={scrollPosition}
                  placeholder={<PlaceHolder gameId={game} groupId={'0'} />}
                >
                  <GameNav key={game} gameId={game} groupId={'0'} />
                </LazyLoadComponent>
              ))}
            </GameSelectionProvider>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </ScrollArea>
  )
}
export const Search = trackWindowScroll(SearchComponent)
