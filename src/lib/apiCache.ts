interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const cache = new Map<string, CacheEntry<unknown>>()

export function getCached<T>(key: string): T | null {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    cache.delete(key)
    return null
  }
  return entry.value as T
}

export function setCached<T>(key: string, value: T, ttlMs = 90_000): void {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs })
}

export function buildCacheKey(prefix: string, parts: Record<string, unknown>): string {
  return `${prefix}:${JSON.stringify(parts)}`
}

export function clearCached(key: string): void {
  cache.delete(key)
}
