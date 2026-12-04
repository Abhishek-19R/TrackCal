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
      label: '+1 Boiled Egg',
      name: 'Boiled Egg',
      portion: '1 large egg (50g)',
      calories: 70,
      protein_g: 6,
      carbs_g: 0.5,
      fat_g: 5,
      fiber_g: 0,
    },
    {
      label: '+ Oats Bowl',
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
      label: '+1 Bowl Rice',
      name: 'Steamed Rice',
      portion: '1 medium bowl (150g)',
      calories: 200,
      protein_g: 4,
      carbs_g: 44,
      fat_g: 0.5,
      fiber_g: 1,
    },
    {
      label: '+100g Chicken',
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
      label: '+150g Salmon',
      name: 'Roasted Salmon',
      portion: '150g fillet',
      calories: 310,
      protein_g: 34,
      carbs_g: 0,
      fat_g: 18,
      fiber_g: 0,
    },
    {
      label: '+1 Cup Greens',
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
      label: '+ Greek Yogurt',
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
  { subtitle: string; bar: string; iconWrap: string }
> = {
  breakfast: {
    subtitle: 'Morning Fuel',
    bar: 'bg-[#ffb95f]',
    iconWrap:
      'bg-[#ffb95f]/10 border-[#ffb95f]/30 text-[#ffb95f] shadow-[0_0_16px_rgba(255,185,95,0.15)]',
  },
  lunch: {
    subtitle: 'Midday Recovery',
    bar: 'bg-[#10b981]',
    iconWrap:
      'bg-[#10b981]/10 border-[#4edea3]/30 text-[#4edea3] shadow-[0_0_16px_rgba(16,185,129,0.15)]',
  },
  dinner: {
    subtitle: 'Evening Restore',
    bar: 'bg-[#ff7886]',
    iconWrap:
      'bg-[#ffb2b7]/10 border-[#ffb2b7]/30 text-[#ffb2b7] shadow-[0_0_16px_rgba(255,178,183,0.15)]',
  },
  snack: {
    subtitle: 'Light Bites',
    bar: 'bg-[#4edea3]',
    iconWrap:
      'bg-[#4edea3]/10 border-[#4edea3]/30 text-[#4edea3] shadow-[0_0_16px_rgba(78,222,163,0.15)]',
  },
}

const MealVectorIllustration: React.FC<{ mealKey: MealType }> = ({ mealKey }) => {
  switch (mealKey) {
    case 'breakfast':
      return (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3v2M5.6 5.6l1.4 1.4M18.4 5.6l-1.4 1.4M4 13h16a8 8 0 0 1-16 0Z" />
          <circle className="fill-[#ffb95f]/40" cx="12" cy="11" r="2.5" />
        </svg>
      )
    case 'lunch':
      return (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 12h16a8 8 0 0 1-16 0Z" />
          <path d="M8 12c0-2.5 2-4 4-4s4 1.5 4 4" />
          <path d="M12 5v3" />
        </svg>
      )
    case 'dinner':
      return (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <circle className="fill-[#ffb2b7]/25" cx="12" cy="12" r="4" />
          <path d="M2 12h2M20 12h2" />
        </svg>
      )
    case 'snack':
      return (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 4c-3.5 0-6 2.8-6 6.5C6 15 9.5 19.5 12 21c2.5-1.5 6-6 6-10.5C18 6.8 15.5 4 12 4Z" />
          <path d="M12 4V2" />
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
    <article className="glass-card rounded-[1.5rem] border border-[#3c4a42]/40 hover:border-[#3c4a42]/75 transition-all duration-200 p-5 md:p-6 flex flex-col justify-between gap-4">
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${accent.iconWrap}`}>
              <MealVectorIllustration mealKey={mealKey} />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-[#dfe4e0] leading-tight">{label}</h3>
              <p className="text-[11px] font-medium text-[#86948a] mt-0.5">{accent.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="text-right tabular-nums">
              <span className="text-base font-bold text-[#dfe4e0]">
                {mealCals.toLocaleString()}
              </span>
              <span className="text-[11px] text-[#86948a]">
                {' '}/ {recommendedCalories.toLocaleString()} kcal
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenLogModal(mealKey, 'search')}
              className="h-8 text-xs rounded-full"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Log
            </Button>
          </div>
        </div>

        {/* Budget Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-[#313633] overflow-hidden mb-4">
          <div
            className={`h-full rounded-full ${accent.bar} transition-all duration-500`}
            style={{ width: `${budgetPct}%` }}
          />
        </div>

        {/* Quick-Add Portion Presets + Saved Foods Chips */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handlePresetChipTap(preset)}
              className="px-2.5 py-1 rounded-full bg-[#262b29]/80 hover:bg-[#10b981]/20 border border-[#3c4a42]/40 hover:border-[#4edea3]/40 text-[11px] font-medium text-[#bbcabf] hover:text-[#4edea3] transition-colors active:scale-95 cursor-pointer"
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#10b981]/15 hover:bg-[#10b981]/25 text-[#4edea3] border border-[#4edea3]/30 text-[11px] font-medium transition-colors active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {isLoggingQuickFoodId === food.id ? (
                <Loader2 className="w-2.5 h-2.5 animate-spin" />
              ) : (
                <Plus className="w-2.5 h-2.5" />
              )}
              <span className="truncate max-w-[110px]">{food.name}</span>
            </button>
          ))}
        </div>

        {/* Inline AI Error */}
        {inlineError && (
          <div className="mb-3 p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-[11px] text-rose-200 flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-[#ffb2b7] shrink-0 mt-0.5" />
              <span>
                {inlineError.message}{' '}
                {inlineError.needsKey && (
                  <Link to="/settings" className="font-bold underline text-[#4edea3]">
                    Open Settings
                  </Link>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setInlineError(null)}
              className="text-rose-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Inline AI Parsed Preview Drawer */}
        {parsedItems && parsedItems.length > 0 && (
          <div className="mb-3 p-3 rounded-xl bg-[#181d1a] border border-[#4edea3]/40 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#4edea3]">
                AI Estimate: {parsedCalories} kcal &bull; {parsedProtein}g protein
              </span>
              <button
                type="button"
                onClick={() => setParsedItems(null)}
                className="text-[#86948a] hover:text-[#dfe4e0]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <ul className="space-y-1 text-[11px] text-[#bbcabf]">
              {parsedItems.map((it) => (
                <li key={it.id} className="flex justify-between">
                  <span className="truncate pr-2">
                    {it.name} ({it.estimated_portion_description})
                  </span>
                  <span className="font-semibold text-[#dfe4e0] tabular-nums shrink-0">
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

        {/* Logged Food Items */}
        {items.length === 0 && localItems.length === 0 ? (
          <div className="py-4 text-center text-xs text-[#86948a] border border-dashed border-[#3c4a42]/50 rounded-xl bg-[#0a0f0d]/40">
            No foods logged yet for {label.toLowerCase()}
          </div>
        ) : (
          <div className="space-y-1.5">
            {items.map((item) => (
              <div
                key={item.log_item_id}
                className="flex items-center justify-between p-2 rounded-xl hover:bg-[#262b29]/40 transition-colors group"
              >
                <div className="min-w-0 pr-2">
                  <p className="text-sm font-medium text-[#dfe4e0] truncate">{item.food_name}</p>
                  <div className="flex items-center gap-2 mt-0.5 text-[11px] tabular-nums">
                    <span className="text-[#4edea3]">P {item.computed_nutrients.protein_g}g</span>
                    <span className="text-[#ffb95f]">C {item.computed_nutrients.carbs_g}g</span>
                    <span className="text-[#ffb2b7]">F {item.computed_nutrients.fat_g}g</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold text-[#dfe4e0] tabular-nums">
                    {Math.round(item.computed_nutrients.calories)} kcal
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.log_item_id)}
                    title="Remove item"
                    className="opacity-0 group-hover:opacity-100 text-[#86948a] hover:text-[#ffb2b7] transition-all p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {localItems.map((localItem) => (
              <div
                key={localItem.id}
                className="flex items-center justify-between p-2 rounded-xl hover:bg-[#262b29]/40 transition-colors group"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium text-[#dfe4e0] truncate">{localItem.name}</p>
                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/15 text-[#4edea3] border border-[#4edea3]/30">
                      Quick Add
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 text-[11px] tabular-nums">
                    <span className="text-[#4edea3]">P {localItem.protein_g}g</span>
                    <span className="text-[#ffb95f]">C {localItem.carbs_g}g</span>
                    <span className="text-[#ffb2b7]">F {localItem.fat_g}g</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold text-[#dfe4e0] tabular-nums">
                    {localItem.calories} kcal
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveLocalItem(localItem.id)}
                    title="Remove quick-add item"
                    className="opacity-70 group-hover:opacity-100 text-[#86948a] hover:text-[#ffb2b7] transition-all p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inline Gemini AI Quick Type Input */}
      <form onSubmit={handleInlineAiAnalyze} className="relative flex items-center gap-1.5 pt-1">
        <div className="relative flex-1">
          <Sparkles className="w-3.5 h-3.5 text-[#4edea3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder="Ask Gemini AI or type food..."
            disabled={isAnalyzing || isSavingParsed}
            className="w-full bg-[#0a0f0d]/80 border border-[#3c4a42]/60 focus:border-[#4edea3] focus:outline-none rounded-xl pl-8 pr-3 py-2 text-xs text-[#dfe4e0] placeholder:text-[#86948a] transition-colors"
          />
        </div>
        <button
          type="submit"
          disabled={!quickInput.trim() || isAnalyzing}
          title="Estimate macros with Gemini AI"
          className="p-2 rounded-xl bg-[#10b981] text-[#003824] hover:bg-[#4edea3] disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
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
          title={`AI Camera Snap for ${label}`}
          className="p-2 rounded-xl bg-[#262b29]/70 border border-[#3c4a42]/60 text-[#4edea3] hover:bg-[#262b29] transition-colors shrink-0 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
      </form>
    </article>
  )
}
