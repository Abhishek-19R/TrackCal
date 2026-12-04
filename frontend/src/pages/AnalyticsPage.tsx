import React, { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  Download,
  TrendingUp,
  Upload,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card.tsx'
import { Button } from '../components/ui/Button.tsx'
import { Badge } from '../components/ui/Badge.tsx'
import { LoadingSpinner } from '../components/ui/LoadingSpinner.tsx'
import { useApp } from '../context/AppContext.tsx'
import { mealApi } from '../api/meals.ts'

interface DayAdherence {
  date: string
  label: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
}

const getLast7Days = (): { date: string; label: string }[] => {
  const days: { date: string; label: string }[] = []
  const now = new Date()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    const date = d.toISOString().split('T')[0]
    const label =
      i === 0
        ? 'Today'
        : d.toLocaleDateString('en-US', { weekday: 'short' })
    days.push({ date, label })
  }
  return days
}

export const AnalyticsPage: React.FC = () => {
  const { addToast, devUserId, targets } = useApp()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [weeklyData, setWeeklyData] = useState<DayAdherence[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [importedSummary, setImportedSummary] = useState<{
    filename: string
    exportedAt?: string
    userId?: string
  } | null>(null)

  useEffect(() => {
    let active = true
    const loadWeekly = async () => {
      setIsLoading(true)
      const days = getLast7Days()
      try {
        const results = await Promise.all(
          days.map((d) => mealApi.getDayMeals(d.date).catch(() => null))
        )
        if (!active) return
        const mapped: DayAdherence[] = days.map((d, idx) => {
          const totals = results[idx]?.daily_totals
          return {
            date: d.date,
            label: d.label,
            calories: Math.round(totals?.calories || 0),
            protein_g: Math.round(totals?.protein_g || 0),
            carbs_g: Math.round(totals?.carbs_g || 0),
            fat_g: Math.round(totals?.fat_g || 0),
          }
        })
        setWeeklyData(mapped)
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void loadWeekly()
    return () => {
      active = false
    }
  }, [devUserId])

  const totalWeeklyCalories = weeklyData.reduce((sum, d) => sum + d.calories, 0)
  const totalProtein = weeklyData.reduce((sum, d) => sum + d.protein_g, 0)
  const totalCarbs = weeklyData.reduce((sum, d) => sum + d.carbs_g, 0)
  const totalFat = weeklyData.reduce((sum, d) => sum + d.fat_g, 0)

  const proteinKcal = totalProtein * 4
  const carbsKcal = totalCarbs * 4
  const fatKcal = totalFat * 9
  const macroTotalKcal = proteinKcal + carbsKcal + fatKcal
  const hasMacroData = macroTotalKcal > 0

  const proteinPct = hasMacroData ? Math.round((proteinKcal / macroTotalKcal) * 100) : 0
  const carbsPct = hasMacroData ? Math.round((carbsKcal / macroTotalKcal) * 100) : 0
  const fatPct = hasMacroData ? Math.max(0, 100 - proteinPct - carbsPct) : 0

  const activeDaysCount = weeklyData.filter((d) => d.calories > 0).length
  const avgCalories =
    activeDaysCount > 0 ? Math.round(totalWeeklyCalories / activeDaysCount) : 0

  // SVG Donut calculations (r = 44, circumference = 276.46)
  const donutR = 44
  const donutCirc = 2 * Math.PI * donutR
  const pLen = (proteinPct / 100) * donutCirc
  const cLen = (carbsPct / 100) * donutCirc
  const fLen = (fatPct / 100) * donutCirc

  const maxChartCalories = Math.max(
    targets.calories * 1.15,
    ...weeklyData.map((d) => d.calories),
    500
  )

  const handleExportJson = () => {
    const exportData = {
      app: 'NutriTrack',
      version: '0.3.0',
      exported_at: new Date().toISOString(),
      user_id: devUserId,
      targets,
      weekly_summary: weeklyData,
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nutritrack_backup_${devUserId.substring(0, 8)}_${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    addToast('Downloaded JSON backup snapshot', 'success')
  }

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as Record<string, unknown>
      if (!parsed || typeof parsed !== 'object' || parsed.app !== 'NutriTrack') {
        addToast('Invalid backup file: expected a NutriTrack JSON export.', 'error')
        return
      }
      setImportedSummary({
        filename: file.name,
        exportedAt: typeof parsed.exported_at === 'string' ? parsed.exported_at : undefined,
        userId: typeof parsed.user_id === 'string' ? parsed.user_id : undefined,
      })
      addToast(`Verified backup "${file.name}"`, 'success')
    } catch {
      addToast('Could not parse JSON backup file.', 'error')
    } finally {
      e.target.value = ''
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs font-semibold text-[#4edea3] uppercase tracking-wider mb-1">
          7-Day Biometric Insights
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#dfe4e0] tracking-tight">
          Analytics &amp; Data Portability
        </h1>
        <p className="text-xs text-[#86948a] mt-1">
          Real calorie adherence, macronutrient calorie split, and JSON data portability
        </p>
      </div>

      {isLoading ? (
        <LoadingSpinner text="Loading 7-day nutrition analytics..." className="py-16" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Macro Ratio SVG Donut & Split */}
          <Card>
            <CardHeader>
              <CardTitle>
                <span>7-Day Macronutrient Split</span>
                <Badge variant={hasMacroData ? 'emerald' : 'slate'} dot>
                  {hasMacroData ? `${activeDaysCount} active day(s)` : 'No logs yet'}
                </Badge>
              </CardTitle>
              <CardDescription>
                Actual calorie contribution from Protein, Carbs, and Fats
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {!hasMacroData ? (
                <div className="py-8 text-center rounded-2xl border border-dashed border-[#3c4a42]/60 bg-[#0a0f0d]/50 px-4">
                  <p className="text-sm font-semibold text-[#dfe4e0]">No meals logged this week</p>
                  <p className="text-xs text-[#86948a] mt-1">
                    Log meals on the Dashboard or Meal Log to visualize your real macro ratio.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  {/* Lightweight SVG Donut */}
                  <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 110 110">
                      <circle
                        cx="55"
                        cy="55"
                        r={donutR}
                        fill="none"
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="12"
                      />
                      <circle
                        cx="55"
                        cy="55"
                        r={donutR}
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="12"
                        strokeDasharray={`${pLen} ${donutCirc}`}
                        strokeDashoffset={0}
                      />
                      <circle
                        cx="55"
                        cy="55"
                        r={donutR}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="12"
                        strokeDasharray={`${cLen} ${donutCirc}`}
                        strokeDashoffset={-pLen}
                      />
                      <circle
                        cx="55"
                        cy="55"
                        r={donutR}
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="12"
                        strokeDasharray={`${fLen} ${donutCirc}`}
                        strokeDashoffset={-(pLen + cLen)}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-sm font-bold text-[#dfe4e0] tabular-nums">
                        {totalWeeklyCalories.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-[#86948a] uppercase">kcal</span>
                    </div>
                  </div>

                  {/* Stacked Horizontal Bar */}
                  <div className="flex-1 w-full space-y-3">
                    <div className="h-5 w-full rounded-full overflow-hidden flex bg-[#313633]">
                      {proteinPct > 0 && (
                        <div
                          style={{ width: `${proteinPct}%` }}
                          className="bg-[#10b981] flex items-center justify-center text-[10px] font-bold text-[#003824]"
                        >
                          {proteinPct}%
                        </div>
                      )}
                      {carbsPct > 0 && (
                        <div
                          style={{ width: `${carbsPct}%` }}
                          className="bg-[#f59e0b] flex items-center justify-center text-[10px] font-bold text-[#2a1700]"
                        >
                          {carbsPct}%
                        </div>
                      )}
                      {fatPct > 0 && (
                        <div
                          style={{ width: `${fatPct}%` }}
                          className="bg-[#f43f5e] flex items-center justify-center text-[10px] font-bold text-white"
                        >
                          {fatPct}%
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-[#bbcabf] tabular-nums">
                      7-day totals: {totalProtein}g Protein &bull; {totalCarbs}g Carbs &bull;{' '}
                      {totalFat}g Fats
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5 text-center text-xs pt-1">
                <div className="p-3 bg-[#181d1a] rounded-xl border border-[#3c4a42]/40">
                  <span className="block text-[10px] font-bold uppercase text-[#4edea3]">
                    Protein
                  </span>
                  <span className="text-sm font-bold text-[#dfe4e0] tabular-nums">
                    {hasMacroData ? `${proteinPct}%` : '4 kcal/g'}
                  </span>
                  <span className="block text-[10px] text-[#86948a] mt-0.5 tabular-nums">
                    {totalProtein}g logged
                  </span>
                </div>
                <div className="p-3 bg-[#181d1a] rounded-xl border border-[#3c4a42]/40">
                  <span className="block text-[10px] font-bold uppercase text-[#ffb95f]">
                    Carbs
                  </span>
                  <span className="text-sm font-bold text-[#dfe4e0] tabular-nums">
                    {hasMacroData ? `${carbsPct}%` : '4 kcal/g'}
                  </span>
                  <span className="block text-[10px] text-[#86948a] mt-0.5 tabular-nums">
                    {totalCarbs}g logged
                  </span>
                </div>
                <div className="p-3 bg-[#181d1a] rounded-xl border border-[#3c4a42]/40">
                  <span className="block text-[10px] font-bold uppercase text-[#ffb2b7]">
                    Fats
                  </span>
                  <span className="text-sm font-bold text-[#dfe4e0] tabular-nums">
                    {hasMacroData ? `${fatPct}%` : '9 kcal/g'}
                  </span>
                  <span className="block text-[10px] text-[#86948a] mt-0.5 tabular-nums">
                    {totalFat}g logged
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 7-Day Calorie Adherence SVG Bar Chart */}
          <Card>
            <CardHeader>
              <CardTitle>
                <span>7-Day Calorie Adherence</span>
                <Badge variant="emerald" dot>
                  Target {targets.calories.toLocaleString()} kcal
                </Badge>
              </CardTitle>
              <CardDescription>
                Daily intake compared against your {targets.calories.toLocaleString()} kcal target
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-[#181d1a] rounded-2xl border border-[#3c4a42]/40">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-[#4edea3]/30 text-[#4edea3] flex items-center justify-center">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#dfe4e0]">7-Day Average</h4>
                    <p className="text-xs text-[#86948a]">
                      {activeDaysCount > 0
                        ? `Across ${activeDaysCount} logged day(s)`
                        : 'Log meals to calculate daily average'}
                    </p>
                  </div>
                </div>
                <span className="text-base font-bold text-[#4edea3] tabular-nums">
                  {avgCalories > 0 ? `${avgCalories.toLocaleString()} kcal` : '—'}
                </span>
              </div>

              {totalWeeklyCalories === 0 ? (
                <div className="py-10 text-center rounded-2xl border border-dashed border-[#3c4a42]/60 bg-[#0a0f0d]/50 px-4">
                  <p className="text-sm font-semibold text-[#dfe4e0]">No calorie entries yet</p>
                  <p className="text-xs text-[#86948a] mt-1">
                    Your 7-day calorie adherence bars will appear here as soon as you log a meal.
                  </p>
                </div>
              ) : (
                <div className="pt-2">
                  <svg viewBox="0 0 360 140" className="w-full h-36 overflow-visible">
                    {/* Target Dashed Line */}
                    {(() => {
                      const targetY =
                        112 - (targets.calories / maxChartCalories) * 96
                      return (
                        <line
                          x1="8"
                          x2="352"
                          y1={targetY}
                          y2={targetY}
                          stroke="#4edea3"
                          strokeDasharray="4 4"
                          strokeOpacity="0.45"
                          strokeWidth="1.5"
                        />
                      )
                    })()}

                    {weeklyData.map((day, idx) => {
                      const barW = 28
                      const gap = 20
                      const x = 14 + idx * (barW + gap)
                      const barH = Math.max(
                        day.calories > 0 ? 6 : 2,
                        (day.calories / maxChartCalories) * 96
                      )
                      const y = 112 - barH
                      const isOver = day.calories > targets.calories * 1.1
                      const fill =
                        day.calories === 0
                          ? '#262b29'
                          : isOver
                          ? '#f43f5e'
                          : '#10b981'

                      return (
                        <g key={day.date}>
                          <rect
                            x={x}
                            y={y}
                            width={barW}
                            height={barH}
                            rx="6"
                            fill={fill}
                          />
                          {day.calories > 0 && (
                            <text
                              x={x + barW / 2}
                              y={y - 5}
                              textAnchor="middle"
                              fill="#bbcabf"
                              fontSize="9"
                              fontWeight="600"
                            >
                              {day.calories}
                            </text>
                          )}
                          <text
                            x={x + barW / 2}
                            y="130"
                            textAnchor="middle"
                            fill={idx === weeklyData.length - 1 ? '#4edea3' : '#86948a'}
                            fontSize="10"
                            fontWeight={idx === weeklyData.length - 1 ? '700' : '500'}
                          >
                            {day.label}
                          </text>
                        </g>
                      )
                    })}
                  </svg>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Data Portability Section */}
      <Card>
        <CardHeader>
          <CardTitle>
            <span>Data Sovereignty &amp; Portability</span>
            <Badge variant="slate">JSON Backups</Badge>
          </CardTitle>
          <CardDescription>
            You own your health records. Export or verify your NutriTrack JSON archive anytime.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[#181d1a] border border-[#3c4a42]/40 rounded-2xl flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-[#4edea3]/30 text-[#4edea3] flex items-center justify-center mb-3">
                  <Download className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-[#dfe4e0]">Export Health Data</h4>
                <p className="text-xs text-[#86948a] mt-1">
                  Download a structured JSON archive containing your targets and 7-day nutrition summary.
                </p>
              </div>
              <div className="mt-4">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleExportJson}
                  leftIcon={<Download className="w-4 h-4" />}
                >
                  Export JSON Backup
                </Button>
              </div>
            </div>

            <div className="p-4 bg-[#181d1a] border border-[#3c4a42]/40 rounded-2xl flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#262b29] border border-[#3c4a42]/60 text-[#bbcabf] flex items-center justify-center mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-[#dfe4e0]">Import / Verify Backup</h4>
                <p className="text-xs text-[#86948a] mt-1">
                  Select a previous NutriTrack JSON export file to inspect and validate its contents.
                </p>
                {importedSummary && (
                  <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/10 border border-[#4edea3]/30 text-[11px] text-[#4edea3] flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      Verified <strong>{importedSummary.filename}</strong>
                      {importedSummary.exportedAt
                        ? ` (${importedSummary.exportedAt.split('T')[0]})`
                        : ''}
                    </span>
                  </div>
                )}
              </div>
              <div className="mt-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  leftIcon={<Upload className="w-4 h-4" />}
                >
                  Import JSON Backup
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
