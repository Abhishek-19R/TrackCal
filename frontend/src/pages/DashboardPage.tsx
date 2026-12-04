import React, { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  RefreshCw,
  Scale,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react'
import { Button } from '../components/ui/Button.tsx'
import { Badge } from '../components/ui/Badge.tsx'
import { StatCard } from '../components/ui/StatCard.tsx'
import { LoadingSpinner } from '../components/ui/LoadingSpinner.tsx'
import { QuickLogFoodModal } from '../components/modals/QuickLogFoodModal.tsx'
import { QuickLogWeightModal } from '../components/modals/QuickLogWeightModal.tsx'
import { NutritionCockpit } from '../components/dashboard/NutritionCockpit.tsx'
import {
  MealTimelineCard,
  type LocalQuickLogItem,
} from '../components/dashboard/MealTimelineCard.tsx'
import { WeightSparkline } from '../components/dashboard/WeightSparkline.tsx'
import { mealApi } from '../api/meals.ts'
import { weightApi } from '../api/weights.ts'
import { foodApi } from '../api/foods.ts'
import { useApp } from '../context/AppContext.tsx'
import type { DailyMealsSummaryResponse } from '../types/meal.ts'
import type { WeightLogResponse } from '../types/weight.ts'
import type { FoodResponse } from '../types/food.ts'
import { type MealType, getDefaultMealType } from '../types/meal.ts'
import { useCountUp } from '../utils/useCountUp.ts'

export const DashboardPage: React.FC = () => {
  const {
    targets,
    devUserId,
    addToast,
    userSettings,
    isOnboardingCompleted,
    setOnboardingModalOpen,
    healthStatus,
    checkHealth,
  } = useApp()
  const todayStr = new Date().toISOString().split('T')[0]
  const localQuickKey = `nutritrack_local_quick_${devUserId}_${todayStr}`

  const [dailyData, setDailyData] = useState<DailyMealsSummaryResponse | null>(null)
  const [weightHistory, setWeightHistory] = useState<WeightLogResponse[]>([])
  const [quickFoods, setQuickFoods] = useState<FoodResponse[]>([])
  const [localQuickItems, setLocalQuickItems] = useState<LocalQuickLogItem[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const saved = localStorage.getItem(localQuickKey)
      return saved ? (JSON.parse(saved) as LocalQuickLogItem[]) : []
    } catch {
      return []
    }
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isCheckingHealth, setIsCheckingHealth] = useState(false)
  const [logFoodModal, setLogFoodModal] = useState<{
    open: boolean
    mealType: MealType
    mode: 'search' | 'scan'
  }>({
    open: false,
    mealType: 'breakfast',
    mode: 'search',
  })
  const [logWeightModalOpen, setLogWeightModalOpen] = useState(false)

  const isBackendOffline =
    healthStatus === 'disconnected' || healthStatus === 'unhealthy'

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const saved = localStorage.getItem(localQuickKey)
      setLocalQuickItems(saved ? (JSON.parse(saved) as LocalQuickLogItem[]) : [])
    } catch {
      setLocalQuickItems([])
    }
  }, [localQuickKey])

  const persistLocalQuickItems = (next: LocalQuickLogItem[]) => {
    setLocalQuickItems(next)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(localQuickKey, JSON.stringify(next))
      } catch {
        // Ignore storage errors
      }
    }
  }

  const handleLocalQuickAdd = (item: Omit<LocalQuickLogItem, 'id'>) => {
    const entry: LocalQuickLogItem = {
      ...item,
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    }
    persistLocalQuickItems([...localQuickItems, entry])
  }

  const handleRemoveLocalItem = (id: string) => {
    persistLocalQuickItems(localQuickItems.filter((item) => item.id !== id))
    addToast('Quick-add item removed', 'info')
  }

  const fetchData = useCallback(async () => {
    setIsLoading(true)
    try {
      const [mealsRes, weightsRes, foodsRes] = await Promise.all([
        mealApi.getDayMeals(todayStr).catch(() => null),
        weightApi.list().catch(() => []),
        foodApi.search({ user_only: true, limit: 8 }).catch(() => null),
      ])

      setDailyData(mealsRes)
      setWeightHistory(weightsRes || [])
      setQuickFoods(foodsRes?.items || [])
    } catch {
      // Ignore
    } finally {
      setIsLoading(false)
    }
  }, [todayStr])

  useEffect(() => {
    void fetchData()

    const handleRefresh = () => void fetchData()
    window.addEventListener('nutritrack:data-refresh', handleRefresh)
    window.addEventListener('nutritrack:user-changed', handleRefresh)
    return () => {
      window.removeEventListener('nutritrack:data-refresh', handleRefresh)
      window.removeEventListener('nutritrack:user-changed', handleRefresh)
    }
  }, [fetchData, devUserId])

  const handleDeleteItem = async (logItemId: string) => {
    try {
      await mealApi.deleteItem(logItemId)
      addToast('Item removed from meal', 'info')
      void fetchData()
    } catch {
      addToast('Failed to remove item', 'error')
    }
  }

  const backendTotals = dailyData?.daily_totals || {
    calories: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    fiber_g: 0,
  }

  const totals = {
    calories:
      backendTotals.calories +
      localQuickItems.reduce((sum, i) => sum + i.calories, 0),
    protein_g:
      backendTotals.protein_g +
      localQuickItems.reduce((sum, i) => sum + i.protein_g, 0),
    carbs_g:
      backendTotals.carbs_g +
      localQuickItems.reduce((sum, i) => sum + i.carbs_g, 0),
    fat_g:
      backendTotals.fat_g + localQuickItems.reduce((sum, i) => sum + i.fat_g, 0),
    fiber_g:
      (backendTotals.fiber_g || 0) +
      localQuickItems.reduce((sum, i) => sum + i.fiber_g, 0),
  }

  const animatedCalories = Math.round(useCountUp(Math.round(totals.calories)))
  const animatedProtein = Math.round(useCountUp(Math.round(totals.protein_g)))

  const calorieTarget = Math.max(1, targets.calories)
  const proteinTarget = Math.max(1, targets.protein_g)
  const remainingCalories = Math.max(0, calorieTarget - totals.calories)
  const caloriePct = Math.min(Math.round((totals.calories / calorieTarget) * 100), 100)
  const proteinPct = Math.min(Math.round((totals.protein_g / proteinTarget) * 100), 100)

  const latestWeight = weightHistory.length > 0 ? weightHistory[0] : null
  const backendLoggedCount =
    dailyData?.meals.reduce((acc, meal) => acc + meal.items.length, 0) || 0
  const totalLoggedItems = backendLoggedCount + localQuickItems.length

  const mealCategories: {
    key: MealType
    label: string
    splitRatio: number
  }[] = [
    { key: 'breakfast', label: 'Breakfast', splitRatio: 0.25 },
    { key: 'lunch', label: 'Lunch', splitRatio: 0.35 },
    { key: 'dinner', label: 'Dinner', splitRatio: 0.3 },
    { key: 'snack', label: 'Snacks', splitRatio: 0.1 },
  ]

  const activeMealSlotsCount = mealCategories.filter((cat) => {
    const hasBackend = Boolean(
      dailyData?.meals.find((m) => m.meal_type === cat.key && m.items.length > 0)
    )
    const hasLocal = localQuickItems.some((i) => i.mealType === cat.key)
    return hasBackend || hasLocal
  }).length

  return (
    <div className="space-y-8">
      {/* Backend Offline / Degraded Banner */}
      {(isBackendOffline || healthStatus === 'degraded') && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bento-shadow">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-900 leading-relaxed">
              <span className="font-bold">
                {healthStatus === 'degraded' ? 'Database Degraded:' : 'Backend Offline:'}
              </span>{' '}
              FastAPI/MongoDB is unreachable. <strong>Log Weight</strong> and{' '}
              <strong>Start Setup</strong> require the backend.{' '}
              <span className="text-rose-700">
                Quick-add preset chips and AI Photo/Quick Type estimation still work locally in your
                browser.
              </span>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            isLoading={isCheckingHealth}
            onClick={async () => {
              setIsCheckingHealth(true)
              await checkHealth()
              setIsCheckingHealth(false)
            }}
            className="shrink-0 bg-white border-rose-200 text-rose-700 hover:bg-rose-100/60"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Retry Connection
          </Button>
        </div>
      )}

      {/* 1. TOP: Interactive Nutrition Cockpit */}
      <NutritionCockpit
        totals={totals}
        targets={targets}
        userSettings={userSettings}
        devUserId={devUserId}
        dateStr={todayStr}
        onOpenAiScan={() =>
          setLogFoodModal({ open: true, mealType: getDefaultMealType(), mode: 'scan' })
        }
      />

      {/* Onboarding Notice Banner (reads unified targets.calories) */}
      {!isOnboardingCompleted && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/90 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bento-shadow">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100/80 rounded-xl text-amber-800 shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4 text-amber-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-sm">
                  Personalize Your Nutrition Plan
                </h3>
                <Badge variant="amber">Initial Setup</Badge>
              </div>
              <p className="text-xs text-slate-600 mt-1 max-w-xl leading-relaxed">
                You&apos;re currently tracking with baseline defaults (
                {targets.calories.toLocaleString()} kcal, {targets.protein_g}g protein). Complete the
                scientific Mifflin–St Jeor onboarding to tailor your daily targets.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            disabled={isBackendOffline}
            title={isBackendOffline ? 'Requires FastAPI backend to save plan' : undefined}
            className="shrink-0 self-start sm:self-center bg-amber-600 hover:bg-amber-700 text-white rounded-full"
            onClick={() => setOnboardingModalOpen(true)}
            leftIcon={<Sparkles className="w-4 h-4" />}
          >
            {isBackendOffline ? 'Setup Requires Backend' : 'Start Setup'}
          </Button>
        </div>
      )}

      {isLoading ? (
        <LoadingSpinner text="Loading daily nutrition & meal logs..." className="py-12" />
      ) : (
        <>
          {/* 2. MIDDLE: Today's Meals 2x2 Bento Grid */}
          <section aria-label="Today's Meals" className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Today&apos;s Meals</h2>
                <p className="text-xs text-slate-500">
                  Calorie budgets, quick-add presets, and inline Gemini AI Quick Type
                </p>
              </div>
              <Link to="/log">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                >
                  Detailed Log
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {mealCategories.map((cat) => {
                const mealData = dailyData?.meals.find((m) => m.meal_type === cat.key)
                const recommendedCalories = Math.round(targets.calories * cat.splitRatio)
                const localForMeal = localQuickItems.filter((i) => i.mealType === cat.key)

                return (
                  <MealTimelineCard
                    key={cat.key}
                    mealKey={cat.key}
                    label={cat.label}
                    recommendedCalories={recommendedCalories}
                    mealData={mealData}
                    localItems={localForMeal}
                    quickFoods={quickFoods}
                    targetDate={todayStr}
                    isBackendOffline={isBackendOffline}
                    onOpenLogModal={(mealType, mode) =>
                      setLogFoodModal({ open: true, mealType, mode })
                    }
                    onDeleteItem={handleDeleteItem}
                    onLocalQuickAdd={handleLocalQuickAdd}
                    onRemoveLocalItem={handleRemoveLocalItem}
                    onMealLogged={() => void fetchData()}
                    addToast={addToast}
                  />
                )
              })}
            </div>
          </section>

          {/* 3. BOTTOM: Restored 4 Summary KPI Cards */}
          <section
            aria-label="Daily Summary Metrics"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pb-6"
          >
            <StatCard
              label="Calories Consumed"
              value={animatedCalories.toLocaleString()}
              unit={`/ ${targets.calories.toLocaleString()} kcal`}
              subtitle={`${Math.round(remainingCalories).toLocaleString()} kcal remaining`}
              color="emerald"
              icon={<Flame className="w-5 h-5" />}
              visual={
                <div className="space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-emerald-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${caloriePct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
                    <span>{caloriePct}% of daily goal</span>
                    <span>{Math.round(totals.calories)} kcal</span>
                  </div>
                </div>
              }
            />

            <StatCard
              label="Protein"
              value={`${animatedProtein}g`}
              unit={`/ ${targets.protein_g}g`}
              subtitle={`${Math.max(0, Math.round(targets.protein_g - totals.protein_g))}g to goal`}
              color="blue"
              icon={<Activity className="w-5 h-5" />}
              visual={
                <div className="space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-sky-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-500 transition-all duration-500"
                      style={{ width: `${proteinPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
                    <span>{proteinPct}% of protein goal</span>
                    <span>{Math.round(totals.protein_g)}g</span>
                  </div>
                </div>
              }
            />

            <StatCard
              label="Latest Weight"
              value={latestWeight ? `${latestWeight.weight_kg} kg` : '—'}
              unit={latestWeight ? `(${Math.round(latestWeight.weight_kg * 2.20462)} lbs)` : ''}
              subtitle={latestWeight ? `Recorded on ${latestWeight.date}` : 'No entries yet'}
              color="amber"
              icon={<Scale className="w-5 h-5" />}
              visual={weightHistory.length >= 2 ? <WeightSparkline weights={weightHistory} /> : undefined}
            />

            <StatCard
              label="Logged Foods"
              value={totalLoggedItems}
              unit="items today"
              subtitle={`${activeMealSlotsCount} of 4 meal slots active`}
              color="rose"
              icon={<UtensilsCrossed className="w-5 h-5" />}
              visual={
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {mealCategories.map((cat) => {
                    const hasBackend = Boolean(
                      dailyData?.meals.find((m) => m.meal_type === cat.key && m.items.length > 0)
                    )
                    const hasLocal = localQuickItems.some((i) => i.mealType === cat.key)
                    const isLogged = hasBackend || hasLocal

                    return (
                      <div
                        key={cat.key}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold ${
                          isLogged
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {isLogged ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span>{cat.label}</span>
                      </div>
                    )
                  })}
                </div>
              }
            />
          </section>
        </>
      )}

      {/* Modals for Quick Actions */}
      <QuickLogFoodModal
        isOpen={logFoodModal.open}
        onClose={() => setLogFoodModal((prev) => ({ ...prev, open: false }))}
        initialMealType={logFoodModal.mealType}
        initialDate={todayStr}
        initialMode={logFoodModal.mode}
        onSuccess={() => void fetchData()}
      />

      <QuickLogWeightModal
        isOpen={logWeightModalOpen}
        onClose={() => setLogWeightModalOpen(false)}
        onSuccess={() => void fetchData()}
      />
    </div>
  )
}
