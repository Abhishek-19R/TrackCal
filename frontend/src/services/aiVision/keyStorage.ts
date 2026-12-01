/**
 * Persistent browser-side storage for the user's Gemini API key.
 *
 * Security model:
 * - Primary storage: IndexedDB (`nutritrack_credentials`) encrypted with Web Crypto AES-GCM 256-bit.
 * - The CryptoKey is marked non-extractable and stored in IndexedDB alongside the ciphertext.
 * - IMPORTANT LIMITATION: Because the decryption key is automatically accessible to scripts
 *   running in the same browser origin, Web Crypto encryption protects against casual plaintext
 *   inspection (such as viewing localStorage in DevTools) but does NOT protect against XSS attacks.
 * - Fallback: If IndexedDB is unavailable or blocked (e.g., restricted private mode), falls back
 *   to memory-only storage for the current session.
 * - Never transmits the key to NutriTrack's backend or stores it in MongoDB.
 */

export const LEGACY_LOCAL_STORAGE_KEY = 'nutritrack_client_gemini_key'
const IDB_NAME = 'nutritrack_credentials'
const IDB_VERSION = 1
const STORE_API_KEYS = 'api_keys'
const STORE_CRYPTO_KEYS = 'crypto_keys'
const GEMINI_RECORD_ID = 'gemini'
const CRYPTO_KEY_ID = 'gemini_aes_key'

export type KeyStorageMode = 'indexeddb_encrypted' | 'indexeddb_plain' | 'memory_only'

export interface KeyStorageStatus {
  configured: boolean
  maskedKey: string | null
  storageMode: KeyStorageMode
  updatedAt: string | null
}

interface StoredCredentialRecord {
  id: string
  encrypted: boolean
  ciphertext?: ArrayBuffer
  iv?: Uint8Array
  plainKey?: string
  updatedAt: string
}

let memoryFallbackKey: string | null = null
let memoryUpdatedAt: string | null = null

export interface StorageRuntimeEnv {
  indexedDB?: IDBFactory
  subtle?: SubtleCrypto
  getRandomValues?: Crypto['getRandomValues']
  localStorage?: Pick<Storage, 'getItem' | 'removeItem'>
}

const getEnv = (): StorageRuntimeEnv => {
  const g = globalThis as unknown as {
    indexedDB?: IDBFactory
    crypto?: Crypto
    localStorage?: Storage
  }
  return {
    indexedDB: g.indexedDB,
    subtle: g.crypto?.subtle,
    getRandomValues: g.crypto?.getRandomValues ? g.crypto.getRandomValues.bind(g.crypto) : undefined,
    localStorage: typeof window !== 'undefined' ? g.localStorage : undefined,
  }
}

/**
 * Produces a safe masked preview of an API key (e.g. "AIza••••wxyz") without exposing the secret.
 */
export const maskApiKey = (key: string): string => {
  const trimmed = key.trim()
  if (!trimmed) return ''
  if (trimmed.length <= 8) return '••••••••'
  return `${trimmed.slice(0, 4)}••••••${trimmed.slice(-4)}`
}

const openCredentialsDb = (idb: IDBFactory): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    try {
      const request = idb.open(IDB_NAME, IDB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_API_KEYS)) {
          db.createObjectStore(STORE_API_KEYS, { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains(STORE_CRYPTO_KEYS)) {
          db.createObjectStore(STORE_CRYPTO_KEYS)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'))
    } catch (err) {
      reject(err instanceof Error ? err : new Error('IndexedDB open threw'))
    }
  })
}

const idbGet = <T>(db: IDBDatabase, storeName: string, key: IDBValidKey): Promise<T | undefined> => {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly')
    const store = tx.objectStore(storeName)
    const req = store.get(key)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error || new Error('IndexedDB read failed'))
  })
}

const idbPut = (
  db: IDBDatabase,
  storeName: string,
  value: unknown,
  key?: IDBValidKey
): Promise<void> => {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    const req = key !== undefined ? store.put(value, key) : store.put(value)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error || new Error('IndexedDB write failed'))
  })
}

const idbDelete = (db: IDBDatabase, storeName: string, key: IDBValidKey): Promise<void> => {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    const req = store.delete(key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error || new Error('IndexedDB delete failed'))
  })
}

const getOrCreateAesKey = async (db: IDBDatabase, subtle: SubtleCrypto): Promise<CryptoKey> => {
  const existing = await idbGet<CryptoKey>(db, STORE_CRYPTO_KEYS, CRYPTO_KEY_ID)
  if (existing) return existing

  const generated = await subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false, // non-extractable
    ['encrypt', 'decrypt']
  )
  await idbPut(db, STORE_CRYPTO_KEYS, generated, CRYPTO_KEY_ID)
  return generated
}

const encryptValue = async (
  plaintext: string,
  key: CryptoKey,
  subtle: SubtleCrypto,
  getRandomValues: Crypto['getRandomValues']
): Promise<{ ciphertext: ArrayBuffer; iv: Uint8Array }> => {
  const iv = new Uint8Array(12)
  getRandomValues(iv)
  const encoded = new TextEncoder().encode(plaintext)
  const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded)
  return { ciphertext, iv }
}

const decryptValue = async (
  ciphertext: ArrayBuffer,
  iv: Uint8Array,
  key: CryptoKey,
  subtle: SubtleCrypto
): Promise<string> => {
  const decrypted = await subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv) }, key, ciphertext)
  return new TextDecoder().decode(decrypted)
}

/**
 * Saves the Gemini API key persistently in IndexedDB (AES-GCM encrypted when Web Crypto is available),
 * falling back to memory-only storage if IndexedDB fails.
 */
export const setStoredAiKey = async (
  apiKey: string,
  env: StorageRuntimeEnv = getEnv()
): Promise<KeyStorageStatus> => {
  const trimmed = apiKey.trim()
  if (!trimmed) {
    await clearStoredAiKey(env)
    return getAiKeyStatus(env)
  }

  const now = new Date().toISOString()

  // Always clear legacy plaintext localStorage if present
  try {
    env.localStorage?.removeItem(LEGACY_LOCAL_STORAGE_KEY)
  } catch {
    // Ignore storage access errors
  }

  if (env.indexedDB) {
    let db: IDBDatabase | null = null
    try {
      db = await openCredentialsDb(env.indexedDB)
      if (env.subtle && env.getRandomValues) {
        const aesKey = await getOrCreateAesKey(db, env.subtle)
        const { ciphertext, iv } = await encryptValue(trimmed, aesKey, env.subtle, env.getRandomValues)
        const record: StoredCredentialRecord = {
          id: GEMINI_RECORD_ID,
          encrypted: true,
          ciphertext,
          iv,
          updatedAt: now,
        }
        await idbPut(db, STORE_API_KEYS, record)
        memoryFallbackKey = null
        memoryUpdatedAt = null
        return {
          configured: true,
          maskedKey: maskApiKey(trimmed),
          storageMode: 'indexeddb_encrypted',
          updatedAt: now,
        }
      }

      const record: StoredCredentialRecord = {
        id: GEMINI_RECORD_ID,
        encrypted: false,
        plainKey: trimmed,
        updatedAt: now,
      }
      await idbPut(db, STORE_API_KEYS, record)
      memoryFallbackKey = null
      memoryUpdatedAt = null
      return {
        configured: true,
        maskedKey: maskApiKey(trimmed),
        storageMode: 'indexeddb_plain',
        updatedAt: now,
      }
    } catch {
      // Fall through to memory-only fallback
    } finally {
      db?.close()
    }
  }

  memoryFallbackKey = trimmed
  memoryUpdatedAt = now
  return {
    configured: true,
    maskedKey: maskApiKey(trimmed),
    storageMode: 'memory_only',
    updatedAt: now,
  }
}

/**
 * Retrieves the saved Gemini API key from IndexedDB (or memory fallback).
 * Automatically migrates any legacy localStorage key into IndexedDB.
 */
export const getStoredAiKey = async (env: StorageRuntimeEnv = getEnv()): Promise<string> => {
  if (memoryFallbackKey) {
    return memoryFallbackKey
  }

  if (env.indexedDB) {
    let db: IDBDatabase | null = null
    try {
      db = await openCredentialsDb(env.indexedDB)
      const record = await idbGet<StoredCredentialRecord>(db, STORE_API_KEYS, GEMINI_RECORD_ID)
      if (record) {
        if (record.encrypted && record.ciphertext && record.iv && env.subtle) {
          const aesKey = await idbGet<CryptoKey>(db, STORE_CRYPTO_KEYS, CRYPTO_KEY_ID)
          if (aesKey) {
            return (await decryptValue(record.ciphertext, record.iv, aesKey, env.subtle)).trim()
          }
        } else if (!record.encrypted && record.plainKey) {
          return record.plainKey.trim()
        }
      }
    } catch {
      // Ignore and check legacy/memory
    } finally {
      db?.close()
    }
  }

  // Seamless one-time migration from legacy localStorage key
  try {
    const legacy = env.localStorage?.getItem(LEGACY_LOCAL_STORAGE_KEY)?.trim()
    if (legacy) {
      await setStoredAiKey(legacy, env)
      return legacy
    }
  } catch {
    // Ignore
  }

  return ''
}

/**
 * Removes the saved Gemini API key from IndexedDB, legacy localStorage, and memory.
 */
export const clearStoredAiKey = async (env: StorageRuntimeEnv = getEnv()): Promise<void> => {
  memoryFallbackKey = null
  memoryUpdatedAt = null

  try {
    env.localStorage?.removeItem(LEGACY_LOCAL_STORAGE_KEY)
  } catch {
    // Ignore
  }

  if (env.indexedDB) {
    let db: IDBDatabase | null = null
    try {
      db = await openCredentialsDb(env.indexedDB)
      await idbDelete(db, STORE_API_KEYS, GEMINI_RECORD_ID)
    } catch {
      // Ignore
    } finally {
      db?.close()
    }
  }
}

/**
 * Returns configuration status and storage mode without ever exposing the raw API key.
 */
export const getAiKeyStatus = async (
  env: StorageRuntimeEnv = getEnv()
): Promise<KeyStorageStatus> => {
  if (memoryFallbackKey) {
    return {
      configured: true,
      maskedKey: maskApiKey(memoryFallbackKey),
      storageMode: 'memory_only',
      updatedAt: memoryUpdatedAt,
    }
  }

  if (env.indexedDB) {
    let db: IDBDatabase | null = null
    try {
      db = await openCredentialsDb(env.indexedDB)
      const record = await idbGet<StoredCredentialRecord>(db, STORE_API_KEYS, GEMINI_RECORD_ID)
      if (record) {
        const key = await getStoredAiKey(env)
        if (key) {
          return {
            configured: true,
            maskedKey: maskApiKey(key),
            storageMode: record.encrypted ? 'indexeddb_encrypted' : 'indexeddb_plain',
            updatedAt: record.updatedAt || null,
          }
        }
      }
    } catch {
      // Fall through to memory_only status
      return {
        configured: false,
        maskedKey: null,
        storageMode: 'memory_only',
        updatedAt: null,
      }
    } finally {
      db?.close()
    }
  }

  // Check if legacy localStorage needs migration
  try {
    const legacy = env.localStorage?.getItem(LEGACY_LOCAL_STORAGE_KEY)?.trim()
    if (legacy) {
      return await setStoredAiKey(legacy, env)
    }
  } catch {
    // Ignore
  }

  return {
    configured: false,
    maskedKey: null,
    storageMode: env.indexedDB
      ? env.subtle && env.getRandomValues
        ? 'indexeddb_encrypted'
        : 'indexeddb_plain'
      : 'memory_only',
    updatedAt: null,
  }
}

export const resetMemoryKeyForTests = (): void => {
  memoryFallbackKey = null
  memoryUpdatedAt = null
}
