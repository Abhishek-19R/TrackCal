import { GeminiVisionProvider, testGeminiApiKey } from './geminiProvider.ts'
import { matchDetectedItemsWithCatalog } from './catalogMatcher.ts'
import {
  clearStoredAiKey,
  getAiKeyStatus,
  getStoredAiKey,
  maskApiKey,
  setStoredAiKey,
} from './keyStorage.ts'
import type { KeyTestResult, VisionAnalysisResult } from './types.ts'

/**
 * Validates and converts an image File to a base64 data string.
 * Enforces file format and a 10MB maximum size limit.
 */
export const convertFileToBase64 = (
  file: File
): Promise<{ base64: string; mimeType: string }> => {
  return new Promise((resolve, reject) => {
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif']
    if (!validTypes.includes(file.type) && !file.name.match(/\.(jpe?g|png|webp|heic|gif)$/i)) {
      return reject(
        new Error('Unsupported file format. Please upload a JPEG, PNG, or WebP image.')
      )
    }

    const MAX_SIZE_MB = 10
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      return reject(
        new Error(
          `Image is too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Max size is ${MAX_SIZE_MB}MB.`
        )
      )
    }

    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      resolve({
        base64: result,
        mimeType: file.type || 'image/jpeg',
      })
    }
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.readAsDataURL(file)
  })
}

const defaultProvider = new GeminiVisionProvider()

/**
 * End-to-end photo analyzer:
 * 1. Encodes image to Base64
 * 2. Invokes vision provider with BYOK client key from IndexedDB (or override)
 * 3. Enforces strict schema validation
 * 4. Matches detected items with the user's previously saved foods
 */
export const analyzeFoodPhoto = async (
  file: File,
  userPrompt?: string,
  overrideKey?: string
): Promise<VisionAnalysisResult> => {
  const key = overrideKey?.trim() || (await getStoredAiKey())
  const { base64, mimeType } = await convertFileToBase64(file)

  const rawAnalysis = await defaultProvider.analyzeImage(
    base64,
    mimeType,
    { apiKey: key },
    userPrompt
  )

  const matchedItems = await matchDetectedItemsWithCatalog(rawAnalysis.items)

  return {
    ...rawAnalysis,
    items: matchedItems,
  }
}

/**
 * End-to-end natural-language / chat meal analyzer (no photo required):
 * 1. Invokes Gemini with the user's meal description and local BYOK key
 * 2. Enforces strict schema validation
 * 3. Matches detected items with the user's previously saved foods
 */
export const analyzeFoodText = async (
  userPrompt: string,
  overrideKey?: string
): Promise<VisionAnalysisResult> => {
  const key = overrideKey?.trim() || (await getStoredAiKey())
  const rawAnalysis = await defaultProvider.analyzeText(userPrompt, { apiKey: key })
  const matchedItems = await matchDetectedItemsWithCatalog(rawAnalysis.items)

  return {
    ...rawAnalysis,
    items: matchedItems,
  }
}

/**
 * Tests either a provided API key or the currently saved browser key directly against Google's API.
 */
export const testAiKey = async (overrideKey?: string): Promise<KeyTestResult> => {
  const key = overrideKey?.trim() || (await getStoredAiKey())
  return testGeminiApiKey(key)
}

export {
  getStoredAiKey,
  setStoredAiKey,
  clearStoredAiKey,
  getAiKeyStatus,
  maskApiKey,
}

export * from './types.ts'
export * from './validator.ts'
export * from './geminiProvider.ts'
export * from './catalogMatcher.ts'
export * from './keyStorage.ts'
