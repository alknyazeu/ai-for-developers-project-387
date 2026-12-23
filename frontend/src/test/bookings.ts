import { http, HttpResponse } from 'msw'
import type {
  Booking,
  CreateBooking,
  EventType,
  EventTypeNotFoundProblem,
  FieldError,
  SlotUnavailableProblem,
  UpcomingBooking,
  UpcomingBookings,
  ValidationProblem,
} from '../api/generated'
import { problem, serverError } from './eventTypes'

export const BOOKINGS_PATH = '/api/bookings'

/** Creates the booking that the guest asks for; `endsAt` is what the server would compute. */
export const bookingSucceeds = (eventType: EventType, endsAt: string, status: 200 | 201 = 201) =>
  http.post(BOOKINGS_PATH, async ({ request }) => {
    const { startsAt, guestName, guestEmail, guestTopic } = (await request.json()) as CreateBooking
    const topic = guestTopic?.trim()
    return HttpResponse.json(
      {
        eventType,
        startsAt,
        endsAt,
        timeZone: 'Europe/Minsk',
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        ...(topic ? { guestTopic: topic } : {}),
      } satisfies Booking,
      { status },
    )
  })

export const bookingFindsInvalid = (errors: FieldError[]) =>
  http.post(BOOKINGS_PATH, () =>
    problem(400, {
      title: 'Bad Request',
      status: 400,
      detail: 'Проверьте введённые данные',
      code: 'validation-failed',
      errors,
    } satisfies ValidationProblem),
  )

const bookingFindsSlotUnavailable = (code: SlotUnavailableProblem['code'], detail: string) =>
  http.post(BOOKINGS_PATH, () =>
    problem(409, { title: 'Conflict', status: 409, detail, code } satisfies SlotUnavailableProblem),
  )

export const bookingFindsSlotTaken = () =>
  bookingFindsSlotUnavailable('slot-taken', 'Это время только что заняли. Выберите другое')

export const bookingFindsSlotStarted = () =>
  bookingFindsSlotUnavailable('slot-started', 'Это время уже прошло, выберите другое')

export const bookingFindsNoEventType = () =>
  http.post(BOOKINGS_PATH, () =>
    problem(404, {
      title: 'Not Found',
      status: 404,
      detail: 'Такого типа встречи нет',
      code: 'event-type-not-found',
    } satisfies EventTypeNotFoundProblem),
  )

export const bookingFails = () => http.post(BOOKINGS_PATH, () => problem(500, serverError))

export const bookingNeverAnswers = () => http.post(BOOKINGS_PATH, () => HttpResponse.error())

export const UPCOMING_PATH = `${BOOKINGS_PATH}/upcoming`

export const upcomingReplies = (bookings: UpcomingBooking[]) =>
  http.get(UPCOMING_PATH, () =>
    HttpResponse.json({ timeZone: 'Europe/Minsk', bookings } satisfies UpcomingBookings),
  )

export const upcomingFails = () => http.get(UPCOMING_PATH, () => problem(500, serverError))
