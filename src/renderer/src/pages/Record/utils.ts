import i18next from 'i18next'

const MONTH_KEYS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december'
] as const

/**
 * Get the localized month name for a report.
 *
 * @param monthIndex Zero-based month index.
 * @param report Report whose month labels to use.
 * @returns Localized month name, or empty string for an invalid index.
 */
export function getLocalizedMonth(monthIndex: number, report: 'monthly' | 'yearly'): string {
  const monthKey = MONTH_KEYS[monthIndex]
  return monthKey ? i18next.t(`record:${report}.months.${monthKey}`) : ''
}
