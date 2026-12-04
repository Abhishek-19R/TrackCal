import React from 'react'
import { Check, Clock, Flame, Scale, TrendingDown, TrendingUp } from 'lucide-react'
import { Button } from '../ui/Button.tsx'
import type { DailyMealsSummaryResponse, MealType } from '../../types/meal.ts'
import type { WeightLogResponse } from '../../types/weight.ts'

export interface InsightsRowProps {
  weightHistory: WeightLogResponse[]
  dailyData: DailyMealsSummaryResponse | null
  onOpenLogWeight: () => void
}

const MEAL_SLOTS: { key: MealType; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
]

export const InsightsRow: React.FC<InsightsRowProps> = ({
  weightHistory,
  dailyData,
  onOpenLogWeight,
}) => {
  const recent = [...weightHistory]
    .slice(0, 7)
    .sort((a, b) => a.date.localeCompare(b.date))

  const hasRealTrend = recent.length >= 2
  const latestWeight = weightHistory.length > 0 ? weightHistory[0] : null

  // Compute SVG points for real data, or use a realistic ghosted sample preview
  const width = 420
  const height = 130
  const padX = 12
  const padY = 18

  let pathD = ''
  let areaD = ''
  let points: { x: number; y: number }[] = []
  let deltaKg = 0

  if (hasRealTrend) {
    const values = recent.map((w) => w.weight_kg)
    const minVal = Math.min(...values)
    const maxVal = Math.max(...values)
    const range = Math.max(0.3, maxVal - minVal)
    deltaKg = values[values.length - 1] - values[0]

    points = values.map((val, idx) => ({
      x: padX + (idx / (values.length - 1)) * (width - padX * 2),
      y: padY + (1 - (val - minVal) / range) * (height - padY * 2 - 10),
    }))

    pathD = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ')
    areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${height - 10} L ${points[0].x.toFixed(1)} ${height - 10} Z`
  } else {
    // Realistic sample preview curve when < 2 logs exist
    pathD =
      'M 12 36 C 68 38, 98 48, 148 52 C 198 56, 228 46, 278 62 C 328 78, 368 82, 408 92'
    areaD = `${pathD} L 408 120 L 12 120 Z`
    points = [
      { x: 12, y: 36 },
      { x: 78, y: 42 },
      { x: 148, y: 52 },
      { x: 214, y: 50 },
      { x: 278, y: 62 },
      { x: 344, y: 80 },
      { x: 408, y: 92 },
    ]
  }

  const activeSlotsCount = MEAL_SLOTS.filter((slot) =>
    Boolean(dailyData?.meals.find((m) => m.meal_type === slot.key && m.items.length > 0))
  ).length

  return (
    <section
      aria-label="Weekly Insights and Meal Slots"
      className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-6"
    >
      {/* Left Card: 7-Day Weight Trend SVG Area Chart */}
      <div className="bg-white rounded-2xl bento-shadow border border-slate-100/90 p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">7-Day Weight Trend</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {latestWeight ? (
                <>
                  Current:{' '}
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {latestWeight.weight_kg} kg
                  </span>{' '}
                  <span className="text-slate-400">
                    ({Math.round(latestWeight.weight_kg * 2.20462)} lbs)
                  </span>
                </>
              ) : (
                <span>Sample preview — log 2+ weights to chart your trend</span>
              )}
            </p>
          </div>

          {hasRealTrend ? (
            <span
              className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full tabular-nums ${
                deltaKg <= 0
                  ? 'text-emerald-700 bg-emerald-50'
                  : 'text-amber-700 bg-amber-50'
              }`}
            >
              {deltaKg <= 0 ? (
                <TrendingDown className="w-3.5 h-3.5" />
              ) : (
                <TrendingUp className="w-3.5 h-3.5" />
              )}
              {deltaKg > 0 ? '+' : ''}
              {deltaKg.toFixed(1)} kg this week
            </span>
          ) : (
            <Button variant="outline" size="sm" onClick={onOpenLogWeight} leftIcon={<Scale className="w-3.5 h-3.5" />}>
              Log Weight
            </Button>
          )}
        </div>

        <div className={`w-full h-36 mt-1 ${hasRealTrend ? '' : 'opacity-50'}`}>
          <svg
            className="w-full h-full overflow-visible"
            preserveAspectRatio="none"
            viewBox={`0 0 ${width} ${height}`}
            aria-label="7-day weight trend area chart"
          >
            <defs>
              <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <line stroke="#F1F5F9" strokeWidth="1" x1="0" x2={width} y1="25" y2="25" />
            <line stroke="#F1F5F9" strokeWidth="1" x1="0" x2={width} y1="65" y2="65" />
            <line stroke="#F1F5F9" strokeWidth="1" x1="0" x2={width} y1="105" y2="105" />

            <path d={areaD} fill="url(#weightAreaGrad)" />
            <path
              d={pathD}
              fill="none"
              stroke="#10b981"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="3"
              strokeDasharray={hasRealTrend ? undefined : '5 5'}
            />
            {points.map((pt, idx) => {
              const isLast = idx === points.length - 1
              return (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={isLast ? 5 : 4}
                  fill={isLast ? '#10b981' : '#ffffff'}
                  stroke={isLast ? '#ffffff' : '#10b981'}
                  strokeWidth="2.5"
                />
              )
            })}
          </svg>
        </div>

        <div className="flex justify-between text-[11px] font-medium text-slate-400 mt-2 px-1">
          {hasRealTrend ? (
            recent.map((entry, idx) => (
              <span
                key={entry.id}
                className={idx === recent.length - 1 ? 'text-emerald-600 font-bold' : ''}
              >
                {idx === recent.length - 1 ? 'Latest' : entry.date.slice(5)}
              </span>
            ))
          ) : (
            <>
              <span>Day 1</span>
              <span>Day 2</span>
              <span>Day 3</span>
              <span>Day 4</span>
              <span>Day 5</span>
              <span>Day 6</span>
              <span className="text-emerald-600 font-bold">Today</span>
            </>
          )}
        </div>
      </div>

      {/* Right Card: Meal Streak & Daily Slot Completion Tracker */}
      <div className="bg-white rounded-2xl bento-shadow border border-slate-100/90 p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Meal Streak &amp; Daily Slots</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeSlotsCount} of 4 meal slots logged today
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 px-3.5 py-1.5 rounded-full">
            <Flame className="w-4 h-4 text-amber-500 fill-amber-500/30" />
            <span className="text-xs font-bold tabular-nums">
              {activeSlotsCount > 0 ? `${activeSlotsCount}/4 active today` : 'Start today'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {MEAL_SLOTS.map((slot) => {
            const meal = dailyData?.meals.find((m) => m.meal_type === slot.key)
            const isLogged = Boolean(meal && meal.items.length > 0)

            return (
              <div
                key={slot.key}
                className={`flex flex-col items-center justify-center p-4 rounded-2xl border text-center transition-colors ${
                  isLogged
                    ? 'bg-emerald-50/60 border-emerald-200/70'
                    : 'bg-slate-50 border-slate-200/80'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center mb-2 ${
                    isLogged ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {isLogged ? <Check className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                </div>
                <span className="text-sm font-semibold text-slate-800">{slot.label}</span>
                <span
                  className={`text-[11px] font-medium mt-0.5 ${
                    isLogged ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                >
                  {isLogged ? `${meal?.items.length} logged` : 'Pending'}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
