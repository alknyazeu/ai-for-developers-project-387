import type { FieldErrors } from '../forms/useFields'

/** What the owner has typed; the duration is text or empty while being edited. */
export type EventTypeFields = {
  id: string
  name: string
  description: string
  durationMinutes: number | string
}

export const DURATION_STEP = 15

export const initialFields: EventTypeFields = {
  id: '',
  name: '',
  description: '',
  durationMinutes: 30,
}

export const isEventTypeId = (text: string) =>
  text.length <= 50 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(text)

/**
 * Simple checks that need no request. The server repeats them with the same texts and also checks
 * what only it knows: whether the id is taken.
 */
export function checkFields(fields: EventTypeFields) {
  const errors: FieldErrors<EventTypeFields> = {}

  if (!isEventTypeId(fields.id)) {
    errors.id = 'Строчные латинские буквы, цифры и дефисы между ними, не больше 50 символов'
  }

  const name = fields.name.trim()
  if (name.length === 0 || name.length > 100) {
    errors.name = 'Введите название: одна строка, не больше 100 символов'
  }

  if (fields.description.trim().length > 500) {
    errors.description = 'Не больше 500 символов'
  }

  const minutes = Number(fields.durationMinutes)
  if (fields.durationMinutes === '' || Number.isNaN(minutes)) {
    errors.durationMinutes = 'Укажите длительность'
  } else if (minutes < DURATION_STEP) {
    errors.durationMinutes = 'Не меньше 15 минут'
  } else if (minutes % DURATION_STEP !== 0) {
    errors.durationMinutes = 'Длительность должна быть кратна 15 минутам'
  }

  return errors
}
