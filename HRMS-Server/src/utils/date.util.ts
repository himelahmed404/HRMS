import { envConfig } from '../config/env.config.js'

const getParts = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: envConfig.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date)
  return Object.fromEntries(parts.map(part => [part.type, part.value]))
}

export const getDateKey = (date: Date = new Date()) => {
  const parts = getParts(date)
  return `${parts.year}-${parts.month}-${parts.day}`
}

export const getWeekdayNumber = (date: Date = new Date()) => {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: envConfig.timezone,
    weekday: 'short'
  }).format(date)
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday)
  return day === 0 ? 7 : day
}

export const getTimeOfDayMinutes = (date: Date = new Date()) => {
  const parts = getParts(date)
  return Number(parts.hour) * 60 + Number(parts.minute)
}

export const getDateTimeFromKey = (dateKey: string, time: string) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    hour === undefined ||
    minute === undefined ||
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    throw new Error('A valid date key and time are required.')
  }

  const parsedDate = new Date(Date.UTC(year, month - 1, day))
  if (
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
  ) {
    throw new Error('A valid date key and time are required.')
  }

  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute)
  let timestamp = targetAsUtc

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = getParts(new Date(timestamp))
    const representedAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute)
    )
    const adjustment = targetAsUtc - representedAsUtc
    timestamp += adjustment
    if (adjustment === 0) break
  }

  return new Date(timestamp)
}
