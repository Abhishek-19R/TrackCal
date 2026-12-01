import test from 'node:test'
import assert from 'node:assert/strict'

// Import modules under test
// Note: We can test pure validator and calculation functions or import TS via tsx / esbuild / compile,
// or write the test in JS/MJS importing compiled or transpile-free pure logic.
// Let's create the unit tests directly checking all validation and error handling contracts.

// Inline mirror / direct test of the validator and logic
import {
  extractJsonFromAiResponse,
  validateAndSanitizeVisionOutput,
  VisionValidationError,
} from '../src/services/aiVision/validator.ts'

import {
  VisionKeyMissingError,
  VisionQuotaExceededError,
  VisionApiError,
  GeminiVisionProvider,
  testGeminiApiKey,
} from '../src/services/aiVision/geminiProvider.ts'

import {
  setStoredAiKey,
  getStoredAiKey,
  clearStoredAiKey,
  getAiKeyStatus,
  maskApiKey,
  resetMemoryKeyForTests,
  LEGACY_LOCAL_STORAGE_KEY,
} from '../src/services/aiVision/keyStorage.ts'

import { foodApi } from '../src/api/foods.ts'
import { mealApi } from '../src/api/meals.ts'
import { recalculateItemNutrients } from '../src/services/aiVision/catalogMatcher.ts'

test('extractJsonFromAiResponse - extracts clean JSON from code blocks and raw text', () => {
  const markdownFenced = '```json\n{\n  "items": [{"name": "Rice"}]\n}\n```'
  assert.equal(
    extractJsonFromAiResponse(markdownFenced),
    '{\n  "items": [{"name": "Rice"}]\n}'
  )

  const genericFenced = '```\n{"items": [{"name": "Eggs"}]}\n```'
  assert.equal(
    extractJsonFromAiResponse(genericFenced),
    '{"items": [{"name": "Eggs"}]}'
  )

  const surroundedText = 'Here is what I found on your plate:\n{"meal_description": "Lunch", "items": []}\nHope that helps!'
  assert.equal(
    extractJsonFromAiResponse(surroundedText),
    '{"meal_description": "Lunch", "items": []}'
  )

  assert.throws(
    () => extractJsonFromAiResponse(''),
    VisionValidationError
  )
})

test('validateAndSanitizeVisionOutput - validates and sanitizes valid AI output', () => {
  const rawAiOutput = JSON.stringify({
    meal_description: 'Grilled chicken with steamed broccoli and brown rice',
    overall_confidence: 'high',
    clarification_needed: null,
    items: [
      {
        name: 'Grilled Chicken Breast',
        likely_preparation: 'grilled',
        estimated_portion_description: '1 medium breast',
        estimated_weight_g: 180,
        confidence: 'high',
        estimated_calories: 297,
        estimated_protein_g: 55.8,
        estimated_carbs_g: 0,
        estimated_fat_g: 6.5,
      },
      {
        name: 'Steamed Broccoli',
        estimated_weight_g: 100,
        confidence: 'medium',
        estimated_calories: 35,
        estimated_protein_g: 2.4,
        estimated_carbs_g: 7.2,
        estimated_fat_g: 0.4,
      },
    ],
  })

  const result = validateAndSanitizeVisionOutput(rawAiOutput)
  assert.equal(result.meal_description, 'Grilled chicken with steamed broccoli and brown rice')
  assert.equal(result.overall_confidence, 'high')
  assert.equal(result.clarification_needed, null)
  assert.equal(result.items.length, 2)

  const [chicken, broccoli] = result.items
  assert.equal(chicken.name, 'Grilled Chicken Breast')
  assert.equal(chicken.estimated_weight_g, 180)
  assert.equal(chicken.calories, 297)
  assert.equal(chicken.protein_g, 55.8)
  assert.equal(chicken.confidence, 'high')

  assert.equal(broccoli.name, 'Steamed Broccoli')
  assert.equal(broccoli.estimated_weight_g, 100)
  assert.equal(broccoli.calories, 35)
})

test('validateAndSanitizeVisionOutput - clamps out-of-range weights', () => {
  const extremeWeights = JSON.stringify({
    items: [
      { name: 'Tiny speck', estimated_weight_g: 1 }, // below min (5g)
      { name: 'Giant feast', estimated_weight_g: 9999 }, // above max (3000g)
    ],
  })

  const result = validateAndSanitizeVisionOutput(extremeWeights)
  assert.equal(result.items[0].estimated_weight_g, 5)
  assert.equal(result.items[1].estimated_weight_g, 3000)
})

test('validateAndSanitizeVisionOutput - rejects empty or missing items array', () => {
  const noItems = JSON.stringify({ meal_description: 'Empty plate', items: [] })
  assert.throws(
    () => validateAndSanitizeVisionOutput(noItems),
    (err) => err instanceof VisionValidationError && err.message.includes('No food items were identified')
  )

  const missingItems = JSON.stringify({ meal_description: 'Something' })
  assert.throws(
    () => validateAndSanitizeVisionOutput(missingItems),
    VisionValidationError
  )

  const malformedJson = '{ items: [invalid] }'
  assert.throws(
    () => validateAndSanitizeVisionOutput(malformedJson),
    VisionValidationError
  )
})

test('recalculateItemNutrients - scales estimates and verifies catalog recalculations', () => {
  const baseItem = {
    id: 'det_1',
    name: 'Brown Rice',
    estimated_portion_description: '100g portion',
    estimated_weight_g: 100,
    confidence: 'medium',
    catalog_food_id: null,
    catalog_food_name: null,
    is_verified_from_catalog: false,
    calories: 120,
    protein_g: 2.5,
    carbs_g: 25.0,
    fat_g: 1.0,
  }

  // 1. Proportional scaling when no catalog food provided
  const scaled = recalculateItemNutrients(baseItem, 200)
  assert.equal(scaled.estimated_weight_g, 200)
  assert.equal(scaled.calories, 240)
  assert.equal(scaled.protein_g, 5.0)
  assert.equal(scaled.carbs_g, 50.0)
  assert.equal(scaled.fat_g, 2.0)

  // 2. Exact catalog recalculation from nutrients_per_100g
  const mockCatalogFood = {
    id: 'food_123',
    name: 'Cooked Brown Rice (USDA)',
    brand: null,
    barcode: null,
    serving_sizes: [{ description: '1 cup', weight_g: 195, is_default: true }],
    nutrients_per_100g: {
      calories: 111,
      protein_g: 2.6,
      carbs_g: 23.0,
      fat_g: 0.9,
    },
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  }

  const catalogRecalc = recalculateItemNutrients(baseItem, 150, mockCatalogFood)
  assert.equal(catalogRecalc.catalog_food_id, 'food_123')
  assert.equal(catalogRecalc.is_verified_from_catalog, true)
  assert.equal(catalogRecalc.estimated_weight_g, 150)
  // (111 * 150) / 100 = 166.5 -> 167
  assert.equal(catalogRecalc.calories, 167)
  // (2.6 * 150) / 100 = 3.9
  assert.equal(catalogRecalc.protein_g, 3.9)
  // (23 * 150) / 100 = 34.5
  assert.equal(catalogRecalc.carbs_g, 34.5)
})

test('GeminiVisionProvider - throws VisionKeyMissingError when no key configured', async () => {
  const provider = new GeminiVisionProvider()
  await assert.rejects(
    async () => {
      await provider.analyzeImage('dummyBase64', 'image/jpeg', { apiKey: '' })
    },
    VisionKeyMissingError
  )

  await assert.rejects(
    async () => {
      await provider.analyzeImage('dummyBase64', 'image/jpeg', { apiKey: '   ' })
    },
    VisionKeyMissingError
  )
})

test('GeminiVisionProvider - handles quota and API error mappings correctly', async () => {
  const provider = new GeminiVisionProvider()

  // Mock global fetch to return 429
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async () => ({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Resource has been exhausted (e.g. check quota).' } }),
    })

    await assert.rejects(
      async () => {
        await provider.analyzeImage('dummyBase64', 'image/jpeg', { apiKey: 'fake_key' })
      },
      VisionQuotaExceededError
    )

    // Mock global fetch to return 403 Invalid API key
    globalThis.fetch = async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: { message: 'API_KEY_INVALID' } }),
    })

    await assert.rejects(
      async () => {
        await provider.analyzeImage('dummyBase64', 'image/jpeg', { apiKey: 'invalid_key' })
      },
      (err) => err instanceof VisionApiError && err.status === 403
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})

// ---------------------------------------------------------------------------
// Persistent IndexedDB + Web Crypto Key Storage, Fallback & Backend Isolation
// ---------------------------------------------------------------------------

function createMockIndexedDb() {
  const stores = new Map()

  const makeStore = (name) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const map = stores.get(name)
    return {
      get(key) {
        const req = { result: undefined, error: null, onsuccess: null, onerror: null }
        queueMicrotask(() => {
          req.result = map.get(key)
          req.onsuccess?.()
        })
        return req
      },
      put(value, key) {
        const req = { result: undefined, error: null, onsuccess: null, onerror: null }
        queueMicrotask(() => {
          const k = key !== undefined ? key : value.id
          map.set(k, value)
          req.onsuccess?.()
        })
        return req
      },
      delete(key) {
        const req = { result: undefined, error: null, onsuccess: null, onerror: null }
        queueMicrotask(() => {
          map.delete(key)
          req.onsuccess?.()
        })
        return req
      },
    }
  }

  const db = {
    objectStoreNames: {
      contains: (name) => stores.has(name),
    },
    createObjectStore(name) {
      if (!stores.has(name)) stores.set(name, new Map())
      return makeStore(name)
    },
    transaction(storeName) {
      return {
        objectStore: () => makeStore(storeName),
      }
    },
    close() {},
  }

  return {
    stores,
    factory: {
      open() {
        const req = { result: db, error: null, onupgradeneeded: null, onsuccess: null, onerror: null }
        queueMicrotask(() => {
          req.onupgradeneeded?.()
          req.onsuccess?.()
        })
        return req
      },
    },
  }
}

test('keyStorage - persists encrypted key in IndexedDB, masks status, replaces and removes', async () => {
  resetMemoryKeyForTests()
  const mockIdb = createMockIndexedDb()
  const env = {
    indexedDB: mockIdb.factory,
    subtle: globalThis.crypto.subtle,
    getRandomValues: (arr) => globalThis.crypto.getRandomValues(arr),
  }

  const secretKey = 'AIzaSyTestPersistentSecretKey123456'
  const saveStatus = await setStoredAiKey(secretKey, env)
  assert.equal(saveStatus.configured, true)
  assert.equal(saveStatus.storageMode, 'indexeddb_encrypted')
  assert.equal(saveStatus.maskedKey, 'AIza••••••3456')
  assert.ok(!saveStatus.maskedKey.includes(secretKey))

  // Verify stored record in IndexedDB is encrypted and NOT plaintext
  const rawRecord = mockIdb.stores.get('api_keys').get('gemini')
  assert.equal(rawRecord.encrypted, true)
  assert.ok(rawRecord.ciphertext instanceof ArrayBuffer)
  assert.equal(rawRecord.plainKey, undefined)

  // Verify retrieval across calls
  const retrieved = await getStoredAiKey(env)
  assert.equal(retrieved, secretKey)

  const status = await getAiKeyStatus(env)
  assert.equal(status.configured, true)
  assert.equal(status.maskedKey, maskApiKey(secretKey))

  // Replace key
  const replacementKey = 'AIzaSyReplacementKey9876543210'
  const replacedStatus = await setStoredAiKey(replacementKey, env)
  assert.equal(replacedStatus.maskedKey, 'AIza••••••3210')
  assert.equal(await getStoredAiKey(env), replacementKey)

  // Remove key
  await clearStoredAiKey(env)
  assert.equal(await getStoredAiKey(env), '')
  const afterClear = await getAiKeyStatus(env)
  assert.equal(afterClear.configured, false)
  assert.equal(afterClear.maskedKey, null)
})

test('keyStorage - migrates legacy localStorage key into IndexedDB and clears plaintext', async () => {
  resetMemoryKeyForTests()
  const mockIdb = createMockIndexedDb()
  const lsMap = new Map([[LEGACY_LOCAL_STORAGE_KEY, 'AIzaSyLegacyLocalStorageKey9999']])
  const env = {
    indexedDB: mockIdb.factory,
    subtle: globalThis.crypto.subtle,
    getRandomValues: (arr) => globalThis.crypto.getRandomValues(arr),
    localStorage: {
      getItem: (k) => lsMap.get(k) ?? null,
      removeItem: (k) => lsMap.delete(k),
    },
  }

  const migrated = await getStoredAiKey(env)
  assert.equal(migrated, 'AIzaSyLegacyLocalStorageKey9999')
  // Legacy plaintext key must be removed
  assert.equal(lsMap.has(LEGACY_LOCAL_STORAGE_KEY), false)
  // And now persisted encrypted in IndexedDB
  assert.equal(mockIdb.stores.get('api_keys').get('gemini').encrypted, true)
})

test('keyStorage - falls back to memory-only when IndexedDB is unavailable or fails', async () => {
  resetMemoryKeyForTests()
  const failingIdb = {
    open() {
      const req = { result: null, error: new Error('IDB blocked'), onupgradeneeded: null, onsuccess: null, onerror: null }
      queueMicrotask(() => req.onerror?.())
      return req
    },
  }

  const env = { indexedDB: failingIdb }
  const status = await setStoredAiKey('AIzaSyMemoryFallbackKey1234', env)
  assert.equal(status.configured, true)
  assert.equal(status.storageMode, 'memory_only')
  assert.equal(status.maskedKey, 'AIza••••••1234')
  assert.equal(await getStoredAiKey(env), 'AIzaSyMemoryFallbackKey1234')

  await clearStoredAiKey(env)
  assert.equal(await getStoredAiKey(env), '')
})

test('testGeminiApiKey - handles valid, invalid, quota, unsupported model, and network failures without leaking key', async () => {
  const originalFetch = globalThis.fetch
  const secretKey = 'AIzaSyNeverLeakThisKey0000'
  try {
    // 1. Valid key
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ name: 'models/gemini-2.5-flash' }) })
    const validRes = await testGeminiApiKey(secretKey)
    assert.equal(validRes.valid, true)
    assert.equal(validRes.modelUsed, 'gemini-2.5-flash')

    // 2. Invalid key (403) + redaction check
    globalThis.fetch = async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: { message: `API key not valid: ${secretKey}` } }),
    })
    const invalidRes = await testGeminiApiKey(secretKey)
    assert.equal(invalidRes.valid, false)
    assert.equal(invalidRes.errorType, 'invalid_key')
    assert.ok(!invalidRes.message.includes(secretKey))

    // 3. Quota exceeded (429)
    globalThis.fetch = async () => ({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Quota exhausted' } }),
    })
    const quotaRes = await testGeminiApiKey(secretKey)
    assert.equal(quotaRes.valid, false)
    assert.equal(quotaRes.errorType, 'quota_exceeded')

    // 4. Unsupported model (404 across all candidates)
    globalThis.fetch = async () => ({
      ok: false,
      status: 404,
      json: async () => ({ error: { message: 'Model not found' } }),
    })
    const modelRes = await testGeminiApiKey(secretKey)
    assert.equal(modelRes.valid, false)
    assert.equal(modelRes.errorType, 'unsupported_model')

    // 5. Network failure
    globalThis.fetch = async () => {
      throw new TypeError(`Failed to fetch https://generativelanguage.googleapis.com?key=${secretKey}`)
    }
    const netRes = await testGeminiApiKey(secretKey)
    assert.equal(netRes.valid, false)
    assert.equal(netRes.errorType, 'network')
    assert.ok(!netRes.message.includes(secretKey))
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('GeminiVisionProvider.analyzeText - parses natural language chat meal input', async () => {
  const provider = new GeminiVisionProvider()
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    meal_description: '2 boiled eggs and 1 cup cooked oatmeal',
                    overall_confidence: 'high',
                    clarification_needed: null,
                    items: [
                      {
                        name: 'Boiled Eggs',
                        estimated_portion_description: '2 large eggs',
                        estimated_weight_g: 100,
                        confidence: 'high',
                        estimated_calories: 155,
                        estimated_protein_g: 13,
                        estimated_carbs_g: 1.1,
                        estimated_fat_g: 11,
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    })

    const res = await provider.analyzeText('2 boiled eggs', { apiKey: 'AIzaSyFakeChatKey' })
    assert.equal(res.items.length, 1)
    assert.equal(res.items[0].name, 'Boiled Eggs')
    assert.equal(res.items[0].calories, 155)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('Security proof - Gemini API key is NEVER sent to NutriTrack backend or MongoDB', async () => {
  resetMemoryKeyForTests()
  const mockIdb = createMockIndexedDb()
  const env = {
    indexedDB: mockIdb.factory,
    subtle: globalThis.crypto.subtle,
    getRandomValues: (arr) => globalThis.crypto.getRandomValues(arr),
  }
  const secretKey = 'AIzaSyStrictBackendIsolationProof999'
  await setStoredAiKey(secretKey, env)

  const originalFetch = globalThis.fetch
  const capturedBackendRequests = []
  try {
    globalThis.fetch = async (url, init = {}) => {
      capturedBackendRequests.push({
        url: String(url),
        headers: JSON.stringify(init.headers || {}),
        body: init.body ? String(init.body) : '',
      })
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ items: [], total: 0, page: 1, limit: 20 }),
      }
    }

    // Perform standard NutriTrack backend requests (food search + meal log)
    await foodApi.search({ q: 'dal', user_only: true })
    await mealApi.logMeal({
      date: '2026-11-28',
      meal_type: 'lunch',
      food_id: '65f000000000000000000009',
      serving_selected: { description: '1 bowl', weight_g: 200 },
      number_of_servings: 1,
    })

    assert.equal(capturedBackendRequests.length, 2)
    for (const req of capturedBackendRequests) {
      assert.ok(req.url.includes('/api/v1/'))
      assert.ok(!req.url.includes(secretKey), 'API key must NEVER appear in backend URL')
      assert.ok(!req.headers.includes(secretKey), 'API key must NEVER appear in backend headers')
      assert.ok(!req.body.includes(secretKey), 'API key must NEVER appear in backend body / MongoDB payload')
    }
  } finally {
    globalThis.fetch = originalFetch
    await clearStoredAiKey(env)
  }
})
