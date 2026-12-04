import { useState, useEffect } from 'react'
import type { FC, FormEvent } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  HardDrive,
  Info,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  Wifi,
  XCircle,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card.tsx'
import { Button } from '../components/ui/Button.tsx'
import { Input } from '../components/ui/Input.tsx'
import { Select } from '../components/ui/Select.tsx'
import { Badge } from '../components/ui/Badge.tsx'
import { LoadingSpinner } from '../components/ui/LoadingSpinner.tsx'
import { DEFAULT_TARGETS, useApp } from '../context/AppContext.tsx'
import { DEFAULT_DEV_USER_ID, getApiBaseUrl } from '../api/client.ts'
import type { ActivityLevel, GoalType, SexType, UnitSystem } from '../types/user.ts'
import {
  clearStoredAiKey,
  getAiKeyStatus,
  setStoredAiKey,
  testAiKey,
  type KeyStorageStatus,
  type KeyTestResult,
} from '../services/aiVision/index.ts'

export const SettingsPage: FC = () => {
  const {
    devUserId,
    setDevUserId,
    targets,
    userSettings,
    isLoadingSettings,
    updateCustomTargets,
    updateProfile,
    recalculateTargets,
    setOnboardingModalOpen,
    health,
    healthStatus,
    checkHealth,
    addToast,
  } = useApp()

  // Targets Form State
  const [calories, setCalories] = useState(targets.calories.toString())
  const [protein, setProtein] = useState(targets.protein_g.toString())
  const [carbs, setCarbs] = useState(targets.carbs_g.toString())
  const [fat, setFat] = useState(targets.fat_g.toString())
  const [water, setWater] = useState(targets.water_ml.toString())
  const [isSavingTargets, setIsSavingTargets] = useState(false)
  const [isRecalculating, setIsRecalculating] = useState(false)

  // Profile Form State
  const [heightCm, setHeightCm] = useState('175')
  const [weightKg, setWeightKg] = useState('75')
  const [ageYears, setAgeYears] = useState('28')
  const [sex, setSex] = useState<SexType>('male')
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderately_active')
  const [goal, setGoal] = useState<GoalType>('maintain')
  const [unitSystemState, setUnitSystemState] = useState<UnitSystem>('metric')
  const [isSavingProfile, setIsSavingProfile] = useState(false)

  // Dev User Form State
  const [inputUserId, setInputUserId] = useState(devUserId)
  const [isRefreshingHealth, setIsRefreshingHealth] = useState(false)
  const [isDevDrawerOpen, setIsDevDrawerOpen] = useState(false)

  // Client AI Key State (Persistent IndexedDB + Web Crypto)
  const [keyStatus, setKeyStatus] = useState<KeyStorageStatus>({
    configured: false,
    maskedKey: null,
    storageMode: 'indexeddb_encrypted',
    updatedAt: null,
  })
  const [geminiKeyInput, setGeminiKeyInput] = useState('')
  const [isLoadingKeyStatus, setIsLoadingKeyStatus] = useState(true)
  const [isSavingKey, setIsSavingKey] = useState(false)
  const [isTestingKey, setIsTestingKey] = useState(false)
  const [isReplacingKey, setIsReplacingKey] = useState(false)
  const [keyTestResult, setKeyTestResult] = useState<KeyTestResult | null>(null)

  useEffect(() => {
    let active = true
    void getAiKeyStatus()
      .then((status) => {
        if (active) setKeyStatus(status)
      })
      .finally(() => {
        if (active) setIsLoadingKeyStatus(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Synchronize state when userSettings changes
  useEffect(() => {
    if (userSettings) {
      setCalories(userSettings.calorie_target.toString())
      setProtein(userSettings.protein_target_g.toString())
      setCarbs(userSettings.carb_target_g.toString())
      setFat(userSettings.fat_target_g.toString())
      setWater(userSettings.water_target_ml.toString())
      setUnitSystemState(userSettings.unit_system)

      if (userSettings.profile) {
        const p = userSettings.profile
        if (p.height_cm) setHeightCm(p.height_cm.toString())
        if (p.weight_kg) setWeightKg(p.weight_kg.toString())
        if (p.age_years) setAgeYears(p.age_years.toString())
        if (p.sex) setSex(p.sex)
        if (p.activity_level) setActivityLevel(p.activity_level)
        if (p.goal) setGoal(p.goal)
      }
    }
  }, [userSettings])

  const handleSaveTargets = async (e: FormEvent) => {
    e.preventDefault()
    setIsSavingTargets(true)
    try {
      await updateCustomTargets({
        calorie_target: parseInt(calories, 10) || DEFAULT_TARGETS.calories,
        protein_target_g: parseFloat(protein) || DEFAULT_TARGETS.protein_g,
        carb_target_g: parseFloat(carbs) || DEFAULT_TARGETS.carbs_g,
        fat_target_g: parseFloat(fat) || DEFAULT_TARGETS.fat_g,
        water_target_ml: parseInt(water, 10) || DEFAULT_TARGETS.water_ml,
        unit_system: unitSystemState,
      })
      addToast('Daily nutritional targets saved (Manual Override active)', 'success')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save targets'
      addToast(msg, 'error')
    } finally {
      setIsSavingTargets(false)
    }
  }

  const handleRecalculate = async () => {
    setIsRecalculating(true)
    try {
      await recalculateTargets()
      addToast('Targets recalculated from Mifflin–St Jeor profile!', 'success')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to recalculate targets'
      addToast(msg, 'error')
    } finally {
      setIsRecalculating(false)
    }
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setIsSavingProfile(true)
    try {
      await updateProfile({
        height_cm: parseFloat(heightCm) || undefined,
        weight_kg: parseFloat(weightKg) || undefined,
        age_years: parseInt(ageYears, 10) || undefined,
        sex,
        activity_level: activityLevel,
        goal,
        unit_system: unitSystemState,
      })
      addToast(
        userSettings?.is_custom_override
          ? 'Profile saved! (Note: Manual targets are preserved)'
          : 'Profile saved & targets automatically updated!',
        'success'
      )
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile'
      addToast(msg, 'error')
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleSaveDevUser = (e: FormEvent) => {
    e.preventDefault()
    const clean = inputUserId.trim()
    if (!/^[0-9a-fA-F]{24}$/.test(clean)) {
      addToast('User ID must be a 24-character hexadecimal ObjectId', 'error')
      return
    }
    setDevUserId(clean)
    addToast('Switched active developer User ID', 'success')
  }

  const handleResetDevUser = () => {
    setInputUserId(DEFAULT_DEV_USER_ID)
    setDevUserId(DEFAULT_DEV_USER_ID)
    addToast('Reset to default dev user ID', 'info')
  }

  const handleSaveAiKey = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = geminiKeyInput.trim()
    if (!trimmed) {
      addToast('Please paste a valid Gemini API key', 'error')
      return
    }
    setIsSavingKey(true)
    setKeyTestResult(null)
    try {
      const status = await setStoredAiKey(trimmed)
      setKeyStatus(status)
      setGeminiKeyInput('')
      setIsReplacingKey(false)
      addToast(
        status.storageMode === 'memory_only'
          ? 'Gemini key saved for this session (memory fallback)'
          : 'Gemini API key saved persistently to browser storage',
        'success'
      )
      // Automatically test the newly saved key
      setIsTestingKey(true)
      const result = await testAiKey()
      setKeyTestResult(result)
      if (!result.valid) {
        addToast(result.message, 'error')
      }
    } finally {
      setIsSavingKey(false)
      setIsTestingKey(false)
    }
  }

  const handleTestAiKey = async () => {
    setIsTestingKey(true)
    setKeyTestResult(null)
    try {
      const result = await testAiKey()
      setKeyTestResult(result)
      addToast(result.message, result.valid ? 'success' : 'error')
    } finally {
      setIsTestingKey(false)
    }
  }

  const handleClearAiKey = async () => {
    await clearStoredAiKey()
    const status = await getAiKeyStatus()
    setKeyStatus(status)
    setGeminiKeyInput('')
    setIsReplacingKey(false)
    setKeyTestResult(null)
    addToast('Removed Gemini API key from this browser', 'info')
  }

  if (isLoadingSettings && !userSettings) {
    return <LoadingSpinner text="Loading user configuration..." className="py-20" />
  }

  const isOverride = userSettings?.is_custom_override ?? false

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Application Settings</h2>
          <p className="text-xs text-slate-500">
            Personal body metrics, energy metabolism targets, and client-side preferences
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setOnboardingModalOpen(true)}
          leftIcon={<Sparkles className="w-4 h-4 text-emerald-600" />}
        >
          {userSettings?.profile?.is_onboarding_completed
            ? 'Rerun Onboarding Wizard'
            : 'Start Onboarding Wizard'}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Physical Profile & Metabolism Card */}
        <Card>
          <CardHeader>
            <CardTitle>
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-emerald-600" />
                <span>Physical Profile & Metabolism</span>
              </div>
              <Badge variant={userSettings?.profile?.is_onboarding_completed ? 'emerald' : 'amber'}>
                {userSettings?.profile?.is_onboarding_completed ? 'Profile Active' : 'Unconfigured'}
              </Badge>
            </CardTitle>
            <CardDescription>
              Biological attributes used for the Mifflin–St Jeor energy expenditure equations.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Metabolism Summary Chips */}
            {userSettings?.bmr_estimate && userSettings?.tdee_estimate && (
              <div className="grid grid-cols-2 gap-3 p-3.5 bg-emerald-50/70 border border-emerald-100 rounded-xl">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Basal Metabolic Rate
                  </span>
                  <div className="text-lg font-extrabold text-emerald-950">
                    {Math.round(userSettings.bmr_estimate)}
                    <span className="text-xs font-normal text-emerald-800 ml-1">kcal/day</span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Maintenance (TDEE)
                  </span>
                  <div className="text-lg font-extrabold text-emerald-950">
                    {Math.round(userSettings.tdee_estimate)}
                    <span className="text-xs font-normal text-emerald-800 ml-1">kcal/day</span>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  step="0.5"
                  min="50"
                  max="260"
                  label="Height (cm)"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  required
                />
                <Input
                  type="number"
                  step="0.1"
                  min="20"
                  max="500"
                  label="Weight (kg)"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  min="18"
                  max="120"
                  label="Age (Years)"
                  value={ageYears}
                  onChange={(e) => setAgeYears(e.target.value)}
                  required
                />
                <Select
                  label="BMR Sex Equation"
                  value={sex}
                  onChange={(e) => setSex(e.target.value as SexType)}
                  options={[
                    { value: 'male', label: 'Male (+5 constant)' },
                    { value: 'female', label: 'Female (-161 constant)' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Activity Level"
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                  options={[
                    { value: 'sedentary', label: 'Sedentary (1.2×)' },
                    { value: 'lightly_active', label: 'Lightly Active (1.375×)' },
                    { value: 'moderately_active', label: 'Moderately Active (1.55×)' },
                    { value: 'very_active', label: 'Very Active (1.725×)' },
                    { value: 'extremely_active', label: 'Extremely Active (1.9×)' },
                  ]}
                />
                <Select
                  label="Nutritional Goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as GoalType)}
                  options={[
                    { value: 'maintain', label: 'Maintain (±0 kcal, 1.4g/kg P)' },
                    { value: 'lose', label: 'Deficit / Fat Loss (-400 kcal, 1.8g/kg P)' },
                    { value: 'gain', label: 'Surplus / Muscle (+300 kcal, 2.0g/kg P)' },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500">
                  {isOverride
                    ? '⚠️ Target override active: targets will not change automatically'
                    : '✨ Targets will recalculate automatically on save'}
                </span>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isSavingProfile}
                  leftIcon={<Check className="w-4 h-4" />}
                >
                  Save Profile
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Daily Target Goals Card */}
        <Card>
          <CardHeader>
            <CardTitle>
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-emerald-600" />
                <span>Daily Nutrition Targets</span>
              </div>
              <Badge variant={isOverride ? 'purple' : 'emerald'}>
                {isOverride ? 'Manual Override' : 'Formula Calculated'}
              </Badge>
            </CardTitle>
            <CardDescription>
              Customizable daily calorie budget, macronutrient grams, and water targets.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Override Advisory & Recalculate Button */}
            {isOverride ? (
              <div className="p-3 bg-purple-50 border border-purple-100 rounded-xl flex items-center justify-between gap-3 text-xs text-purple-900">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>Manual targets override formula updates.</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRecalculate}
                  isLoading={isRecalculating}
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  className="shrink-0 bg-white hover:bg-purple-50 text-purple-700 border-purple-200"
                >
                  Recalculate
                </Button>
              </div>
            ) : (
              <div className="p-3 bg-emerald-50/60 border border-emerald-100 rounded-xl flex items-center justify-between text-xs text-emerald-800">
                <span>Targets synchronizing automatically with your profile.</span>
                <span className="font-semibold text-emerald-900">Mifflin–St Jeor</span>
              </div>
            )}

            <form onSubmit={handleSaveTargets} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  min="500"
                  max="15000"
                  label="Target Calories (kcal)"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  required
                />
                <Input
                  type="number"
                  min="0"
                  max="1000"
                  label="Target Protein (g)"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  min="0"
                  max="1500"
                  label="Target Carbs (g)"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  required
                />
                <Input
                  type="number"
                  min="0"
                  max="500"
                  label="Target Fat (g)"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  required
                />
              </div>

              <Input
                type="number"
                min="0"
                max="20000"
                label="Target Water (ml)"
                value={water}
                onChange={(e) => setWater(e.target.value)}
              />

              <div className="pt-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Saving manual values engages Custom Override mode.
                </span>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSavingTargets}
                  leftIcon={<Check className="w-4 h-4" />}
                >
                  Save Targets
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Collapsible Developer Diagnostics & Identity */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-sky-600" />
                    <span>Developer Diagnostics &amp; Identity</span>
                  </div>
                  <Badge variant="blue">DEV MODE &bull; v0.3.0</Badge>
                </CardTitle>
                <CardDescription>
                  Phase 3 Foundation diagnostics, X-User-ID scoping, and backend health checks.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsDevDrawerOpen((prev) => !prev)}
              >
                {isDevDrawerOpen ? 'Hide' : 'Expand'}
              </Button>
            </div>
          </CardHeader>
          {isDevDrawerOpen && (
            <CardContent className="space-y-4">
              <form onSubmit={handleSaveDevUser} className="space-y-3">
                <Input
                  label="Active Dev User ID (24 Hex ObjectId)"
                  value={inputUserId}
                  onChange={(e) => setInputUserId(e.target.value)}
                  placeholder="65f000000000000000000001"
                  required
                />

                <div className="flex items-center justify-between pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetDevUser}
                  >
                    Reset Default
                  </Button>
                  <Button type="submit" variant="primary" size="sm">
                    Apply User
                  </Button>
                </div>
              </form>

              <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-semibold">Backend API URL:</span>
                  <span className="font-mono text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {getApiBaseUrl()}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-semibold">Health Status:</span>
                  <div className="flex items-center gap-1.5 font-bold">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        healthStatus === 'healthy'
                          ? 'bg-emerald-500'
                          : healthStatus === 'degraded'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      }`}
                    />
                    <span className="capitalize">{healthStatus}</span>
                    {health?.database.latency_ms && (
                      <span className="text-slate-400 font-normal">
                        ({health.database.latency_ms.toFixed(1)}ms ping)
                      </span>
                    )}
                  </div>
                </div>
                <div className="pt-1 flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      setIsRefreshingHealth(true)
                      await checkHealth()
                      setIsRefreshingHealth(false)
                      addToast('Backend health verified', 'info')
                    }}
                    isLoading={isRefreshingHealth}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  >
                    Check Connectivity
                  </Button>
                </div>
              </div>
            </CardContent>
          )}
        </Card>

        {/* Rich Client-Side Gemini API Key Management Card */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-emerald-50/60 via-white to-purple-50/40">
            <CardTitle>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
                  <KeyRound className="w-4 h-4" />
                </div>
                <span>Gemini AI Photo &amp; Chat (BYOK)</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {isLoadingKeyStatus ? (
                  <Badge variant="slate" size="sm">Checking...</Badge>
                ) : keyStatus.configured ? (
                  keyTestResult ? (
                    keyTestResult.valid ? (
                      <Badge variant="emerald" size="sm" dot>
                        Verified &amp; Connected
                      </Badge>
                    ) : (
                      <Badge variant="rose" size="sm" dot>
                        Check Failed
                      </Badge>
                    )
                  ) : (
                    <Badge variant="blue" size="sm" dot>
                      Configured Locally
                    </Badge>
                  )
                ) : (
                  <Badge variant="slate" size="sm">Not Configured</Badge>
                )}

                <Badge variant="purple" size="sm">
                  {keyStatus.storageMode === 'indexeddb_encrypted'
                    ? 'IndexedDB (AES-GCM)'
                    : keyStatus.storageMode === 'indexeddb_plain'
                    ? 'IndexedDB'
                    : 'Memory Fallback'}
                </Badge>
              </div>
            </CardTitle>
            <CardDescription>
              Used for AI food photo scanning and natural-language meal chat. Your key stays strictly in this browser and is never sent to NutriTrack&apos;s backend or MongoDB.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-5">
            {/* Active Key Summary Panel */}
            {keyStatus.configured && !isReplacingKey && (
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                        <span>Saved Browser Credential</span>
                        <code className="font-mono text-[11px] bg-white px-2 py-0.5 rounded-lg border border-emerald-200 text-emerald-900">
                          {keyStatus.maskedKey}
                        </code>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                        <HardDrive className="w-3 h-3" />
                        <span>
                          Stored via{' '}
                          {keyStatus.storageMode === 'indexeddb_encrypted'
                            ? 'IndexedDB + Web Crypto AES-GCM'
                            : keyStatus.storageMode === 'indexeddb_plain'
                            ? 'IndexedDB'
                            : 'Memory-only fallback (session only)'}
                        </span>
                        {keyStatus.updatedAt && (
                          <span>
                            &bull; Updated {new Date(keyStatus.updatedAt).toLocaleDateString()}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Connection Test Result Banner */}
                {keyTestResult && (
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                      keyTestResult.valid
                        ? 'bg-emerald-100/70 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {keyTestResult.valid ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <p className="font-semibold">{keyTestResult.message}</p>
                      {keyTestResult.errorType === 'quota_exceeded' && (
                        <p className="text-[11px] opacity-90">
                          Wait a minute for free-tier RPM/RPD reset, or continue logging via Your Saved Foods.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Controls: Test, Replace, Remove */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleTestAiKey}
                    isLoading={isTestingKey}
                    leftIcon={<Wifi className="w-3.5 h-3.5" />}
                  >
                    Test API Key
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsReplacingKey(true)
                      setKeyTestResult(null)
                    }}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  >
                    Replace Key
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearAiKey}
                    className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 ml-auto"
                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  >
                    Remove Key
                  </Button>
                </div>
              </div>
            )}

            {/* Configure / Replace Form */}
            {(!keyStatus.configured || isReplacingKey) && (
              <form onSubmit={handleSaveAiKey} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
                <Input
                  type="password"
                  label={isReplacingKey ? 'Enter Replacement Gemini API Key' : 'Configure Gemini API Key'}
                  placeholder="Paste key from Google AI Studio (AIzaSy...)"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  helperText="Only needed once per browser. Requests go directly from your browser to Google's Gemini API."
                />

                {keyTestResult && !keyTestResult.valid && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{keyTestResult.message}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 underline inline-flex items-center gap-1"
                  >
                    Get free Gemini key <ExternalLink className="w-3 h-3" />
                  </a>

                  <div className="flex items-center gap-2">
                    {isReplacingKey && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setIsReplacingKey(false)
                          setGeminiKeyInput('')
                        }}
                      >
                        Cancel
                      </Button>
                    )}
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={isSavingKey || isTestingKey}
                      disabled={!geminiKeyInput.trim()}
                      leftIcon={<Check className="w-3.5 h-3.5" />}
                    >
                      Save &amp; Test Key
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {/* Browser-Specific & Security Limitation Notice */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-[11px] text-slate-600 space-y-1.5 leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Browser Storage &amp; Security Notice</span>
              </div>
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  <strong>Browser-specific persistence:</strong> Your key is saved in this browser&apos;s IndexedDB. You will need to re-enter it on another device or after clearing browser site data.
                </li>
                <li>
                  <strong>Zero backend exposure:</strong> The key is never transmitted to NutriTrack&apos;s FastAPI server, never stored in MongoDB, and omitted from logs and error messages.
                </li>
                <li>
                  <strong>Encryption scope:</strong> Web Crypto AES-GCM encryption protects against casual plaintext inspection, but does <em>not</em> protect against XSS if malicious scripts execute in the same origin. Avoid saving keys on shared or untrusted devices.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
