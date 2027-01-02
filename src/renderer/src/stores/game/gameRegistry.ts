import { create } from 'zustand'

export interface GameMetaInfo {
  name: string
  originalName?: string
  sortName?: string
  genres?: string[]
  addDate?: string
  lastRunDate?: string
  hideFromRecentGames?: boolean
  score?: number
  scoreSource?: string | null
  nsfw?: boolean
  gamePath?: string
}

interface GameRegistry {
  // Stores only the game ID and minimal metadata, not the full data
  gameIds: string[]
  gameMetaIndex: Record<string, GameMetaInfo>
  // game-local may report gamePath before the main game document is registered.
  pendingGameMetaIndex: Record<string, Partial<GameMetaInfo>>

  // Registry Management Methods
  initializeGames: (metadata: Record<string, GameMetaInfo>) => void
  initializeGamePaths: (paths: Record<string, string>) => void
  registerGame: (gameId: string, metaInfo: GameMetaInfo) => void
  unregisterGame: (gameId: string) => void
  updateGameMeta: (gameId: string, metaInfo: Partial<GameMetaInfo>) => void

  // games loaded state (phase 2 loading complete)
  gamesLoaded: boolean
  setGamesLoaded: (value: boolean) => void

  // Tracks changes to sort inputs that do not update the metadata index.
  sortDataVersion: number
  invalidateGameSort: () => void
}

function mergeRegisteredGames(
  state: GameRegistry,
  metadata: Record<string, GameMetaInfo>
): Pick<GameRegistry, 'gameMetaIndex' | 'pendingGameMetaIndex'> {
  const gameMetaIndex = { ...state.gameMetaIndex }
  const pendingGameMetaIndex = { ...state.pendingGameMetaIndex }

  for (const [gameId, metaInfo] of Object.entries(metadata)) {
    // Merge any earlier game-local metadata into the formal registry entry on first game registration.
    gameMetaIndex[gameId] = {
      ...gameMetaIndex[gameId],
      ...pendingGameMetaIndex[gameId],
      ...metaInfo
    }
    delete pendingGameMetaIndex[gameId]
  }

  return { gameMetaIndex, pendingGameMetaIndex }
}

export const useGameRegistry = create<GameRegistry>((set) => ({
  gameIds: [],
  gameMetaIndex: {},
  pendingGameMetaIndex: {},
  gamesLoaded: false,
  sortDataVersion: 0,
  invalidateGameSort: (): void => set((state) => ({ sortDataVersion: state.sortDataVersion + 1 })),

  initializeGames: (metadata): void =>
    set((state) => ({
      ...mergeRegisteredGames(state, metadata),
      gameIds: Object.keys(metadata)
    })),

  initializeGamePaths: (paths): void =>
    set((state) => {
      // Both databases load independently. Publish all paths in one registry update.
      const gameMetaIndex = { ...state.gameMetaIndex }
      const pendingGameMetaIndex = { ...state.pendingGameMetaIndex }
      for (const [gameId, gamePath] of Object.entries(paths)) {
        if (gameId in gameMetaIndex) {
          gameMetaIndex[gameId] = { ...gameMetaIndex[gameId], gamePath }
        } else {
          pendingGameMetaIndex[gameId] = { ...pendingGameMetaIndex[gameId], gamePath }
        }
      }
      return { gameMetaIndex, pendingGameMetaIndex }
    }),

  registerGame: (gameId, metaInfo): void =>
    set((state) => ({
      ...mergeRegisteredGames(state, { [gameId]: metaInfo }),
      gameIds: state.gameIds.includes(gameId) ? state.gameIds : [...state.gameIds, gameId]
    })),

  unregisterGame: (gameId): void =>
    set((state) => ({
      gameIds: state.gameIds.filter((id) => id !== gameId),
      gameMetaIndex: Object.fromEntries(
        Object.entries(state.gameMetaIndex).filter(([id]) => id !== gameId)
      ),
      pendingGameMetaIndex: Object.fromEntries(
        Object.entries(state.pendingGameMetaIndex).filter(([id]) => id !== gameId)
      )
    })),

  updateGameMeta: (gameId, metaInfo): void =>
    set((state) => {
      if (!(gameId in state.gameMetaIndex)) {
        // Store partial metadata in pending when game-local arrives before the main game document.
        return {
          pendingGameMetaIndex: {
            ...state.pendingGameMetaIndex,
            [gameId]: {
              ...state.pendingGameMetaIndex[gameId],
              ...metaInfo
            }
          }
        }
      }

      return {
        gameMetaIndex: {
          ...state.gameMetaIndex,
          [gameId]: {
            ...state.gameMetaIndex[gameId],
            ...metaInfo
          }
        }
      }
    }),

  setGamesLoaded: (value): void => set({ gamesLoaded: value })
}))
