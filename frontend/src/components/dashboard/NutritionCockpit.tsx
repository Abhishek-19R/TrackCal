import React, { useEffect, useState } from 'react'
import { Camera, Droplet, Minus, Plus } from 'lucide-react'
import { Badge } from '../ui/Badge.tsx'
import type { DailyTargets } from '../../context/AppContext.tsx'
import type { UserSettingsResponse } from '../../types/user.ts'
import { useCountUp } from '../../utils/useCountUp.ts'

export interface NutritionCockpitProps {
  totals: {
    calories: number
    protein_g: number
    carbs_g: number
    fat_g: number
    fiber_g?: number
  }
  targets: DailyTargets
  userSettings: UserSettingsResponse | null
  devUserId: string
  dateStr: string
  onOpenAiScan: () => void
}

type MacroKey = 'protein' | 'carbs' | 'fats' | 'fiber'

const GLASS_ML = 250

export const NutritionCockpit: React.FC<NutritionCockpitProps> = ({
  totals,
  targets,
  userSettings,
  devUserId,
  dateStr,
  onOpenAiScan,
}) => {
  const [hoveredMacro, setHoveredMacro] = useState<MacroKey | null>(null)
  const [lockedMacro, setLockedMacro] = useState<MacroKey | null>(null)

  const activeMacro = lockedMacro ?? hoveredMacro

  const hydrationStorageKey = `nutritrack_hydration_${devUserId}_${dateStr}`
  const [waterMl, setWaterMl] = useState<number>(() => {
    if (typeof window === 'undefined') return 0
    try {
      const saved = localStorage.getItem(hydrationStorageKey)
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0
    } catch {
      return 0
    }
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const saved = localStorage.getItem(hydrationStorageKey)
      setWaterMl(saved ? Math.max(0, parseInt(saved, 10) || 0) : 0)
    } catch {
      setWaterMl(0)
    }
  }, [hydrationStorageKey])

  const updateWater = (nextMl: number) => {
    const clamped = Math.max(0, Math.min(nextMl, 10000))
    setWaterMl(clamped)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(hydrationStorageKey, String(clamped))
      } catch {
        // Ignore storage errors
      }
    }
  }

  const calorieTarget = Math.max(1, targets.calories)
  const rawRemaining = calorieTarget - totals.calories
  const isOverTarget = rawRemaining < 0
  const remainingCalories = Math.abs(Math.round(rawRemaining))
  const caloriePct = Math.min(Math.round((totals.calories / calorieTarget) * 100), 100)

  const animatedRemaining = Math.round(useCountUp(remainingCalories))
  const animatedEaten = Math.round(useCountUp(Math.round(totals.calories)))

  // Outer Macro Quadrant Tracks (r=102, circumference=640.88, quadrant=160.22, arc=144, gap=16.22)
  const outerRadius = 102
  const outerCirc = 2 * Math.PI * outerRadius
  const quadrantArc = 144
  const quadrantStep = outerCirc / 4

  // Inner Calorie Ring (r=78, circumference=490.09)
  const innerRadius = 78
  const innerCirc = 2 * Math.PI * innerRadius
  const innerOffset = innerCirc - (innerCirc * caloriePct) / 100

  const waterTarget = Math.max(GLASS_ML, targets.water_ml || 2000)
  const totalGlasses = Math.min(Math.max(Math.round(waterTarget / GLASS_ML), 8), 10)
  const filledGlasses = Math.floor(waterMl / GLASS_ML)
  const waterPct = Math.min((waterMl / waterTarget) * 100, 100)

  // Bottle liquid translateY: y=92 (empty, translateY=78px) -> y=14 (full, translateY=0px)
  const bottleTranslateY = Math.round(78 - (78 * waterPct) / 100)

  const todayDisplay = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

  const macroConfigs: {
    key: MacroKey
    label: string
    current: number
    target: number
    kcalPerGram: number
    color: string
    textClass: string
    barClass: string
    hoverClasses: string
    offsetIndex: number
  }[] = [
    {
      key: 'protein',
      label: 'Protein',
      current: totals.protein_g,
      target: Math.max(1, targets.protein_g),
      kcalPerGram: 4,
      color: '#10b981',
      textClass: 'text-emerald-600',
      barClass: 'bg-[#10b981]',
      hoverClasses: 'hover:bg-emerald-50/40 hover:border-emerald-200',
      offsetIndex: 0,
    },
    {
      key: 'carbs',
      label: 'Carbs',
      current: totals.carbs_g,
      target: Math.max(1, targets.carbs_g),
      kcalPerGram: 4,
      color: '#f59e0b',
      textClass: 'text-amber-500',
      barClass: 'bg-[#f59e0b]',
      hoverClasses: 'hover:bg-amber-50/40 hover:border-amber-200',
      offsetIndex: 1,
    },
    {
      key: 'fats',
      label: 'Fats',
      current: totals.fat_g,
      target: Math.max(1, targets.fat_g),
      kcalPerGram: 9,
      color: '#f43f5e',
      textClass: 'text-rose-500',
      barClass: 'bg-[#f43f5e]',
      hoverClasses: 'hover:bg-rose-50/40 hover:border-rose-200',
      offsetIndex: 2,
    },
    {
      key: 'fiber',
      label: 'Fiber',
      current: totals.fiber_g || 0,
      target: 35,
      kcalPerGram: 2,
      color: '#14b8a6',
      textClass: 'text-teal-500',
      barClass: 'bg-[#14b8a6]',
      hoverClasses: 'hover:bg-teal-50/40 hover:border-teal-200',
      offsetIndex: 3,
    },
  ]

  const activeConfig = macroConfigs.find((m) => m.key === activeMacro) || null

  const toggleMacroLock = (key: MacroKey) => {
    setLockedMacro((prev) => (prev === key ? null : key))
  }

  return (
    <section
      aria-label="Nutrition Cockpit"
      className="bg-white rounded-3xl bento-shadow p-6 md:p-8 border border-slate-100/90"
    >
      {/* Cockpit Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              {todayDisplay}
            </p>
            {userSettings?.is_custom_override ? (
              <Badge variant="purple" size="sm">Manual Override</Badge>
            ) : userSettings?.bmr_estimate ? (
              <Badge variant="emerald" size="sm">Mifflin–St Jeor</Badge>
            ) : (
              <Badge variant="slate" size="sm">Baseline Defaults</Badge>
            )}
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight mt-1">
            Today&apos;s Nutrition Cockpit
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenAiScan}
          className="inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm px-5 py-3 rounded-full shadow-sm transition-all active:scale-95 self-start sm:self-center cursor-pointer"
        >
          <Camera className="w-4 h-4" />
          <span>AI Snap / Quick Log</span>
        </button>
      </div>

      {/* Cockpit Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 items-center">
        {/* Left/Center: Interactive Multi-Ring / Segmented Calorie & Macro Dial */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="relative w-64 h-64 flex items-center justify-center select-none">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
              {/* Outer Macro Quadrant Tracks */}
              {macroConfigs.map((macro) => (
                <circle
                  key={`track-${macro.key}`}
                  cx="120"
                  cy="120"
                  r={outerRadius}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={`${quadrantArc} ${outerCirc - quadrantArc}`}
                  strokeDashoffset={-(macro.offsetIndex * quadrantStep)}
                />
              ))}

              {/* Interactive Macro Progress Segments */}
              {macroConfigs.map((macro) => {
                const ratio = Math.min(macro.current / macro.target, 1)
                // Show a small 6px dot/cap when 0 so each segment is still clickable/hoverable
                const filledArc = Math.max(6, ratio * quadrantArc)
                const isSelected = activeMacro === macro.key
                const isDimmed = activeMacro !== null && !isSelected

                return (
                  <circle
                    key={`seg-${macro.key}`}
                    cx="120"
                    cy="120"
                    r={outerRadius}
                    fill="none"
                    stroke={macro.color}
                    strokeWidth={isSelected ? 18 : isDimmed ? 12 : 14}
                    strokeLinecap="round"
                    strokeDasharray={`${filledArc} ${outerCirc - filledArc}`}
                    strokeDashoffset={-(macro.offsetIndex * quadrantStep)}
                    opacity={isDimmed ? 0.3 : macro.current === 0 && !isSelected ? 0.35 : 1}
                    className="ring-transition cursor-pointer"
                    onMouseEnter={() => setHoveredMacro(macro.key)}
                    onMouseLeave={() => setHoveredMacro(null)}
                    onClick={() => toggleMacroLock(macro.key)}
                  />
                )
              })}

              {/* Inner Calorie Ring */}
              <circle
                cx="120"
                cy="120"
                r={innerRadius}
                fill="none"
                stroke="#F8FAF9"
                strokeWidth="10"
              />
              <circle
                cx="120"
                cy="120"
                r={innerRadius}
                fill="none"
                stroke={isOverTarget ? '#F43F5E' : '#10b981'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeOpacity={totals.calories > 0 ? 0.45 : 0.15}
                strokeDasharray={innerCirc}
                strokeDashoffset={innerOffset}
                className="ring-transition"
              />
            </svg>

            {/* Dynamic Center Readout */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-7 pointer-events-none">
              {activeConfig ? (
                <>
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider mb-0.5"
                    style={{ color: activeConfig.color }}
                  >
                    {activeConfig.label}
                  </span>
                  <span className="text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                    {Math.round(activeConfig.current)} / {Math.round(activeConfig.target)}g
                  </span>
                  <span className="text-xs font-semibold text-slate-500 mt-0.5 tabular-nums">
                    {Math.round(activeConfig.current * activeConfig.kcalPerGram)} kcal
                  </span>
                  <span
                    className="text-[11px] font-semibold mt-1 tabular-nums"
                    style={{ color: activeConfig.color }}
                  >
                    {Math.max(0, Math.round(activeConfig.target - activeConfig.current))}g remaining
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                    Daily Budget
                  </span>
                  <span
                    className={`text-3xl font-extrabold tracking-tight tabular-nums ${
                      isOverTarget ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    {animatedRemaining.toLocaleString()}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 mt-0.5">
                    {isOverTarget ? 'Kcal Over Goal' : 'Kcal Remaining'}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-600 mt-1 tabular-nums">
                    {caloriePct}% of daily goal
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Summary Pills */}
          <div className="flex items-center justify-center gap-3 mt-4 w-full">
            <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-full border border-slate-100">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-xs font-medium text-slate-500">Eaten</span>
              <span className="text-sm font-bold text-slate-900 tabular-nums">
                {animatedEaten.toLocaleString()} kcal
              </span>
            </div>
            <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-full border border-slate-100">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              <span className="text-xs font-medium text-slate-500">Goal</span>
              <span className="text-sm font-bold text-slate-900 tabular-nums">
                {targets.calories.toLocaleString()} kcal
              </span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Hover or tap any macro ring or card to inspect
          </p>
        </div>

        {/* Right Side: Interactive Macro Cards + Animated SVG Hydration Bottle */}
        <div className="lg:col-span-7 space-y-5">
          {/* Interactive Macros Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {macroConfigs.map((macro) => {
              const pct = Math.min(Math.round((macro.current / macro.target) * 100), 100)
              const remaining = Math.max(0, Math.round(macro.target - macro.current))
              const kcalContrib = Math.round(macro.current * macro.kcalPerGram)
              const isSelected = activeMacro === macro.key

              return (
                <button
                  key={macro.key}
                  type="button"
                  onMouseEnter={() => setHoveredMacro(macro.key)}
                  onMouseLeave={() => setHoveredMacro(null)}
                  onClick={() => toggleMacroLock(macro.key)}
                  className={`text-left bg-slate-50/70 rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
                    macro.hoverClasses
                  } ${
                    isSelected
                      ? '-translate-y-0.5 shadow-md border-slate-300 bg-white'
                      : 'border-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: macro.color }}
                      />
                      <span className="text-sm font-semibold text-slate-800">{macro.label}</span>
                    </div>
                    <span className={`text-xs font-bold tabular-nums ${macro.textClass}`}>
                      {Math.round(macro.current)} / {Math.round(macro.target)}g
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200/70 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${macro.barClass} rounded-full transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2 tabular-nums">
                    {remaining}g remaining &bull; {kcalContrib} kcal
                  </p>
                </button>
              )
            })}
          </div>

          {/* Animated SVG Hydration Bottle & Clickable 250ml Glasses */}
          <div className="bg-slate-50/70 rounded-2xl p-4 sm:p-5 border border-slate-100">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              {/* Animated SVG Hydration Bottle */}
              <div className="flex items-center gap-4 shrink-0">
                <div className="relative w-14 h-22 flex items-center justify-center">
                  <svg className="w-full h-full" viewBox="0 0 64 96" aria-hidden="true">
                    <defs>
                      <clipPath id="bottleClip">
                        <path d="M24 10H40V18C40 21 48 25 48 34V82C48 87.5228 43.5228 92 38 92H26C20.4772 92 16 87.5228 16 82V34C16 25 24 21 24 18V10Z" />
                      </clipPath>
                    </defs>
                    <rect fill="#94A3B8" height="6" rx="2" width="18" x="23" y="3" />
                    <path
                      d="M24 10H40V18C40 21 48 25 48 34V82C48 87.5228 43.5228 92 38 92H26C20.4772 92 16 87.5228 16 82V34C16 25 24 21 24 18V10Z"
                      fill="#FFFFFF"
                      stroke="#CBD5E1"
                      strokeWidth="2"
                    />
                    <g clipPath="url(#bottleClip)">
                      <g
                        className="bottle-fill-group"
                        style={{ transform: `translateY(${bottleTranslateY}px)` }}
                      >
                        <path
                          className="bottle-wave"
                          d="M0 6 Q 16 0, 32 6 T 64 6 T 96 6 T 128 6 V 96 H 0 Z"
                          fill="#14B8A6"
                          fillOpacity="0.35"
                        />
                        <path
                          className="bottle-wave"
                          d="M0 8 Q 16 14, 32 8 T 64 8 T 96 8 T 128 8 V 96 H 0 Z"
                          fill="#14B8A6"
                          fillOpacity="0.65"
                          style={{ animationDuration: '2.4s' }}
                        />
                      </g>
                    </g>
                    <path
                      d="M21 36V78"
                      stroke="#FFFFFF"
                      strokeLinecap="round"
                      strokeOpacity="0.7"
                      strokeWidth="2.5"
                    />
                  </svg>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">Hydration</h2>
                    <span className="text-xs font-bold text-teal-600 bg-teal-500/10 px-2 py-0.5 rounded-full tabular-nums">
                      {Math.round(waterPct)}%
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-700 mt-0.5 tabular-nums">
                    {waterMl.toLocaleString()} / {waterTarget.toLocaleString()} ml
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    {filledGlasses} of {totalGlasses} glasses (250ml)
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => updateWater(waterMl - GLASS_ML)}
                      disabled={waterMl <= 0}
                      aria-label="Remove 250ml water"
                      className="p-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateWater(waterMl + GLASS_ML)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 bg-teal-500/10 hover:bg-teal-500/20 px-2.5 py-1 rounded-full transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      250ml
                    </button>
                  </div>
                </div>
              </div>

              {/* Clickable 250ml Water Glasses */}
              <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-4 xl:grid-cols-8 gap-2 w-full">
                {Array.from({ length: totalGlasses }).map((_, idx) => {
                  const isFilled = idx < filledGlasses
                  return (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Glass ${idx + 1} of ${totalGlasses}`}
                      onClick={() =>
                        updateWater(
                          isFilled && idx === filledGlasses - 1
                            ? idx * GLASS_ML
                            : (idx + 1) * GLASS_ML
                        )
                      }
                      className={`h-11 rounded-xl flex items-center justify-center border transition-all active:scale-90 cursor-pointer ${
                        isFilled
                          ? 'bg-teal-500/15 border-teal-500/35 text-teal-600 shadow-2xs'
                          : 'bg-white border-slate-200 text-slate-300 hover:border-teal-300'
                      }`}
                    >
                      <Droplet
                        className={`w-4 h-4 ${isFilled ? 'fill-teal-500 text-teal-600' : ''}`}
                      />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
