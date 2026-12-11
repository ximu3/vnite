import { DEFAULT_CONFIG_VALUES } from '@appTypes/models'
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useConfigStore } from '../config'
import { useGameRegistry } from './gameRegistry'
import { sortGames } from './gameUtils'

type GameSort = Parameters<typeof sortGames>[0]

export function useGameSortDependencies(): object {
  const sortData = useGameRegistry(
    useShallow(({ gameIds, gameMetaIndex, sortDataVersion }) => [
      gameIds,
      gameMetaIndex,
      sortDataVersion
    ])
  )
  const sortConfig = useConfigStore(
    useShallow(({ documents, initialized }) => {
      const config = initialized ? documents : DEFAULT_CONFIG_VALUES
      return [
        config.general?.language ?? DEFAULT_CONFIG_VALUES.general.language,
        config.game?.sortNameFallback ?? DEFAULT_CONFIG_VALUES.game.sortNameFallback,
        ...(config.game?.playStatusSortOrder ?? DEFAULT_CONFIG_VALUES.game.playStatusSortOrder)
      ]
    })
  )

  return useMemo(() => ({ sortData, sortConfig }), [sortData, sortConfig])
}

export function useSortedGames(sort: GameSort | null, gameIds: string[]): string[] {
  const sortDependencies = useGameSortDependencies()
  // Search and filter results can recreate the same ID list on each render.
  const stableGameIds = useShallow((ids: string[]) => ids)(gameIds)

  return useMemo(
    () => (sort ? sortGames(sort, stableGameIds) : stableGameIds),
    [sort, stableGameIds, sortDependencies]
  )
}
