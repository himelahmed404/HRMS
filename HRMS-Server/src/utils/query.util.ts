export const asString = (
  value: unknown,
  maxLength = 100
): string | undefined => {
  if (typeof value !== 'string') return undefined
  const normalized = value.trim()
  return normalized ? normalized.slice(0, maxLength) : undefined
}

export const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const parsePositiveInteger = (value: unknown, fallback: number): number => {
  if (typeof value !== 'string' || !/^\d+$/.test(value.trim())) {
    return fallback
  }
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback
}

export const parsePagination = (
  pageValue: unknown,
  limitValue: unknown,
  options: {
    defaultLimit?: number
    maxLimit?: number
    maxSkip?: number
  } = {}
) => {
  const defaultLimit = options.defaultLimit ?? 10
  const maxLimit = options.maxLimit ?? 100
  const maxSkip = options.maxSkip ?? 100_000
  const page = parsePositiveInteger(pageValue, 1)
  const limit = Math.min(
    maxLimit,
    parsePositiveInteger(limitValue, defaultLimit)
  )
  const skip = (page - 1) * limit
  if (!Number.isSafeInteger(skip) || skip > maxSkip) {
    const error = new Error(
      'Pagination offset is too large. Narrow the results or use a lower page.'
    ) as Error & { statusCode: number }
    error.statusCode = 400
    throw error
  }

  return { page, limit, skip }
}
