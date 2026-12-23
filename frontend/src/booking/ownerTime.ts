/**
 * Dates and times as the server sends them, already in the time zone of the owner. They are only
 * cut and formatted here, never converted, so the time zone of the browser does not matter.
 */

/** 2026-12-24T10:00:00+03:00 -> 2026-12-24 */
export const localDate = (moment: string) => moment.slice(0, 10)

/** 2026-12-24T10:00:00+03:00 -> 10:00 */
export const localTime = (moment: string) => moment.slice(11, 16)

/** 10:00–10:30 */
export const timeRange = (startsAt: string, endsAt: string) =>
  `${localTime(startsAt)}–${localTime(endsAt)}`

export const isBeforeNoon = (moment: string) => localTime(moment) < '12:00'

/** Europe/Minsk and a moment there -> Europe/Minsk (UTC+3) */
export function timeZoneLabel(timeZone: string, moment: string) {
  const [, sign, hours, minutes] = /([+-])(\d\d):(\d\d)$/.exec(moment) ?? []
  if (!sign || (hours === '00' && minutes === '00')) return `${timeZone} (UTC)`
  const offset = `${sign}${Number(hours)}${minutes === '00' ? '' : `:${minutes}`}`
  return `${timeZone} (UTC${offset})`
}

// A bare date is midnight in UTC for JavaScript, so it must be formatted in UTC too.
const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('ru', { ...options, timeZone: 'UTC' })
  return (date: string) => format.format(new Date(date))
}

/** четверг, 24 декабря */
export const longDate = formatter({ weekday: 'long', day: 'numeric', month: 'long' })

/** чт */
export const shortWeekday = formatter({ weekday: 'short' })

const shortDate = formatter({ day: 'numeric', month: 'short' })

/** 24 дек */
export const dayAndMonth = (date: string) => shortDate(date).replace('.', '')
