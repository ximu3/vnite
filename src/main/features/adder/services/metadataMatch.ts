import type { GameMetadata } from '@appTypes/utils'

type TitleMetadata = Pick<GameMetadata, 'name' | 'originalName'>

function normalizeTitle(title: string): string {
  return title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]+/gu, '')
}

function collectNormalizedTitles(metadata: TitleMetadata): Set<string> {
  const titles = new Set<string>()
  for (const raw of [metadata.name, metadata.originalName]) {
    if (!raw) continue
    const normalized = normalizeTitle(raw)
    if (normalized) {
      titles.add(normalized)
    }
  }
  return titles
}

/**
 * Verifies that supplemental metadata fetched by name refers to the same game
 * as the primary source metadata before merging missing fields.
 */
export function isMatchingSupplementalMetadata(
  baseMetadata: TitleMetadata,
  candidateMetadata: TitleMetadata
): boolean {
  const baseTitles = collectNormalizedTitles(baseMetadata)
  if (baseTitles.size === 0) {
    return false
  }

  for (const title of collectNormalizedTitles(candidateMetadata)) {
    if (baseTitles.has(title)) {
      return true
    }
  }

  return false
}
