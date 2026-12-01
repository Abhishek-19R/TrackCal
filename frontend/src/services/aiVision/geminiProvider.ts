import type {
  KeyTestResult,
  VisionAnalysisResult,
  VisionProvider,
  VisionProviderConfig,
} from './types.ts'
import { validateAndSanitizeVisionOutput, VisionValidationError } from './validator.ts'

export class VisionKeyMissingError extends Error {
  constructor(
    message = 'No Gemini API key provided. Please configure your free key in Settings or enter it below.'
  ) {
    super(message)
    this.name = 'VisionKeyMissingError'
  }
}

export class VisionQuotaExceededError extends Error {
  constructor(
    message = 'Gemini API free-tier quota exceeded. Please wait a moment before trying again, or log from your saved foods.'
  ) {
    super(message)
    this.name = 'VisionQuotaExceededError'
  }
}

export class VisionApiError extends Error {
  public status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.name = 'VisionApiError'
    this.status = status
  }
}

const SYSTEM_PROMPT = `You are NutriTrack AI, a nutrition and food identification assistant.
Your task is to analyze the provided food photograph and/or meal description and return a structured JSON response identifying every distinct food item.

For each distinct food item identify:
- "name": Clean, common food name (e.g. "Chicken Breast", "Brown Rice", "Scrambled Eggs", "Mixed Green Salad", "Paneer Tikka", "Roti", "Dal").
- "likely_preparation": Brief preparation note (e.g. "grilled", "steamed", "fried in oil", "boiled", "raw").
- "estimated_portion_description": Human-friendly portion description (e.g. "1 medium breast", "1 cup cooked", "2 pieces", "1 slice").
- "estimated_weight_g": Realistic estimated weight in grams (number only, between 10 and 2000).
- "confidence": "high", "medium", or "low".
- "estimated_calories": Approximate calories for this estimated portion (number).
- "estimated_protein_g": Approximate protein in grams for this portion (number).
- "estimated_carbs_g": Approximate carbs in grams for this portion (number).
- "estimated_fat_g": Approximate fat in grams for this portion (number).
- "notes": Optional brief detail (e.g. "appears to have cheese topping").

Also provide:
- "meal_description": A 1-sentence summary of the meal.
- "overall_confidence": "high", "medium", or "low".
- "clarification_needed": If any component is ambiguous (e.g. "Could not tell if sauce is mayonnaise or yogurt-based"), describe briefly. Otherwise null.

Strictly return ONLY a valid JSON object matching this schema:
{
  "meal_description": "...",
  "overall_confidence": "high" | "medium" | "low",
  "clarification_needed": null | "...",
  "items": [
    {
      "name": "...",
      "likely_preparation": "...",
      "estimated_portion_description": "...",
      "estimated_weight_g": 150,
      "confidence": "high" | "medium" | "low",
      "estimated_calories": 250,
      "estimated_protein_g": 25,
      "estimated_carbs_g": 10,
      "estimated_fat_g": 5,
      "notes": "..."
    }
  ]
}`

type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } }

const CANDIDATE_MODELS = ['gemini-2.5-flash', 'gemini-1.5-flash']

/**
 * Strips any accidental API key echo from provider error messages before surfacing to UI.
 */
const redactKeyFromMessage = (msg: string, key: string): string => {
  if (!key) return msg
  return msg.split(key).join('[REDACTED]')
}

export class GeminiVisionProvider implements VisionProvider {
  public readonly name = 'Google Gemini (Free Tier)'

  private async executeGenerateContent(
    parts: GeminiPart[],
    config: VisionProviderConfig
  ): Promise<VisionAnalysisResult> {
    const key = config.apiKey?.trim()
    if (!key) {
      throw new VisionKeyMissingError()
    }

    const requestBody = {
      contents: [{ parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    }

    const candidateModels = config.model
      ? [config.model, ...CANDIDATE_MODELS.filter((m) => m !== config.model)]
      : CANDIDATE_MODELS
    let lastError: Error | null = null

    for (const model of candidateModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        })

        if (!response.ok) {
          const status = response.status
          let errorMsg = `Gemini API returned HTTP ${status}`
          try {
            const errJson = await response.json()
            if (errJson?.error?.message) {
              errorMsg = redactKeyFromMessage(String(errJson.error.message), key)
            }
          } catch {
            // Keep default message if json parse fails
          }

          if (status === 429) {
            throw new VisionQuotaExceededError(`Gemini quota limit reached: ${errorMsg}`)
          }
          if (status === 400 || status === 403) {
            throw new VisionApiError(`Gemini authentication error: ${errorMsg}`, status)
          }
          if (status === 404) {
            if (model !== candidateModels[candidateModels.length - 1]) {
              continue
            }
            throw new VisionApiError(
              `Gemini model "${model}" is unsupported or unavailable: ${errorMsg}`,
              status
            )
          }

          throw new VisionApiError(errorMsg, status)
        }

        const data = await response.json()
        const rawContent = data?.candidates?.[0]?.content?.parts?.[0]?.text

        if (!rawContent) {
          throw new VisionValidationError('Gemini returned an empty candidate text block.')
        }

        return validateAndSanitizeVisionOutput(rawContent)
      } catch (err: unknown) {
        if (
          err instanceof VisionQuotaExceededError ||
          err instanceof VisionApiError ||
          err instanceof VisionValidationError
        ) {
          throw err
        }
        const rawMsg = err instanceof Error ? err.message : String(err)
        lastError = new VisionApiError(
          `Network error contacting Google Gemini API: ${redactKeyFromMessage(rawMsg, key)}`
        )
      }
    }

    throw lastError || new VisionApiError('Failed to analyze meal with Gemini API.')
  }

  async analyzeImage(
    base64Data: string,
    mimeType: string,
    config: VisionProviderConfig,
    userPrompt?: string
  ): Promise<VisionAnalysisResult> {
    const cleanBase64 = base64Data.replace(/^data:image\/[a-zA-Z+]+;base64,/, '')
    const promptText = userPrompt?.trim()
      ? `${SYSTEM_PROMPT}\n\nAdditional user clarification / context: "${userPrompt.trim()}". Prioritize this context when estimating ingredients and portions.`
      : SYSTEM_PROMPT

    return this.executeGenerateContent(
      [
        {
          inline_data: {
            mime_type: mimeType || 'image/jpeg',
            data: cleanBase64,
          },
        },
        { text: promptText },
      ],
      config
    )
  }

  async analyzeText(
    userPrompt: string,
    config: VisionProviderConfig
  ): Promise<VisionAnalysisResult> {
    const cleaned = userPrompt.trim()
    if (!cleaned) {
      throw new VisionValidationError('Please describe the meal you ate before analyzing.')
    }

    const promptText = `${SYSTEM_PROMPT}\n\nUser meal description (no image provided, estimate from text): "${cleaned}"`
    return this.executeGenerateContent([{ text: promptText }], config)
  }
}

/**
 * Verifies a Gemini API key directly against Google's API without touching NutriTrack's backend.
 * Checks key validity, quota status, network reachability, and supported model availability.
 */
export const testGeminiApiKey = async (
  apiKey: string,
  preferredModel = 'gemini-2.5-flash'
): Promise<KeyTestResult> => {
  const key = apiKey.trim()
  if (!key) {
    return {
      valid: false,
      errorType: 'invalid_key',
      message: 'Please enter a Gemini API key before testing.',
    }
  }

  const candidateModels = [preferredModel, ...CANDIDATE_MODELS.filter((m) => m !== preferredModel)]

  for (const model of candidateModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}?key=${encodeURIComponent(key)}`
    try {
      const response = await fetch(url, { method: 'GET' })
      if (response.ok) {
        return {
          valid: true,
          modelUsed: model,
          message: `Connected to Google Gemini (${model} verified).`,
        }
      }

      let apiMsg = `HTTP ${response.status}`
      try {
        const errJson = await response.json()
        if (errJson?.error?.message) {
          apiMsg = redactKeyFromMessage(String(errJson.error.message), key)
        }
      } catch {
        // ignore JSON parse errors
      }

      if (response.status === 400 || response.status === 403) {
        return {
          valid: false,
          errorType: 'invalid_key',
          message: `Invalid or unauthorized Gemini API key (${apiMsg}).`,
        }
      }

      if (response.status === 429) {
        return {
          valid: false,
          errorType: 'quota_exceeded',
          message: `API key is recognized, but free-tier quota is currently exhausted (${apiMsg}).`,
        }
      }

      if (response.status === 404) {
        if (model !== candidateModels[candidateModels.length - 1]) {
          continue
        }
        return {
          valid: false,
          errorType: 'unsupported_model',
          message: `Configured Gemini models are unsupported or unavailable for this key (${apiMsg}).`,
        }
      }

      return {
        valid: false,
        errorType: 'unknown',
        message: `Gemini API check failed (${apiMsg}).`,
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? redactKeyFromMessage(err.message, key) : 'Network failure'
      return {
        valid: false,
        errorType: 'network',
        message: `Network error reaching Google Gemini API: ${msg}. Check your internet connection.`,
      }
    }
  }

  return {
    valid: false,
    errorType: 'unsupported_model',
    message: 'No supported Gemini vision model was available for this key.',
  }
}
