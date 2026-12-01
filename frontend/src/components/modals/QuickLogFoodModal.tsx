import React, { useState, useEffect } from 'react'
import { Camera, Check, Flame, Loader2, Search, Sparkles } from 'lucide-react'
import { Modal } from '../ui/Modal.tsx'
import { Button } from '../ui/Button.tsx'
import { Input } from '../ui/Input.tsx'
import { Select } from '../ui/Select.tsx'
import { PhotoFoodScanner } from './PhotoFoodScanner.tsx'
import { foodApi } from '../../api/foods.ts'
import { mealApi } from '../../api/meals.ts'
import { useApp } from '../../context/AppContext.tsx'
import type { FoodResponse, ServingSize } from '../../types/food.ts'
import { type MealType, MEAL_TYPE_META, getDefaultMealType } from '../../types/meal.ts'
import { formatDateDisplay, formatRelativeDateDisplay, getTodayDateString } from '../../utils/date.ts'

export interface QuickLogFoodModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
  initialMealType?: MealType
  initialDate?: string
  initialMode?: 'search' | 'scan'
}

const MIN_SERVINGS = 0.25
const MAX_SERVINGS = 20
const SERVINGS_STEP = 0.25

export const QuickLogFoodModal: React.FC<QuickLogFoodModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialMealType,
  initialDate,
  initialMode,
}) => {
  const { addToast } = useApp()
  const todayStr = getTodayDateString()

  // Always compute effective target date and category from props or defaults
  const targetDate = initialDate || todayStr
  const [mealType, setMealType] = useState<MealType>(initialMealType || getDefaultMealType())
  const [logMode, setLogMode] = useState<'search' | 'scan'>(initialMode || 'search')

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<FoodResponse[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  const [selectedFood, setSelectedFood] = useState<FoodResponse | null>(null)
  const [selectedServing, setSelectedServing] = useState<ServingSize | null>(null)
  const [servingsInput, setServingsInput] = useState<string>('1')
  const [servingsError, setServingsError] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reset form and sync with props whenever modal opens or props change
  useEffect(() => {
    if (isOpen) {
      setMealType(initialMealType || getDefaultMealType())
      setLogMode(initialMode || 'search')
      setSelectedFood(null)
      setSelectedServing(null)
      setServingsInput('1')
      setServingsError(null)
      setSearchQuery('')
      setNotes('')
      setError(null)
      setSearchError(null)
    }
  }, [isOpen, initialMealType, initialDate, initialMode])

  // Food Search debounce (immediate on open, 250ms when typing)
  useEffect(() => {
    if (!isOpen) return
    let active = true
    setIsSearching(true)
    const delay = searchQuery.trim() ? 250 : 0
    const timer = setTimeout(async () => {
      try {
        const res = await foodApi.search({
          q: searchQuery.trim() || undefined,
          limit: 15,
          user_only: true,
        })
        if (active) {
          setSearchResults(res.items)
          setSearchError(null)
        }
      } catch (err: unknown) {
        if (active) {
          const msg = err instanceof Error ? err.message : 'Failed to search foods'
          setSearchError(msg)
        }
      } finally {
        if (active) setIsSearching(false)
      }
    }, delay)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [searchQuery, isOpen])

  // When a food is selected, default to its first or default serving size
  const handleSelectFood = (food: FoodResponse) => {
    setSelectedFood(food)
    const defaultServing =
      food.serving_sizes.find((s) => s.is_default) ||
      food.serving_sizes[0] || {
        description: '100g standard portion',
        weight_g: 100,
      }
    setSelectedServing(defaultServing)
    setServingsInput('1')
    setServingsError(null)
  }

  const handleServingsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setServingsInput(val)
    if (servingsError) {
      setServingsError(null)
    }
  }

  const handleDecreaseServings = () => {
    const current = parseFloat(servingsInput)
    const base = isNaN(current) ? 1 : current
    const next = Math.max(MIN_SERVINGS, Math.round((base - SERVINGS_STEP) * 100) / 100)
    setServingsInput(String(next))
    if (servingsError) {
      setServingsError(null)
    }
  }

  const handleIncreaseServings = () => {
    const current = parseFloat(servingsInput)
    const base = isNaN(current) ? 1 : current
    const next = Math.min(MAX_SERVINGS, Math.round((base + SERVINGS_STEP) * 100) / 100)
    setServingsInput(String(next))
    if (servingsError) {
      setServingsError(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFood || !selectedServing) {
      setError('Please select a food item to log')
      return
    }

    const numericServings = parseFloat(servingsInput)
    if (isNaN(numericServings) || numericServings < MIN_SERVINGS || numericServings > MAX_SERVINGS) {
      setServingsError(`Please enter a valid serving quantity between ${MIN_SERVINGS} and ${MAX_SERVINGS}.`)
      return
    }

    setIsLoading(true)
    setError(null)
    setServingsError(null)
    const effectiveMealType = initialMealType || mealType

    try {
      await mealApi.logMeal({
        date: targetDate,
        meal_type: effectiveMealType,
        food_id: selectedFood.id,
        serving_id: selectedServing.serving_id,
        serving_selected: {
          description: selectedServing.description,
          weight_g: selectedServing.weight_g,
        },
        number_of_servings: numericServings,
        notes: notes.trim() || undefined,
      })
      const mealMeta = MEAL_TYPE_META[effectiveMealType]
      addToast(`Logged ${selectedFood.name} to ${mealMeta.label}`, 'success')
      setSelectedFood(null)
      setSelectedServing(null)
      setSearchQuery('')
      setNotes('')
      onClose()
      if (onSuccess) onSuccess()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to log food'
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  // Calculate estimated nutrients for preview based on selected food and portion
  const effectiveMealType = initialMealType || mealType
  const effectiveMealMeta = MEAL_TYPE_META[effectiveMealType]
  const parsedServings = parseFloat(servingsInput)
  const validServings = !isNaN(parsedServings) && parsedServings > 0 ? parsedServings : 0
  const selectedWeightG = Math.round((selectedServing?.weight_g || 100) * validServings)
  const estimatedCalories =
    selectedFood && selectedServing && validServings > 0
      ? Math.round(
          ((selectedFood.nutrients_per_100g.calories * selectedServing.weight_g) / 100) *
            validServings
        )
      : 0
  const estimatedProtein =
    selectedFood && selectedServing && validServings > 0
      ? Math.round(
          (((selectedFood.nutrients_per_100g.protein_g * selectedServing.weight_g) / 100) *
            validServings) *
            10
        ) / 10
      : 0
  const estimatedCarbs =
    selectedFood && selectedServing && validServings > 0
      ? Math.round(
          (((selectedFood.nutrients_per_100g.carbs_g * selectedServing.weight_g) / 100) *
            validServings) *
            10
        ) / 10
      : 0
  const estimatedFat =
    selectedFood && selectedServing && validServings > 0
      ? Math.round(
          (((selectedFood.nutrients_per_100g.fat_g * selectedServing.weight_g) / 100) *
            validServings) *
            10
        ) / 10
      : 0

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Log Food to Meal"
      description="Record nutrition into your daily meal log with instant macro calculations or photo scan."
      maxWidth="lg"
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Read-Only Context Confirmation Pill: Inherited Category and Selected Date */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-emerald-50/80 border border-emerald-200/70 rounded-xl text-xs text-emerald-950">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-base leading-none">{effectiveMealMeta.icon}</span>
            <span>
              Logging to <strong className="font-bold text-emerald-900">{effectiveMealMeta.label}</strong>
            </span>
            <span className="text-emerald-400 font-bold">&bull;</span>
            <span className="font-medium text-emerald-800">
              {formatRelativeDateDisplay(targetDate)} ({formatDateDisplay(targetDate)})
            </span>
          </div>
        </div>

        {/* If category was not supplied by caller, render selector as fallback */}
        {!initialMealType && (
          <div>
            <Select
              label="Meal Category"
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              options={[
                { value: 'breakfast', label: '🍳 Breakfast' },
                { value: 'lunch', label: '🥗 Lunch' },
                { value: 'dinner', label: '🍲 Dinner' },
                { value: 'snack', label: '🍎 Snacks & Extras' },
              ]}
            />
          </div>
        )}

        {/* Mode Switcher Tabs: Your Saved Foods vs AI Photo & Chat */}
        <div className="flex items-center p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setLogMode('search')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              logMode === 'search'
                ? 'bg-white text-slate-900 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Your Saved Foods</span>
          </button>
          <button
            type="button"
            onClick={() => setLogMode('scan')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              logMode === 'scan'
                ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-emerald-600" />
            <span>AI Photo &amp; Chat</span>
            <span className="text-[10px] px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold uppercase tracking-wider inline-flex items-center gap-0.5">
              <Sparkles className="w-2.5 h-2.5" /> AI
            </span>
          </button>
        </div>

        {logMode === 'scan' ? (
          <PhotoFoodScanner
            targetDate={targetDate}
            mealType={effectiveMealType}
            mealLabel={effectiveMealMeta.label}
            onSuccess={() => {
              if (onSuccess) onSuccess()
            }}
            onClose={onClose}
            onSwitchToSearch={() => setLogMode('search')}
          />
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">

        {/* Food Search & Selection */}
        {!selectedFood ? (
          <div className="space-y-2">
            <Input
              label="Search Your Previously Used Foods"
              placeholder="e.g. Oatmeal, Chicken breast, Dal, Roti..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4 text-slate-400" />}
              rightIcon={isSearching ? <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> : undefined}
              autoFocus
            />

            <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white shadow-2xs">
              {isSearching && searchResults.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
                  <span>Searching your saved foods...</span>
                </div>
              ) : searchError ? (
                <div className="p-4 text-center text-xs text-rose-600 bg-rose-50/50">
                  {searchError}
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 space-y-3">
                  <p>
                    {searchQuery.trim()
                      ? `No saved foods matched "${searchQuery}". Use AI Photo & Chat to log new foods — they'll be saved here automatically!`
                      : 'No saved foods yet. Log your first meal with AI Photo & Chat and it will appear here for quick reuse.'}
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setLogMode('scan')}
                    leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                  >
                    Log with AI Photo &amp; Chat
                  </Button>
                </div>
              ) : (
                searchResults.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => handleSelectFood(food)}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50/70 transition-colors flex items-center justify-between group cursor-pointer"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-semibold text-slate-900 group-hover:text-emerald-700 truncate">
                          {food.name}
                        </p>
                        {food.brand && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                            {food.brand}
                          </span>
                        )}
                        {food.is_system && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium inline-flex items-center gap-0.5">
                            <Sparkles className="w-2.5 h-2.5" /> Verified
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                          {Math.round(food.nutrients_per_100g.calories)} kcal
                        </span>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-100">
                          P: {food.nutrients_per_100g.protein_g}g
                        </span>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-100">
                          C: {food.nutrients_per_100g.carbs_g}g
                        </span>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-purple-50 text-purple-700 border border-purple-100">
                          F: {food.nutrients_per_100g.fat_g}g
                        </span>
                        <span className="text-[10px] text-slate-400">per 100g</span>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      Select &rarr;
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          /* Food Selected Details & Quantity */
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                  Selected Food
                </span>
                <h4 className="text-base font-bold text-slate-900 mt-1">{selectedFood.name}</h4>
                {selectedFood.brand && (
                  <p className="text-xs text-slate-500">{selectedFood.brand}</p>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedFood(null)}
              >
                Change Food
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Serving Size
                </label>
                <select
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 shadow-2xs"
                  value={selectedServing?.description || ''}
                  onChange={(e) => {
                    const found = selectedFood.serving_sizes.find(
                      (s) => s.description === e.target.value
                    )
                    if (found) setSelectedServing(found)
                    else if (e.target.value === '100g standard portion') {
                      setSelectedServing({
                        description: '100g standard portion',
                        weight_g: 100,
                      })
                    }
                  }}
                >
                  {selectedFood.serving_sizes.map((s, idx) => (
                    <option key={idx} value={s.description}>
                      {s.description} ({s.weight_g}g)
                    </option>
                  ))}
                  <option value="100g standard portion">100g standard portion (100g)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Number of Servings
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDecreaseServings}
                    disabled={!isNaN(parsedServings) && parsedServings <= MIN_SERVINGS}
                    className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-base flex items-center justify-center transition-colors cursor-pointer shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
                    aria-label="Decrease servings"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    step="any"
                    min={MIN_SERVINGS}
                    max={MAX_SERVINGS}
                    className={`flex-1 text-center rounded-xl border bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 shadow-2xs transition-colors ${
                      servingsError
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
                    }`}
                    value={servingsInput}
                    onChange={handleServingsChange}
                    aria-label="Number of servings"
                  />
                  <button
                    type="button"
                    onClick={handleIncreaseServings}
                    disabled={!isNaN(parsedServings) && parsedServings >= MAX_SERVINGS}
                    className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-base flex items-center justify-center transition-colors cursor-pointer shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
                    aria-label="Increase servings"
                  >
                    +
                  </button>
                </div>
                {servingsError && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {servingsError}
                  </p>
                )}
              </div>
            </div>

            {/* Nutrition Estimate Banner */}
            <div className="bg-white rounded-xl p-3 border border-emerald-100 shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800 border-b border-slate-100 pb-2">
                <span className="flex items-center gap-1.5 text-emerald-800 font-bold">
                  <Flame className="w-4 h-4 text-emerald-600" />
                  ~{estimatedCalories} kcal total
                </span>
                <span className="text-slate-600 font-medium">
                  Total Weight: <strong className="text-slate-900">{selectedWeightG}g</strong>
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-blue-50/60 border border-blue-100/80 rounded-lg p-1.5">
                  <div className="text-[10px] text-blue-600 font-bold uppercase tracking-wider">Protein</div>
                  <div className="text-sm font-bold text-blue-900">{estimatedProtein}g</div>
                </div>
                <div className="bg-amber-50/60 border border-amber-100/80 rounded-lg p-1.5">
                  <div className="text-[10px] text-amber-600 font-bold uppercase tracking-wider">Carbs</div>
                  <div className="text-sm font-bold text-amber-900">{estimatedCarbs}g</div>
                </div>
                <div className="bg-purple-50/60 border border-purple-100/80 rounded-lg p-1.5">
                  <div className="text-[10px] text-purple-600 font-bold uppercase tracking-wider">Fat</div>
                  <div className="text-sm font-bold text-purple-900">{estimatedFat}g</div>
                </div>
              </div>
            </div>
          </div>
        )}

        <Input
          label="Notes (Optional)"
          placeholder="e.g. Added half spoon of honey, organic, cooked with olive oil..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={500}
        />

        <div className="pt-2 flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={isLoading}
            disabled={!selectedFood}
            leftIcon={<Check className="w-4 h-4" />}
          >
            Log to {effectiveMealMeta.label}
          </Button>
        </div>
      </form>
    )}
  </div>
</Modal>
  )
}
