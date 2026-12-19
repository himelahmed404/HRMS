import { createHash, timingSafeEqual } from 'node:crypto'

const hashPrefix = 'sha256:'

export const hashAttendanceDeviceApiKey = (apiKey: string): string =>
  `${hashPrefix}${createHash('sha256').update(apiKey).digest('hex')}`

export const isHashedAttendanceDeviceApiKey = (storedHash: string): boolean =>
  /^sha256:[a-f0-9]{64}$/i.test(storedHash)

export const verifyAttendanceDeviceApiKey = (
  storedHash: string,
  providedKey: string
): boolean => {
  if (!isHashedAttendanceDeviceApiKey(storedHash)) return false

  const hashHex = storedHash.slice(hashPrefix.length)
  const expected = Buffer.from(hashHex, 'hex')
  const provided = Buffer.from(
    createHash('sha256').update(providedKey).digest('hex'),
    'hex'
  )
  return timingSafeEqual(expected, provided)
}
