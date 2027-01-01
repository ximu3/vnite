export interface BangumiSubject {
  rating: {
    score: number
    total: number
  }
  id: number
  type: number
  name: string
  name_cn: string
  summary: string
  air_date: string
  date: string
  images: {
    large: string
    common: string
    medium: string
    small: string
    grid: string
  }
  staff: Array<{
    name: string
    role: string
  }>
  tags: Array<{
    name: string
    count: number
  }>
  url: string
  infobox: Array<{
    key: string
    value: any
  }>
}

export interface BangumiSearchResult {
  data: Array<{
    id: number
    name: string
    name_cn: string
    date?: string | null
    infobox?: BangumiSubject['infobox']
  }>
}
