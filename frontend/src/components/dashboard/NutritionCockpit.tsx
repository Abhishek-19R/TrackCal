import React, { useEffect, useState } from 'react'
import { Droplet, Minus, Plus } from 'lucide-react'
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
}

type MacroKey = 'protein' | 'carbs' | 'fats' | 'fiber'

const GLASS_ML = 250

export const NutritionCockpit: React.FC<NutritionCockpitProps> = ({
  totals,
  targets,
  userSettings,
  devUserId,
  dateStr,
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

  const outerRadius = 104
  const outerCirc = 2 * Math.PI * outerRadius
  const quadrantArc = 144
  const quadrantStep = outerCirc / 4

  const innerRadius = 82
  const innerCirc = 2 * Math.PI * innerRadius
  const innerOffset = innerCirc - (innerCirc * caloriePct) / 100

  const waterTarget = Math.max(GLASS_ML, targets.water_ml || 2000)
  const totalGlasses = Math.min(Math.max(Math.round(waterTarget / GLASS_ML), 8), 10)
  const filledGlasses = Math.floor(waterMl / GLASS_ML)
  const waterPct = Math.min((waterMl / waterTarget) * 100, 100)
  const bottleFillHeight = Math.round((44 * waterPct) / 100)
  const bottleFillY = 61 - bottleFillHeight

  const todayDisplay = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })

  const macroConfigs: {
    key: MacroKey
    label: string
    current: number
    target: number
    kcalPerGram: number
    color: string
    glowColor: string
    textClass: string
    barClass: string
    hoverBorder: string
    offsetIndex: number
  }[] = [
    {
      key: 'protein',
      label: 'Protein',
      current: totals.protein_g,
      target: Math.max(1, targets.protein_g),
      kcalPerGram: 4,
      color: '#10B981',
      glowColor: 'shadow-[0_0_8px_#10B981]',
      textClass: 'text-[#4edea3]',
      barClass: 'bg-[#10B981]',
      hoverBorder: 'hover:border-[#4edea3]/50',
      offsetIndex: 0,
    },
    {
      key: 'carbs',
      label: 'Carbs',
      current: totals.carbs_g,
      target: Math.max(1, targets.carbs_g),
      kcalPerGram: 4,
      color: '#F59E0B',
      glowColor: 'shadow-[0_0_8px_#FFB95F]',
      textClass: 'text-[#ffb95f]',
      barClass: 'bg-[#F59E0B]',
      hoverBorder: 'hover:border-[#ffb95f]/50',
      offsetIndex: 1,
    },
    {
      key: 'fats',
      label: 'Fats',
      current: totals.fat_g,
      target: Math.max(1, targets.fat_g),
      kcalPerGram: 9,
      color: '#F43F5E',
      glowColor: 'shadow-[0_0_8px_#FF7886]',
      textClass: 'text-[#ffb2b7]',
      barClass: 'bg-[#F43F5E]',
      hoverBorder: 'hover:border-[#ffb2b7]/50',
      offsetIndex: 2,
    },
    {
      key: 'fiber',
      label: 'Fiber',
      current: totals.fiber_g || 0,
      target: 35,
      kcalPerGram: 2,
      color: '#14B8A6',
      glowColor: 'shadow-[0_0_8px_#4EDEA3]',
      textClass: 'text-[#4edea3]',
      barClass: 'bg-[#14B8A6]',
      hoverBorder: 'hover:border-[#14B8A6]/50',
      offsetIndex: 3,
    },
  ]

  const activeConfig = macroConfigs.find((m) => m.key === activeMacro) || null

  const toggleMacroLock = (key: MacroKey) => {
    setLockedMacro((prev) => (prev === key ? null : key))
  }

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <p className="text-xs font-semibold text-[#4edea3] uppercase tracking-wider">
              Daily Biometric Ritual
            </p>
            {userSettings?.is_custom_override ? (
              <Badge variant="purple" size="sm">Manual Override</Badge>
            ) : userSettings?.bmr_estimate ? (
              <Badge variant="emerald" size="sm">Mifflin–St Jeor</Badge>
            ) : (
              <Badge variant="slate" size="sm">Baseline Defaults</Badge>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#dfe4e0] tracking-tight">
            Nutrition Cockpit
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs sm:text-sm text-[#bbcabf] font-medium">{todayDisplay}</span>
        </div>
      </div>

      {/* Hero Glassmorphic Bento Card */}
      <section
        aria-label="Nutrition Cockpit"
        className="glass-card rounded-[1.5rem] border border-[#3c4a42]/40 hover:border-[#3c4a42]/70 transition-colors duration-300 p-5 md:p-7 bento-shadow"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Interactive Multi-Ring Calorie & Macro Dial SVG */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center py-1">
            <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center select-none">
              {/* Subtle emerald radial glow */}
              <div className="absolute inset-8 rounded-full bg-[#10b981]/10 blur-2xl pointer-events-none" />

              <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
                {/* Outer Macro Quadrant Tracks */}
                {macroConfigs.map((macro) => (
                  <circle
                    key={`track-${macro.key}`}
                    cx="120"
                    cy="120"
                    r={outerRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${quadrantArc} ${outerCirc - quadrantArc}`}
                    strokeDashoffset={-(macro.offsetIndex * quadrantStep)}
                  />
                ))}

                {/* Interactive Macro Progress Arcs */}
                {macroConfigs.map((macro) => {
                  const ratio = Math.min(macro.current / macro.target, 1)
                  const filledArc = Math.max(8, ratio * quadrantArc)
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
                      strokeWidth={isSelected ? 14 : isDimmed ? 8 : 10}
                      strokeLinecap="round"
                      strokeDasharray={`${filledArc} ${outerCirc - filledArc}`}
                      strokeDashoffset={-(macro.offsetIndex * quadrantStep)}
                      opacity={isDimmed ? 0.3 : macro.current === 0 && !isSelected ? 0.4 : 1}
                      className="ring-transition cursor-pointer"
                      onMouseEnter={() => setHoveredMacro(macro.key)}
                      onMouseLeave={() => setHoveredMacro(null)}
                      onClick={() => toggleMacroLock(macro.key)}
                    />
                  )
                })}

                {/* Inner Calorie Ring Track */}
                <circle
                  cx="120"
                  cy="120"
                  r={innerRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="12"
                />
                {/* Inner Calorie Ring Progress */}
                <circle
                  cx="120"
                  cy="120"
                  r={innerRadius}
                  fill="none"
                  stroke={isOverTarget ? '#FF7886' : '#4EDEA3'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeOpacity={totals.calories > 0 ? 1 : 0.25}
                  strokeDasharray={innerCirc}
                  strokeDashoffset={innerOffset}
                  className="ring-transition drop-shadow-[0_0_8px_rgba(78,222,163,0.4)]"
                />
              </svg>

              {/* Center Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-7 pointer-events-none">
                {activeConfig ? (
                  <>
                    <span
                      className="text-[11px] font-bold uppercase tracking-widest mb-1"
                      style={{ color: activeConfig.color }}
                    >
                      {activeConfig.label}
                    </span>
                    <span className="text-2xl sm:text-3xl font-bold text-[#dfe4e0] tabular-nums leading-none">
                      {Math.round(activeConfig.current)} / {Math.round(activeConfig.target)}g
                    </span>
                    <span className="text-xs font-semibold text-[#bbcabf] mt-1.5 tabular-nums">
                      {Math.round(activeConfig.current * activeConfig.kcalPerGram)} kcal
                    </span>
                    <span
                      className="text-[11px] font-semibold mt-1 tabular-nums"
                      style={{ color: activeConfig.color }}
                    >
                      {Math.max(0, Math.round(activeConfig.target - activeConfig.current))}g left
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-medium text-[#bbcabf] uppercase tracking-widest">
                      {isOverTarget ? 'Over Target' : 'Kcal Remaining'}
                    </span>
                    <span
                      className={`text-4xl sm:text-5xl font-bold tabular-nums leading-none my-1.5 ${
                        isOverTarget ? 'text-[#ffb2b7]' : 'text-[#dfe4e0]'
                      }`}
                    >
                      {animatedRemaining.toLocaleString()}
                    </span>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#262b29]/80 border border-[#3c4a42]/40 text-[11px] font-medium text-[#bbcabf] tabular-nums">
                        Eaten{' '}
                        <strong className="text-[#4edea3] font-semibold">
                          {animatedEaten.toLocaleString()}
                        </strong>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#262b29]/80 border border-[#3c4a42]/40 text-[11px] font-medium text-[#bbcabf] tabular-nums">
                        Goal{' '}
                        <strong className="text-[#dfe4e0] font-semibold">
                          {targets.calories.toLocaleString()}
                        </strong>
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
            <p className="text-[11px] text-[#86948a] mt-1">
              Hover or tap any macro ring or card to inspect
            </p>
          </div>

          {/* Right: 2x2 Macro Glass Cards + Interactive Hydration Tracker */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* 2x2 Macro Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {macroConfigs.map((macro) => {
                const pct = Math.min(Math.round((macro.current / macro.target) * 100), 100)
                const remaining = Math.max(0, Math.round(macro.target - macro.current))
                const isSelected = activeMacro === macro.key

                return (
                  <button
                    key={macro.key}
                    type="button"
                    onMouseEnter={() => setHoveredMacro(macro.key)}
                    onMouseLeave={() => setHoveredMacro(null)}
                    onClick={() => toggleMacroLock(macro.key)}
                    className={`text-left bg-[#181d1a]/80 border rounded-2xl p-4 transition-all duration-200 cursor-pointer ${
                      macro.hoverBorder
                    } ${
                      isSelected
                        ? 'border-[#4edea3]/60 bg-[#1c211e]'
                        : 'border-[#3c4a42]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${macro.glowColor}`}
                          style={{ backgroundColor: macro.color }}
                        />
                        <span className="text-sm font-semibold text-[#dfe4e0]">{macro.label}</span>
                      </div>
                      <span className={`text-xs font-semibold tabular-nums ${macro.textClass}`}>
                        {pct}%
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between mb-2">
                      <span className="text-xl font-bold text-[#dfe4e0] tabular-nums">
                        {Math.round(macro.current)}g
                      </span>
                      <span className="text-[11px] text-[#86948a] tabular-nums">
                        / {Math.round(macro.target)}g ({remaining}g left)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#313633] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${macro.barClass} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Interactive Hydration Tracker */}
            <div className="bg-[#181d1a]/80 border border-[#3c4a42]/40 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {/* Animated Glowing Teal Bottle SVG */}
                <div className="relative w-12 h-16 shrink-0 flex items-center justify-center">
                  <svg
                    className="w-12 h-16 drop-shadow-[0_0_12px_rgba(20,184,166,0.35)]"
                    fill="none"
                    viewBox="0 0 48 64"
                    aria-hidden="true"
                  >
                    <defs>
                      <clipPath id="obsidian-bottle-clip">
                        <path d="M11.5 19L16 14V10H32V14L36.5 19V56C36.5 58.4853 34.4853 60.5 32 60.5H16C13.5147 60.5 11.5 58.4853 11.5 56V19Z" />
                      </clipPath>
                    </defs>
                    <rect
                      fill="#262b29"
                      height="5"
                      rx="2"
                      stroke="#3c4a42"
                      strokeWidth="1.5"
                      width="14"
                      x="17"
                      y="2"
                    />
                    <path
                      d="M15 9C15 7.89543 15.8954 7 17 7H31C32.1046 7 33 7.89543 33 9V13L38 18V56C38 59.3137 35.3137 62 32 62H16C12.6863 62 10 59.3137 10 56V18L15 13V9Z"
                      fill="#0f1412"
                      stroke="#3c4a42"
                      strokeWidth="1.5"
                    />
                    <g clipPath="url(#obsidian-bottle-clip)">
                      <rect
                        className="transition-all duration-500"
                        fill="#14B8A6"
                        fillOpacity="0.85"
                        height={bottleFillHeight}
                        width="28"
                        x="10"
                        y={bottleFillY}
                      />
                    </g>
                  </svg>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#dfe4e0]">Hydration</span>
                    <span className="px-2 py-0.5 rounded-full bg-teal-500/15 text-[#4edea3] text-[11px] font-medium">
                      {Math.round(waterPct)}%
                    </span>
                  </div>
                  <p className="text-lg font-bold text-[#dfe4e0] tabular-nums mt-0.5">
                    {waterMl.toLocaleString()}{' '}
                    <span className="text-xs font-normal text-[#86948a]">
                      / {waterTarget.toLocaleString()} ml
                    </span>
                  </p>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <button
                      type="button"
                      onClick={() => updateWater(waterMl - GLASS_ML)}
                      disabled={waterMl <= 0}
                      aria-label="Remove 250ml water"
                      className="p-1 rounded-lg border border-[#3c4a42]/60 bg-[#262b29] text-[#bbcabf] hover:text-[#dfe4e0] disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateWater(waterMl + GLASS_ML)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4edea3] bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1 rounded-full transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      250ml
                    </button>
                  </div>
                </div>
              </div>

              {/* Clickable Water Glasses — symmetrical grid so 10th droplet never wraps alone */}
              <div
                className={`grid gap-1.5 ${
                  totalGlasses <= 8 ? 'grid-cols-4' : 'grid-cols-5'
                }`}
              >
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
                      className={`w-8 h-10 rounded-lg border flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer ${
                        isFilled
                          ? 'border-[#4edea3]/50 bg-[#10b981]/25 text-[#4edea3] shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                          : 'border-[#3c4a42]/50 bg-[#262b29]/50 text-[#86948a] hover:border-[#4edea3]/40'
                      }`}
                    >
                      <Droplet
                        className={`w-4 h-4 ${isFilled ? 'fill-[#4edea3] text-[#4edea3]' : ''}`}
                      />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
