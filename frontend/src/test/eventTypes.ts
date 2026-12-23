import { http, HttpResponse } from 'msw'
import type {
  EventType,
  EventTypeIdTakenProblem,
  EventTypeNotFoundProblem,
  EventTypeSlots,
  FieldError,
  ValidationProblem,
} from '../api/generated'

export const EVENT_TYPES_PATH = '/api/event-types'

export const doctorVisit: EventType = {
  id: 'doctor-visit',
  name: 'Запись к врачу',
  description: 'Онлайн-консультация',
  durationMinutes: 30,
}

export const call: EventType = { id: 'call', name: 'Звонок', durationMinutes: 45 }

export const catalogReplies = (eventTypes: EventType[]) =>
  http.get(EVENT_TYPES_PATH, () => HttpResponse.json(eventTypes))

export const catalogFails = () => http.get(EVENT_TYPES_PATH, () => problem(500, serverError))

export const catalogNeverAnswers = () => http.get(EVENT_TYPES_PATH, () => HttpResponse.error())

/** The catalog and creation work together, as on the real server. */
export function workingCatalog(eventTypes: EventType[] = []) {
  const stored = [...eventTypes]
  return [
    http.get(EVENT_TYPES_PATH, () => HttpResponse.json(stored)),
    http.post(EVENT_TYPES_PATH, async ({ request }) => {
      const eventType = (await request.json()) as EventType
      stored.push(eventType)
      return HttpResponse.json(eventType, { status: 201 })
    }),
  ]
}

export const creationNeverAnswers = () => http.post(EVENT_TYPES_PATH, () => HttpResponse.error())

export const creationFails = () => http.post(EVENT_TYPES_PATH, () => problem(500, serverError))

export const creationFindsIdTaken = () =>
  http.post(EVENT_TYPES_PATH, () =>
    problem(409, {
      title: 'Conflict',
      status: 409,
      detail: 'Тип встречи с таким id уже есть',
      code: 'event-type-id-taken',
    } satisfies EventTypeIdTakenProblem),
  )

export const creationFindsInvalid = (errors: FieldError[]) =>
  http.post(EVENT_TYPES_PATH, () =>
    problem(400, {
      title: 'Bad Request',
      status: 400,
      detail: 'Проверьте введённые данные',
      code: 'validation-failed',
      errors,
    } satisfies ValidationProblem),
  )

const slotsPath = (eventTypeId: string) => `${EVENT_TYPES_PATH}/${eventTypeId}/slots`

type SlotsByDay = {
  /** Local start times by date; the other days of the window have no slots. */
  starts: Record<string, string[]>
  timeZone?: string
  /** The booking window starts on Wednesday 23 December 2026 by default. */
  firstDate?: string
  /** Offset by date, when it differs from +03:00. */
  offsets?: Record<string, string>
}

/** Answer with 14 days. */
export function slotsReply(eventType: EventType, slotsByDay: SlotsByDay) {
  const { starts, timeZone = 'Europe/Minsk', offsets = {}, firstDate = '2026-12-23' } = slotsByDay
  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(Date.parse(firstDate) + index * 86_400_000).toISOString().slice(0, 10)
    const at = (time: string) => `${date}T${time}:00${offsets[date] ?? '+03:00'}`
    return {
      date,
      slots: (starts[date] ?? []).map((time) => ({
        startsAt: at(time),
        endsAt: at(plusMinutes(time, eventType.durationMinutes)),
      })),
    }
  })
  return http.get(slotsPath(eventType.id), () =>
    HttpResponse.json({
      eventType,
      timeZone,
      days: days as EventTypeSlots['days'],
    } satisfies EventTypeSlots),
  )
}

function plusMinutes(time: string, minutes: number) {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return new Date(Date.UTC(2026, 0, 1, hour, minute + minutes)).toISOString().slice(11, 16)
}

export const slotsFail = (eventTypeId: string) =>
  http.get(slotsPath(eventTypeId), () => problem(500, serverError))

export const slotsFindNoEventType = (eventTypeId: string) =>
  http.get(slotsPath(eventTypeId), () =>
    problem(404, {
      title: 'Not Found',
      status: 404,
      detail: 'Такого типа встречи нет',
      code: 'event-type-not-found',
    } satisfies EventTypeNotFoundProblem),
  )

export const serverError = { title: 'Internal Server Error', status: 500 }

export function problem(status: number, body: object) {
  return HttpResponse.json(body, {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}
