import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Camera,
  Check,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '../ui/Card.tsx'
import { Button } from '../ui/Button.tsx'
import type { MealLogResponse, MealType } from '../../types/meal.ts'
import type { FoodResponse } from '../../types/food.ts'
import {
  analyzeFoodText,
  ensureCatalogFoodId,
  getStoredAiKey,
  VisionApiError,
  VisionKeyMissingError,
  VisionQuotaExceededError,
  type DetectedFoodItem,
} from '../../services/aiVision/index.ts'
import { mealApi } from '../../api/meals.ts'

export interface LocalQuickLogItem {
  id: string
  mealType: MealType
  name: string
  portion: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fiber_g: number
}

export interface MealTimelineCardProps {
  mealKey: MealType
  label: string
  recommendedCalories: number
  mealData?: MealLogResponse
  localItems: LocalQuickLogItem[]
  quickFoods: FoodResponse[]
  targetDate: string
  isBackendOffline: boolean
  onOpenLogModal: (mealType: MealType, mode: 'search' | 'scan') => void
  onDeleteItem: (logItemId: string) => void
  onLocalQuickAdd: (item: Omit<LocalQuickLogItem, 'id'>) => void
  onRemoveLocalItem: (id: string) => void
  onMealLogged: () => void
  addToast: (text: string, type?: 'success' | 'error' | 'info') => void
}

interface PortionPreset {
  label: string
  name: string
  portion: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fiber_g: number
}

const MEAL_PRESETS: Record<MealType, PortionPreset[]> = {
  breakfast: [
    {
      label: '+1 Boiled Egg (70 kcal)',
      name: 'Boiled Egg',
      portion: '1 large egg (50g)',
      calories: 70,
      protein_g: 6,
      carbs_g: 0.5,
      fat_g: 5,
      fiber_g: 0,
    },
    {
      label: '+ Oats Bowl (220 kcal)',
      name: 'Rolled Oats Bowl',
      portion: '1 bowl (60g dry)',
      calories: 220,
      protein_g: 8,
      carbs_g: 38,
      fat_g: 4,
      fiber_g: 6,
    },
  ],
  lunch: [
    {
      label: '+1 Bowl Rice (200 kcal)',
      name: 'Steamed Rice',
      portion: '1 medium bowl (150g)',
      calories: 200,
      protein_g: 4,
      carbs_g: 44,
      fat_g: 0.5,
      fiber_g: 1,
    },
    {
      label: '+ Grilled Chicken (165 kcal)',
      name: 'Grilled Chicken Breast',
      portion: '100g portion',
      calories: 165,
      protein_g: 31,
      carbs_g: 0,
      fat_g: 3.6,
      fiber_g: 0,
    },
  ],
  dinner: [
    {
      label: '+ Roasted Salmon (310 kcal)',
      name: 'Roasted Salmon',
      portion: '150g fillet',
      calories: 310,
      protein_g: 34,
      carbs_g: 0,
      fat_g: 18,
      fiber_g: 0,
    },
    {
      label: '+ Steamed Veggies (65 kcal)',
      name: 'Steamed Mixed Veggies',
      portion: '150g bowl',
      calories: 65,
      protein_g: 3,
      carbs_g: 12,
      fat_g: 0.5,
      fiber_g: 4,
    },
  ],
  snack: [
    {
      label: '+100 kcal Snack',
      name: 'Quick 100 kcal Snack',
      portion: '1 serving',
      calories: 100,
      protein_g: 4,
      carbs_g: 14,
      fat_g: 3,
      fiber_g: 2,
    },
    {
      label: '+ Greek Yogurt (110 kcal)',
      name: 'Greek Yogurt',
      portion: '1 cup (150g)',
      calories: 110,
      protein_g: 15,
      carbs_g: 6,
      fat_g: 2,
      fiber_g: 0,
    },
  ],
}

const MEAL_ACCENTS: Record<
  MealType,
  { badge: string; bar: string; iconBg: string }
> = {
  breakfast: {
    badge: 'bg-amber-50 text-amber-700',
    bar: 'bg-amber-500',
    iconBg: 'bg-amber-50',
  },
  lunch: {
    badge: 'bg-emerald-50 text-emerald-700',
    bar: 'bg-emerald-500',
    iconBg: 'bg-emerald-50',
  },
  dinner: {
    badge: 'bg-rose-50 text-rose-700',
    bar: 'bg-rose-500',
    iconBg: 'bg-rose-50',
  },
  snack: {
    badge: 'bg-teal-50 text-teal-700',
    bar: 'bg-teal-500',
    iconBg: 'bg-teal-50',
  },
}

const MealVectorIllustration: React.FC<{ mealKey: MealType }> = ({ mealKey }) => {
  switch (mealKey) {
    case 'breakfast':
      return (
        <svg className="w-7 h-7" fill="none" viewBox="0 0 32 32" aria-hidden="true">
          <rect fill="#FDE68A" height="14" rx="4" stroke="#F59E0B" strokeWidth="1.75" width="16" x="4" y="10" />
          <ellipse cx="12" cy="17" fill="#10B981" fillOpacity="0.25" rx="4.5" ry="3.5" stroke="#10B981" strokeWidth="1.5" />
          <circle cx="12" cy="17" fill="#F59E0B" r="1.5" />
          <path d="M23 13H27C28.1046 13 29 13.8954 29 15V17C29 18.1046 28.1046 19 27 19H23V13Z" stroke="#64748B" strokeWidth="1.5" />
          <rect fill="#E2E8F0" height="12" rx="2" width="5" x="21" y="11" />
        </svg>
      )
    case 'lunch':
      return (
        <svg className="w-7 h-7" fill="none" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M5 15H27C27 21.0751 22.0751 26 16 26C9.92487 26 5 21.0751 5 15Z" fill="#D1FAE5" stroke="#10B981" strokeWidth="1.75" />
          <circle cx="11" cy="12" fill="#10B981" fillOpacity="0.35" r="3" />
          <circle cx="17" cy="11" fill="#F59E0B" fillOpacity="0.35" r="3.5" />
          <circle cx="21" cy="13" fill="#F43F5E" fillOpacity="0.35" r="2.5" />
        </svg>
      )
    case 'dinner':
      return (
        <svg className="w-7 h-7" fill="none" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" fill="#FFF1F2" r="11" stroke="#F43F5E" strokeWidth="1.5" />
          <rect fill="#FDA4AF" height="6" rx="3" stroke="#F43F5E" strokeWidth="1.25" width="14" x="9" y="13" />
          <path d="M12 13L14 19M17 13L19 19" stroke="#FFF1F2" strokeLinecap="round" strokeWidth="1.25" />
        </svg>
      )
    case 'snack':
      return (
        <svg className="w-7 h-7" fill="none" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 9C12.5 9 9.5 11.8 9.5 16.5C9.5 21.5 12.5 25 16 25C19.5 25 22.5 21.5 22.5 16.5C22.5 11.8 19.5 9 16 9Z" fill="#CCFBF1" stroke="#14B8A6" strokeWidth="1.75" />
          <path d="M16 9C16 7 17.5 5.5 19.5 5.5" stroke="#14B8A6" strokeLinecap="round" strokeWidth="1.75" />
        </svg>
      )
  }
}

export const MealTimelineCard: React.FC<MealTimelineCardProps> = ({
  mealKey,
  label,
  recommendedCalories,
  mealData,
  localItems,
  quickFoods,
  targetDate,
  isBackendOffline,
  onOpenLogModal,
  onDeleteItem,
  onLocalQuickAdd,
  onRemoveLocalItem,
  onMealLogged,
  addToast,
}) => {
  const accent = MEAL_ACCENTS[mealKey]
  const items = mealData?.items || []
  const backendCals = mealData ? Math.round(mealData.total_nutrients.calories) : 0
  const localCals = localItems.reduce((sum, item) => sum + item.calories, 0)
  const mealCals = Math.round(backendCals + localCals)
  const budgetPct = Math.min(
    Math.round((mealCals / Math.max(1, recommendedCalories)) * 100),
    100
  )

  const [quickInput, setQuickInput] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isLoggingQuickFoodId, setIsLoggingQuickFoodId] = useState<string | null>(null)
  const [parsedItems, setParsedItems] = useState<DetectedFoodItem[] | null>(null)
  const [isSavingParsed, setIsSavingParsed] = useState(false)
  const [inlineError, setInlineError] = useState<{
    message: string
    needsKey?: boolean
  } | null>(null)

  const handleSavedFoodChipTap = async (food: FoodResponse) => {
    const defaultServing =
      food.serving_sizes.find((s) => s.is_default) ||
      food.serving_sizes[0] || {
        description: '100g standard portion',
        weight_g: 100,
      }

    if (isBackendOffline) {
      const ratio = defaultServing.weight_g / 100
      onLocalQuickAdd({
        mealType: mealKey,
        name: food.name,
        portion: defaultServing.description,
        calories: Math.round(food.nutrients_per_100g.calories * ratio),
        protein_g: Math.round(food.nutrients_per_100g.protein_g * ratio * 10) / 10,
        carbs_g: Math.round(food.nutrients_per_100g.carbs_g * ratio * 10) / 10,
        fat_g: Math.round(food.nutrients_per_100g.fat_g * ratio * 10) / 10,
        fiber_g: Math.round((food.nutrients_per_100g.fiber_g || 0) * ratio * 10) / 10,
      })
      addToast(`Added ${food.name} to ${label} (local preview)`, 'info')
      return
    }

    setIsLoggingQuickFoodId(food.id)
    try {
      await mealApi.logMeal({
        date: targetDate,
        meal_type: mealKey,
        items: [
          {
            food_id: food.id,
            serving_selected: {
              description: defaultServing.description,
              weight_g: defaultServing.weight_g,
            },
            number_of_servings: 1,
          },
        ],
      })
      addToast(`Added ${food.name} to ${label}`, 'success')
      onMealLogged()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to log food'
      addToast(msg, 'error')
    } finally {
      setIsLoggingQuickFoodId(null)
    }
  }

  const handlePresetChipTap = (preset: PortionPreset) => {
    onLocalQuickAdd({
      mealType: mealKey,
      name: preset.name,
      portion: preset.portion,
      calories: preset.calories,
      protein_g: preset.protein_g,
      carbs_g: preset.carbs_g,
      fat_g: preset.fat_g,
      fiber_g: preset.fiber_g,
    })
    addToast(`Added ${preset.name} (+${preset.calories} kcal) to ${label}`, 'success')
  }

  const handleInlineAiAnalyze = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = quickInput.trim()
    if (!trimmed) return

    setInlineError(null)
    setParsedItems(null)
    setIsAnalyzing(true)

    try {
      const key = (await getStoredAiKey()) || ''
      const result = await analyzeFoodText(trimmed, key)
      setParsedItems(result.items)
    } catch (err: unknown) {
      if (err instanceof VisionKeyMissingError) {
        setInlineError({
          message: 'No Gemini API key found. Add your free key in Settings to use AI Quick Type.',
          needsKey: true,
        })
      } else if (err instanceof VisionQuotaExceededError) {
        setInlineError({
          message: 'Gemini free-tier rate limit reached (429). Wait a moment or tap + Log.',
        })
      } else if (err instanceof VisionApiError && (err.status === 400 || err.status === 403)) {
        setInlineError({
          message: 'Your Gemini API key was rejected. Please update or test it in Settings.',
          needsKey: true,
        })
      } else {
        setInlineError({
          message: err instanceof Error ? err.message : 'Could not analyze meal text.',
        })
      }
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleConfirmParsed = async () => {
    if (!parsedItems || parsedItems.length === 0) return
    if (isBackendOffline) {
      parsedItems.forEach((item) => {
        onLocalQuickAdd({
          mealType: mealKey,
          name: item.name,
          portion: item.estimated_portion_description || `${item.estimated_weight_g}g`,
          calories: Math.round(item.calories),
          protein_g: Math.round(item.protein_g * 10) / 10,
          carbs_g: Math.round(item.carbs_g * 10) / 10,
          fat_g: Math.round(item.fat_g * 10) / 10,
          fiber_g: 0,
        })
      })
      addToast(`Added ${parsedItems.length} AI item(s) to local ${label} preview`, 'info')
      setParsedItems(null)
      setQuickInput('')
      return
    }

    setIsSavingParsed(true)
    setInlineError(null)
    try {
      const resolvedPayload = []
      for (const item of parsedItems) {
        const foodId = await ensureCatalogFoodId(item)
        resolvedPayload.push({
          food_id: foodId,
          serving_selected: {
            description: item.estimated_portion_description || `${item.estimated_weight_g}g`,
            weight_g: item.estimated_weight_g,
          },
          number_of_servings: 1,
        })
      }

      await mealApi.logMeal({
        date: targetDate,
        meal_type: mealKey,
        items: resolvedPayload,
        notes: `AI Quick Type: ${quickInput.trim()}`,
      })
      addToast(`Logged ${parsedItems.length} item(s) to ${label}`, 'success')
      setParsedItems(null)
      setQuickInput('')
      onMealLogged()
    } catch (err: unknown) {
      setInlineError({
        message: err instanceof Error ? err.message : 'Failed to save parsed meal.',
      })
    } finally {
      setIsSavingParsed(false)
    }
  }

  const parsedCalories = parsedItems
    ? Math.round(parsedItems.reduce((sum, i) => sum + i.calories, 0))
    : 0
  const parsedProtein = parsedItems
    ? Math.round(parsedItems.reduce((sum, i) => sum + i.protein_g, 0) * 10) / 10
    : 0

  const presets = MEAL_PRESETS[mealKey]

  return (
    <Card className="flex flex-col justify-between rounded-2xl bento-shadow border border-slate-100/90 hover:shadow-md transition-shadow duration-200">
      <div>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${accent.iconBg}`}>
              <MealVectorIllustration mealKey={mealKey} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-base font-bold text-slate-900">{label}</h4>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full tabular-nums ${accent.badge}`}>
                  {mealCals.toLocaleString()} / {recommendedCalories.toLocaleString()} kcal
                </span>
              </div>
              <div className="mt-2 w-36 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${accent.bar} transition-all duration-500`}
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenLogModal(mealKey, 'search')}
            className="h-8 text-xs shrink-0 rounded-full"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            Log
          </Button>
        </CardHeader>

        <CardContent className="pt-0 space-y-3">
          {/* Inline AI Snap / Quick Type Bar */}
          <form onSubmit={handleInlineAiAnalyze} className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="AI quick type (e.g. 2 boiled eggs + toast)"
                disabled={isAnalyzing || isSavingParsed}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              />
            </div>
            <button
              type="submit"
              disabled={!quickInput.trim() || isAnalyzing}
              title="Estimate macros with Gemini AI"
              className="p-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
            >
              {isAnalyzing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenLogModal(mealKey, 'scan')}
              title={`Snap photo for ${label}`}
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-emerald-700 hover:border-emerald-300 transition-colors shrink-0 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Inline AI Error */}
          {inlineError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex items-start justify-between gap-2">
              <div className="flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                <span>
                  {inlineError.message}{' '}
                  {inlineError.needsKey && (
                    <Link to="/settings" className="font-bold underline text-rose-800">
                      Open Settings
                    </Link>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setInlineError(null)}
                className="text-rose-400 hover:text-rose-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Inline AI Parsed Preview Drawer */}
          {parsedItems && parsedItems.length > 0 && (
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2 animate-in fade-in duration-150">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-900">
                  AI Estimate: {parsedCalories} kcal &bull; {parsedProtein}g protein
                </span>
                <button
                  type="button"
                  onClick={() => setParsedItems(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <ul className="space-y-1 text-[11px] text-slate-700">
                {parsedItems.map((it) => (
                  <li key={it.id} className="flex justify-between">
                    <span className="truncate pr-2">
                      {it.name} ({it.estimated_portion_description})
                    </span>
                    <span className="font-semibold tabular-nums shrink-0">
                      {Math.round(it.calories)} kcal
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setParsedItems(null)}
                  className="h-7 text-[11px]"
                >
                  Discard
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={isSavingParsed}
                  onClick={handleConfirmParsed}
                  className="h-7 text-[11px]"
                  leftIcon={<Check className="w-3 h-3" />}
                >
                  {isBackendOffline ? 'Add Locally' : 'Confirm & Log'}
                </Button>
              </div>
            </div>
          )}

          {/* Quick-Add Portion Presets + Saved Foods Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-0.5">
              Quick add:
            </span>
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePresetChipTap(preset)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100/90 hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200/80 hover:border-emerald-200 text-[11px] font-medium text-slate-700 transition-colors active:scale-95 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
            {quickFoods.slice(0, 2).map((food) => (
              <button
                key={food.id}
                type="button"
                onClick={() => handleSavedFoodChipTap(food)}
                disabled={isLoggingQuickFoodId === food.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/70 text-[11px] font-medium transition-colors active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isLoggingQuickFoodId === food.id ? (
                  <Loader2 className="w-2.5 h-2.5 animate-spin" />
                ) : (
                  <Plus className="w-2.5 h-2.5 text-emerald-600" />
                )}
                <span className="truncate max-w-[110px]">{food.name}</span>
              </button>
            ))}
          </div>

          {/* Logged Foods List (Backend + Local Quick Adds) */}
          {items.length === 0 && localItems.length === 0 ? (
            <div className="py-3.5 text-center text-xs text-slate-400 border border-dashed border-slate-200/80 rounded-xl bg-slate-50/50">
              No foods logged yet for {label.toLowerCase()}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((item) => (
                <div
                  key={item.log_item_id}
                  className="py-2 flex items-center justify-between text-xs group"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-slate-800 truncate">{item.food_name}</p>
                    <p className="text-slate-400 text-[11px]">
                      {item.number_of_servings} &times; {item.serving_selected.description} (
                      {Math.round(item.total_weight_g)}g)
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right tabular-nums">
                      <p className="font-bold text-slate-900">
                        {Math.round(item.computed_nutrients.calories)} kcal
                      </p>
                      <p className="text-[10px] text-slate-400">
                        P: {item.computed_nutrients.protein_g}g &bull; C:{' '}
                        {item.computed_nutrients.carbs_g}g
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.log_item_id)}
                      title="Remove item"
                      className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-rose-600 transition-all p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {localItems.map((localItem) => (
                <div
                  key={localItem.id}
                  className="py-2 flex items-center justify-between text-xs group"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      <p className="font-semibold text-slate-800 truncate">{localItem.name}</p>
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                        Quick Add
                      </span>
                    </div>
                    <p className="text-slate-400 text-[11px]">{localItem.portion}</p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right tabular-nums">
                      <p className="font-bold text-slate-900">{localItem.calories} kcal</p>
                      <p className="text-[10px] text-slate-400">
                        P: {localItem.protein_g}g &bull; C: {localItem.carbs_g}g
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveLocalItem(localItem.id)}
                      title="Remove quick-add item"
                      className="opacity-70 group-hover:opacity-100 text-slate-400 hover:text-rose-600 transition-all p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </div>

      {mealData && mealData.notes && (
        <div className="px-5 pb-3.5 text-[11px] text-slate-500 italic border-t border-slate-50 pt-2">
          Note: {mealData.notes}
        </div>
      )}
    </Card>
  )
}
