import { useMemo, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Rectangle, XAxis, YAxis } from 'recharts'

import { Card, CardContent, CardHeader, CardTitle } from '@ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@ui/chart'
import { Label } from '@ui/label'
import { SettingsPopover } from '@ui/popover'
import { Switch } from '@ui/switch'
import { useConfigState } from '~/hooks'
import { useGameRegistry } from '~/stores/game'
import type { YearlyMonthlyPlayTime } from '~/stores/game/recordUtils'
import { getLocalizedMonth } from './dateUtils'

interface YearlyPlayTimeCardProps {
  year: number
  months: readonly YearlyMonthlyPlayTime[]
  onMonthClick: (month: number) => void
}

const MILLISECONDS_PER_HOUR = 3_600_000
const MIN_GAME_SHARE = 0.05
const MAX_VISIBLE_GAMES = 4

function getMonthlySegments({ playTime, playTimeByGame }: YearlyMonthlyPlayTime): {
  gameId: string
  playTime: number
}[] {
  const games = Object.entries(playTimeByGame).sort(
    ([, firstTime], [, secondTime]) => secondTime - firstTime
  )
  const minPlayTime = playTime * MIN_GAME_SHARE
  const segments: {
    gameId: string
    playTime: number
  }[] = []

  let otherPlayTime = 0
  for (const [gameId, gameTime] of games) {
    if (segments.length >= MAX_VISIBLE_GAMES || gameTime < minPlayTime) {
      otherPlayTime += gameTime
    } else {
      segments.push({ gameId, playTime: gameTime })
    }
  }

  // Place Other above the ranked games.
  if (otherPlayTime > 0) {
    segments.push({ gameId: 'others', playTime: otherPlayTime })
  }
  return segments
}

export function YearlyPlayTimeCard({
  year,
  months,
  onMonthClick
}: YearlyPlayTimeCardProps): React.JSX.Element {
  const { t } = useTranslation('record')
  const [stackPlayTimeByGame, setStackPlayTimeByGame] = useConfigState(
    'record.yearly.stackPlayTimeByGame'
  )
  const gameMetaIndex = useGameRegistry((state) => state.gameMetaIndex)

  const { monthlyPlayTimeChartData, stackKeys } = useMemo(() => {
    const monthlyPlayTimeChartData = months.map((month) => ({
      monthLabel: getLocalizedMonth(month.month, 'yearly'),
      playTime: month.playTime,
      totalHours: month.playTime / MILLISECONDS_PER_HOUR,
      segments: getMonthlySegments(month).map(({ gameId, playTime }, index) => ({
        label:
          gameId === 'others'
            ? t('yearly.chart.otherGames')
            : gameMetaIndex[gameId]?.name || gameId,
        color: `var(--chart-${index + 1})`,
        playTime,
        hours: playTime / MILLISECONDS_PER_HOUR // Convert to hours
      }))
    }))
    const stackSize = Math.max(
      0,
      ...monthlyPlayTimeChartData.map(({ segments }) => segments.length)
    )
    const stackKeys = Array.from({ length: stackSize }, (_, index) => `segments[${index}].hours`)
    return { monthlyPlayTimeChartData, stackKeys }
  }, [months, gameMetaIndex, t])
  type MonthlyPlayTimeChartItem = (typeof monthlyPlayTimeChartData)[number]

  const totalPlayTimeSeries = { label: t('yearly.stats.yearlyPlayTime'), color: 'var(--primary)' }
  const playTimeChartConfig: ChartConfig = stackPlayTimeByGame
    ? {}
    : { totalHours: totalPlayTimeSeries }

  const formatGameTime = (time: number): string => {
    return t('utils:format.gameTime', { time })
  }

  const handleBarClick = (_data: unknown, index: number): void => {
    onMonthClick(months[index].month)
  }

  return (
    <Card>
      <CardHeader className="flex flex-row">
        <CardTitle>{t('yearly.chart.monthlyPlayTime')}</CardTitle>
        <SettingsPopover>
          <Label className="justify-between gap-3 text-foreground">
            {t('yearly.chart.stackPlayTimeByGame')}
            <Switch checked={stackPlayTimeByGame} onCheckedChange={setStackPlayTimeByGame} />
          </Label>
        </SettingsPopover>
      </CardHeader>
      <CardContent className="pt-0">
        <ChartContainer key={year} config={playTimeChartConfig} className="h-[300px] w-full">
          <BarChart key={stackPlayTimeByGame ? 'stacked' : 'total'} data={monthlyPlayTimeChartData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="monthLabel" tickLine={false} axisLine={false} tickMargin={10} />
            <YAxis tickLine={false} axisLine={false} tickMargin={10} />
            <ChartTooltip
              content={(props) => {
                if (!stackPlayTimeByGame) {
                  return (
                    <ChartTooltipContent
                      {...props}
                      formatter={(value) =>
                        formatGameTime(Math.round(Number(value) * MILLISECONDS_PER_HOUR))
                      }
                    />
                  )
                }
                if (!props.active || !props.payload.length) return null

                const month: MonthlyPlayTimeChartItem = props.payload[0].payload
                return (
                  <ChartTooltipContent
                    {...props}
                    labelClassName="leading-loose"
                    labelFormatter={() =>
                      `${month.monthLabel}\n${t('yearly.stats.playTimeDesc', { time: month.playTime })}`
                    }
                    payload={month.segments.map(({ color, label, playTime }, index) => ({
                      dataKey: stackKeys[index],
                      color,
                      name: label,
                      value: formatGameTime(playTime),
                      payload: month
                    }))}
                  />
                )
              }}
            />
            {stackPlayTimeByGame ? (
              stackKeys.map((dataKey, index) => (
                <Bar
                  key={dataKey}
                  dataKey={dataKey}
                  stackId="monthlyPlayTime"
                  shape={(props: unknown) => {
                    const { payload, ...rectangle } = props as ComponentProps<typeof Rectangle> & {
                      payload: MonthlyPlayTimeChartItem
                    }
                    return (
                      <Rectangle
                        {...rectangle}
                        fill={payload.segments[index]?.color}
                        radius={index === payload.segments.length - 1 ? [2, 2, 0, 0] : 0}
                      />
                    )
                  }}
                  onClick={handleBarClick}
                  cursor="pointer"
                  isAnimationActive={false} // Disable animation to avoid distracting transitions in stacked bars.
                />
              ))
            ) : (
              <Bar
                dataKey="totalHours"
                name={totalPlayTimeSeries.label}
                fill={totalPlayTimeSeries.color}
                radius={[4, 4, 0, 0]}
                onClick={handleBarClick}
                cursor="pointer"
              />
            )}
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
