import { NSFWBlurLevel } from '@appTypes/models'
import defaultBackground from '@assets/defaultBackground.png'
import { useLocation } from '@tanstack/react-router'
import { CrossfadeImage } from '@ui/cross-fade-image'
import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { useTheme } from '~/components/ThemeProvider'
import { useConfigState, useGameState } from '~/hooks'
import { useLibraryStore } from '~/pages/Library/store'
import { useAttachmentStore } from '~/stores'
import { getRecentGameIds, useGameCollectionStore, useGameRegistry } from '~/stores/game'
import { cn } from '~/utils'
import {
  GAME_DETAIL_BACKGROUND_FADE_END,
  GAME_DETAIL_BACKGROUND_TOP,
  getGameDetailBackgroundLeft
} from '~/utils/game-background'

// eslint-disable-next-line
export const useLightStore = create<{
  refreshId: number
  refresh: () => void
}>((set) => ({
  refreshId: 0,
  refresh: () => set((state) => ({ refreshId: state.refreshId + 1 }))
}))

export function Light(): React.JSX.Element {
  const { pathname } = useLocation()
  const [gameId, setGameId] = useState<string>('')
  const [imageUrl, setImageUrl] = useState<string>('')
  const getGameCollectionValue = useGameCollectionStore((state) => state.getGameCollectionValue)
  const collections = useGameCollectionStore((state) => state.documents)
  const gameMetaIndex = useGameRegistry((state) => state.gameMetaIndex)
  const [customBackground] = useConfigState('appearances.background.customBackground')
  const [darkGlassBlur] = useConfigState('appearances.glass.dark.blur')
  const [darkGlassOpacity] = useConfigState('appearances.glass.dark.opacity')
  const [lightGlassBlur] = useConfigState('appearances.glass.light.blur')
  const [lightGlassOpacity] = useConfigState('appearances.glass.light.opacity')
  const [glassBlur, setGlassBlur] = useState(darkGlassBlur)
  const [glassOpacity, setGlassOpacity] = useState(darkGlassOpacity)
  const [nsfwBlurLevel] = useConfigState('appearances.nsfwBlurLevel')
  const [nsfw] = useGameState(gameId, 'apperance.nsfw')
  const detailBackgroundRef = useRef<HTMLDivElement>(null)
  const parallaxContainerRef = useRef<HTMLDivElement>(null)
  const libraryBarWidth = useLibraryStore((state) => state.libraryBarWidth)
  const { isDark } = useTheme()
  const refreshId = useLightStore((state) => state.refreshId)

  const [showHeaderImage] = useConfigState('appearances.gameDetail.showHeaderImage')
  const [gameGlassBackgroundImage] = useConfigState('appearances.gameDetail.glassBackgroundImage')

  const backgroundInfo = useAttachmentStore((state) => {
    if (imageUrl.startsWith('attachment://game/')) {
      return state.attachments.game?.[gameId]?.[`images/${gameGlassBackgroundImage}.webp`]
    }
    return customBackground
      ? state.attachments.config?.media?.[`background-${isDark ? 'dark' : 'light'}.webp`]
      : undefined
  })

  useEffect(() => {
    // Set initial background based on the current theme
    if (isDark) {
      setGlassBlur(darkGlassBlur)
      setGlassOpacity(darkGlassOpacity)
    } else {
      setGlassBlur(lightGlassBlur)
      setGlassOpacity(lightGlassOpacity)
    }
  }, [isDark, darkGlassBlur, darkGlassOpacity, lightGlassBlur, lightGlassOpacity])

  const getGameBackgroundUrl = (id: string): string => {
    const { getAttachmentInfo } = useAttachmentStore.getState()
    const info = getAttachmentInfo('game', id, `images/${gameGlassBackgroundImage}.webp`)
    return `attachment://game/${id}/images/${gameGlassBackgroundImage}.webp?t=${info?.timestamp}`
  }

  const getCustomBackgroundUrl = (): string => {
    const { getAttachmentInfo } = useAttachmentStore.getState()
    const info = getAttachmentInfo(
      'config',
      'media',
      `background-${isDark ? 'dark' : 'light'}.webp`
    )
    if (info?.error && isDark) {
      return defaultBackground
    }
    return `attachment://config/media/background-${isDark ? 'dark' : 'light'}.webp?t=${info?.timestamp}`
  }

  const getRecentGameId = (): string => getRecentGameIds(1)[0] || ''

  const updateBackgroundImage = (newUrl: string, newGameId: string = ''): void => {
    if (newUrl === imageUrl) return

    setImageUrl(newUrl)
    if (newGameId) setGameId(newGameId)
  }

  const updateRecentGameBackgroundImage = (): void => {
    const recentGameId = getRecentGameId()
    if (recentGameId) {
      updateBackgroundImage(getGameBackgroundUrl(recentGameId), recentGameId)
      return
    }

    updateBackgroundImage(defaultBackground)
    setGameId('')
  }

  // Use requestAnimationFrame for smoother updates
  let ticking = false

  // Handle scroll events
  useEffect(() => {
    const handleScroll = (e: Event): void => {
      // Get the scroll element
      const scrollElement = e.target as HTMLElement

      // Calculate the scroll position, limiting the minimum value to 0 (to prevent scrolling up beyond the top)
      const currentScrollY = Math.max(0, scrollElement.scrollTop)

      // Use requestAnimationFrame to optimize performance
      if (!ticking) {
        window.requestAnimationFrame(() => {
          // Directly update the parallax background position
          if (parallaxContainerRef.current) {
            parallaxContainerRef.current.style.transform = `translateY(-${currentScrollY * 1.1}px)`
          }
          ticking = false
        })
        ticking = true
      }
    }

    // Handle custom scroll events dispatched by game components
    const handleGameScroll = (e: CustomEvent): void => {
      const currentScrollY = e.detail?.scrollY || 0

      // Use requestAnimationFrame to optimize performance
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (parallaxContainerRef.current) {
            parallaxContainerRef.current.style.transform = `translateY(-${currentScrollY * 1.2}px)`
          }
          ticking = false
        })
        ticking = true
      }
    }

    // Listen for custom scroll events
    window.addEventListener('game-scroll', handleGameScroll as EventListener)

    // Listen for gameDetail scroll events
    document.addEventListener('scroll', handleScroll)

    // Listen for scroll events on all elements marked as scrollable
    document.querySelectorAll('.scrollable-content').forEach((el) => {
      el.addEventListener('scroll', handleScroll)
    })

    return (): void => {
      window.removeEventListener('game-scroll', handleGameScroll as EventListener)
      document.removeEventListener('scroll', handleScroll)
      document.querySelectorAll('.scrollable-content').forEach((el) => {
        el.removeEventListener('scroll', handleScroll)
      })
    }
  }, [])

  // Update background image based on the current route
  useEffect(() => {
    if (pathname.includes('/library/games/')) {
      const currentGameId = pathname.split('/games/')[1]?.split('/')[0]
      updateBackgroundImage(getGameBackgroundUrl(currentGameId), currentGameId)
    } else if (pathname.includes('/library/collections')) {
      const currentCollectionId = pathname.split('/collections/')[1]?.split('/')[0]

      if (!currentCollectionId) {
        if (customBackground) {
          updateBackgroundImage(getCustomBackgroundUrl())
        } else {
          updateRecentGameBackgroundImage()
        }
        return
      }

      const currentGameId = getGameCollectionValue(currentCollectionId, 'games')[0]
      if (currentGameId) {
        updateBackgroundImage(getGameBackgroundUrl(currentGameId), currentGameId)
      }
    } else {
      if (customBackground) {
        updateBackgroundImage(getCustomBackgroundUrl())
        return
      }

      updateRecentGameBackgroundImage()
    }
  }, [
    pathname,
    getGameCollectionValue,
    collections,
    gameMetaIndex,
    customBackground,
    isDark,
    refreshId,
    gameGlassBackgroundImage,
    backgroundInfo
  ])

  // Update CSS variables for glass effect
  useEffect(() => {
    document.documentElement.style.setProperty('--glass-opacity', glassOpacity * 100 + '%')
    document.documentElement.style.setProperty('--glass-blur', `${glassBlur}px`)
  }, [glassOpacity, glassBlur])

  // Check if the game detail page background should be shown
  const isGameDetailRoute = pathname.includes('/library/games/') && gameId !== ''

  return (
    <div className="absolute top-0 left-0 w-full h-full pointer-events-none -z-10">
      {/* Game detail page specific background layer - only shown on games route */}
      {isGameDetailRoute && (
        <div
          ref={detailBackgroundRef}
          className={cn('absolute overflow-hidden', 'will-change-transform')}
          style={{
            left: `${getGameDetailBackgroundLeft(libraryBarWidth)}px`,
            top: `${GAME_DETAIL_BACKGROUND_TOP}px`,
            width: `calc(100% - ${getGameDetailBackgroundLeft(libraryBarWidth)}px)`,
            height: `calc(100% - ${GAME_DETAIL_BACKGROUND_TOP}px)`,
            zIndex: 15,
            clipPath: 'inset(0 0 0 0)' // Ensure content does not overflow this container
          }}
        >
          {/* Internal container for parallax scrolling effect */}
          <div
            ref={parallaxContainerRef}
            style={{
              width: '100%',
              height: '100%',
              maskImage: `linear-gradient(to bottom, black 30%, transparent ${GAME_DETAIL_BACKGROUND_FADE_END * 100}%)`
            }}
          >
            {showHeaderImage ? (
              <CrossfadeImage
                src={imageUrl}
                className={cn(`w-full h-auto max-h-(--header-max-height) object-top object-cover`)}
                blur={nsfw && nsfwBlurLevel >= NSFWBlurLevel.BlurImage}
                duration={500}
                onError={() => {
                  const { setAttachmentError } = useAttachmentStore.getState()
                  if (customBackground) {
                    setAttachmentError('config', 'media', 'background.webp', true)
                  } else {
                    setAttachmentError('game', gameId, 'images/background.webp', true)
                  }
                }}
                style={{
                  maskImage: 'linear-gradient(to bottom, black 70%, transparent 100%)'
                }}
              />
            ) : (
              <div
                className={`w-full h-auto max-h-(--header-max-height) object-top object-cover`}
              ></div>
            )}
          </div>
        </div>
      )}

      {/* Glass effect layer */}
      <div
        className={cn(
          'absolute top-0 left-0 w-full h-full bg-background/[var(--glass-opacity)] backdrop-filter backdrop-blur-[var(--glass-blur)] z-10'
        )}
      ></div>

      {/* Background image layer */}
      <CrossfadeImage
        src={imageUrl}
        className="w-full h-full"
        duration={500}
        onError={() => {
          const { setAttachmentError } = useAttachmentStore.getState()
          if (customBackground) {
            setAttachmentError(
              'config',
              'media',
              `background-${isDark ? 'dark' : 'light'}.webp`,
              true
            )
          } else {
            setAttachmentError('game', gameId, 'images/background.webp', true)
          }
        }}
      />
    </div>
  )
}
