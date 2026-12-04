import React, { useEffect, useState, useCallback } from 'react'
import {
  Calendar as CalendarIcon,
  Camera,
  ChevronLeft,
  ChevronRight,
  Flame,
} from 'lucide-react'
import { Button } from '../components/ui/Button.tsx'
import { LoadingSpinner } from '../components/ui/LoadingSpinner.tsx'
import { QuickLogFoodModal } from '../components/modals/QuickLogFoodModal.tsx'
import {
  MealTimelineCard,
  type LocalQuickLogItem,
} from '../components/dashboard/MealTimelineCard.tsx'
import { mealApi } from '../api/meals.ts'
import { foodApi } from '../api/foods.ts'
import { useApp } from '../context/AppContext.tsx'
import type { DailyMealsSummaryResponse, MealType } from '../types/meal.ts'
import type { FoodResponse } from '../types/food.ts'

export const FoodLogPage: React.FC = () => {
  const { addToast, targets, devUserId, healthStatus } = useApp()
  const todayStr = new Date().toISOString().split('T')[0]

  const [currentDate, setCurrentDate] = useState<string>(todayStr)
  const [dailyData, setDailyData] = useState<DailyMealsSummaryResponse | null>(null)
  const [quickFoods, setQuickFoods] = useState<FoodResponse[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [logModal, setLogModal] = useState<{
    open: boolean
    mealType: MealType
    mode?: 'search' | 'scan'
  }>({
    open: false,
    mealType: 'breakfast',
    mode: 'search',
  })

  const localQuickKey = `nutritrack_local_quick_${devUserId}_${currentDate}`
  const [localQuickItems, setLocalQuickItems] = useState<LocalQuickLogItem[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const saved = localStorage.getItem(localQuickKey)
      return saved ? (JSON.parse(saved) as LocalQuickLogItem[]) : []
    } catch {
      return []
    }
  })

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

  const fetchDayMeals = useCallback(async (date: string) => {
    setIsLoading(true)
    try {
      const [mealsRes, foodsRes] = await Promise.all([
        mealApi.getDayMeals(date).catch(() => null),
        foodApi.search({ user_only: true, limit: 8 }).catch(() => null),
      ])
      setDailyData(mealsRes)
      setQuickFoods(foodsRes?.items || [])
    } catch {
      setDailyData(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchDayMeals(currentDate)

    const handleRefresh = () => void fetchDayMeals(currentDate)
    window.addEventListener('nutritrack:data-refresh', handleRefresh)
    window.addEventListener('nutritrack:user-changed', handleRefresh)
    return () => {
      window.removeEventListener('nutritrack:data-refresh', handleRefresh)
      window.removeEventListener('nutritrack:user-changed', handleRefresh)
    }
  }, [fetchDayMeals, currentDate])

  const handleDateShift = (offsetDays: number) => {
    const d = new Date(currentDate)
    d.setDate(d.getDate() + offsetDays)
    setCurrentDate(d.toISOString().split('T')[0])
  }

  const handleDeleteItem = async (logItemId: string) => {
    try {
      await mealApi.deleteItem(logItemId)
      addToast('Food item removed', 'info')
      void fetchDayMeals(currentDate)
    } catch {
      addToast('Failed to delete item', 'error')
    }
  }

  const mealBuckets: { key: MealType; label: string; splitRatio: number }[] = [
    { key: 'breakfast', label: 'Breakfast', splitRatio: 0.25 },
    { key: 'lunch', label: 'Lunch', splitRatio: 0.35 },
    { key: 'dinner', label: 'Dinner', splitRatio: 0.3 },
    { key: 'snack', label: 'Snacks', splitRatio: 0.1 },
  ]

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
  }

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[#4edea3] uppercase tracking-wider mb-1">
            Daily Food Diary
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#dfe4e0] tracking-tight">
            Meal Log
          </h1>
        </div>
        <p className="text-xs text-[#86948a]">
          Log via Gemini AI Quick Type, quick-add chips, or photo scan
        </p>
      </div>

      {/* Date Switcher & Daily Totals Bar (Dark-Emerald Glassmorphic) */}
      <div className="glass-card rounded-2xl border border-[#3c4a42]/40 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 bento-shadow">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDateShift(-1)}
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>

          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#0a0f0d]/80 border border-[#3c4a42]/60 rounded-xl">
            <CalendarIcon className="w-4 h-4 text-[#4edea3]" />
            <input
              type="date"
              value={currentDate}
              onChange={(e) => setCurrentDate(e.target.value)}
              className="bg-transparent text-sm font-bold text-[#dfe4e0] focus:outline-none cursor-pointer"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDateShift(1)}
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>

          {currentDate !== todayStr && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCurrentDate(todayStr)}
            >
              Today
            </Button>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLogModal({ open: true, mealType: 'lunch', mode: 'scan' })}
            leftIcon={<Camera className="w-4 h-4 text-[#4edea3]" />}
            className="hidden sm:inline-flex rounded-full"
          >
            Scan Photo
          </Button>

          <div className="flex items-center gap-3 text-xs tabular-nums">
            <div className="flex items-center gap-1.5 font-bold text-[#4edea3] bg-emerald-500/15 px-3 py-1.5 rounded-full border border-[#4edea3]/30">
              <Flame className="w-4 h-4 text-[#4edea3]" />
              <span>{Math.round(totals.calories).toLocaleString()} kcal Total</span>
            </div>
            <div className="hidden md:flex items-center gap-2.5 text-[#bbcabf] font-medium">
              <span>
                P: <strong className="text-[#4edea3]">{Math.round(totals.protein_g)}g</strong>
              </span>
              <span>
                C: <strong className="text-[#ffb95f]">{Math.round(totals.carbs_g)}g</strong>
              </span>
              <span>
                F: <strong className="text-[#ffb2b7]">{Math.round(totals.fat_g)}g</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {isLoading ? (
        <LoadingSpinner text={`Loading meal log for ${currentDate}...`} className="py-20" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {mealBuckets.map((bucket) => {
            const mealData = dailyData?.meals.find((m) => m.meal_type === bucket.key)
            const recommendedCalories = Math.round(targets.calories * bucket.splitRatio)
            const localForMeal = localQuickItems.filter((i) => i.mealType === bucket.key)

            return (
              <MealTimelineCard
                key={bucket.key}
                mealKey={bucket.key}
                label={bucket.label}
                recommendedCalories={recommendedCalories}
                mealData={mealData}
                localItems={localForMeal}
                quickFoods={quickFoods}
                targetDate={currentDate}
                isBackendOffline={isBackendOffline}
                onOpenLogModal={(mealType, mode) =>
                  setLogModal({ open: true, mealType, mode })
                }
                onDeleteItem={handleDeleteItem}
                onLocalQuickAdd={handleLocalQuickAdd}
                onRemoveLocalItem={handleRemoveLocalItem}
                onMealLogged={() => void fetchDayMeals(currentDate)}
                addToast={addToast}
              />
            )
          })}
        </div>
      )}

      {/* Modal for adding food */}
      <QuickLogFoodModal
        isOpen={logModal.open}
        onClose={() => setLogModal((prev) => ({ ...prev, open: false }))}
        initialMealType={logModal.mealType}
        initialDate={currentDate}
        initialMode={logModal.mode}
        onSuccess={() => void fetchDayMeals(currentDate)}
      />
    </div>
  )
}
