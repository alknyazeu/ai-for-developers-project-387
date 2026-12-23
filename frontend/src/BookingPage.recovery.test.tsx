import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import type { Booking, SlotUnavailableProblem } from './api/generated'
import {
  bookingFails,
  bookingFindsNoEventType,
  bookingFindsSlotStarted,
  bookingFindsSlotTaken,
  bookingNeverAnswers,
  BOOKINGS_PATH,
  bookingSucceeds,
} from './test/bookings'
import {
  call,
  catalogReplies,
  doctorVisit,
  problem,
  slotsFail,
  slotsReply,
} from './test/eventTypes'
import { chooseSlot, emailField, introduce, nameField, submitButton } from './test/guestForm'
import { heldAnswer } from './test/heldAnswer'
import { renderInTab } from './test/render'
import { server } from './test/server'

const THURSDAY = 'четверг, 24 декабря'
const FRIDAY = 'пятница, 25 декабря'
const TAKEN = 'Это время только что заняли. Выберите другое'

const day = (name: string) => screen.findByRole('button', { name })
const slotButton = (name: string) => screen.queryByRole('button', { name })
const confirmation = () => screen.findByRole('heading', { name: 'Вы записаны' })
const catalog = () => screen.findByRole('heading', { name: 'Запись на звонок' })

/** From the catalog to the form with a slot on Friday, which is not the first day with slots. */
async function openForm(user: UserEvent) {
  await user.click(await screen.findByRole('link', { name: /Запись к врачу/ }))
  await user.click(await day(FRIDAY))
  await chooseSlot(user)
}

const takenReply = () =>
  problem(409, {
    title: 'Conflict',
    status: 409,
    detail: TAKEN,
    code: 'slot-taken',
  } satisfies SlotUnavailableProblem)

const bookedReply = () =>
  HttpResponse.json(
    {
      eventType: doctorVisit,
      startsAt: '2026-12-25T10:00:00+03:00',
      endsAt: '2026-12-25T10:30:00+03:00',
      timeZone: 'Europe/Minsk',
      guestName: 'Анна Иванова',
      guestEmail: 'anna@example.com',
    } satisfies Booking,
    { status: 201 },
  )

describe('Booking page: recovery and history', () => {
  beforeEach(() =>
    server.use(
      catalogReplies([doctorVisit, call]),
      slotsReply(doctorVisit, {
        starts: { '2026-12-24': ['09:00'], '2026-12-25': ['10:00', '11:00'] },
      }),
    ),
  )

  it.each([
    ['taken', bookingFindsSlotTaken(), TAKEN],
    ['started', bookingFindsSlotStarted(), 'Это время уже прошло, выберите другое'],
  ])('returns to fresh slots of the same day when the slot is %s', async (_, failure, text) => {
    server.use(failure)
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    server.use(
      slotsReply(doctorVisit, { starts: { '2026-12-24': ['09:00'], '2026-12-25': ['11:00'] } }),
    )

    await user.click(submitButton())

    expect(await day(FRIDAY)).toHaveAttribute('aria-pressed', 'true')
    const conflict = screen.getByRole('alert')
    expect(conflict).toHaveTextContent(text)
    expect(conflict.compareDocumentPosition(screen.getByRole('group', { name: 'День' }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(slotButton('11:00')).toBeVisible()
    expect(slotButton('10:00')).not.toBeInTheDocument()
  })

  it('books another slot after a conflict without extra steps in the history', async () => {
    server.use(bookingFindsSlotTaken())
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    await user.click(submitButton())
    await screen.findByText(TAKEN)

    server.use(bookingSucceeds(doctorVisit, '2026-12-25T11:30:00+03:00'))
    await chooseSlot(user, '11:00')
    expect(screen.queryByText(TAKEN)).not.toBeInTheDocument()
    expect(nameField()).toHaveValue('Анна Иванова')
    expect(emailField()).toHaveValue('anna@example.com')
    await user.click(submitButton())
    expect(await confirmation()).toBeVisible()

    // Neither the conflict nor the second form has left extra steps behind.
    window.history.back()
    expect(await day(FRIDAY)).toBeVisible()
    window.history.back()
    expect(await catalog()).toBeVisible()
  })

  it('keeps the day open when its last slot is gone', async () => {
    server.use(bookingFindsSlotTaken())
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    server.use(slotsReply(doctorVisit, { starts: { '2026-12-24': ['09:00'] } }))

    await user.click(submitButton())

    expect(await screen.findByText('На этот день свободного времени нет')).toBeVisible()
    expect(await day(FRIDAY)).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(TAKEN)).toBeVisible()

    await user.click(await day(THURSDAY))
    expect(slotButton('09:00')).toBeVisible()
    expect(screen.queryByText('На этот день свободного времени нет')).not.toBeInTheDocument()
  })

  it('shows the conflict above the text about a fully booked window', async () => {
    server.use(bookingFindsSlotTaken())
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    server.use(slotsReply(doctorVisit, { starts: {} }))

    await user.click(submitButton())

    const noTime = await screen.findByText('На ближайшие 14 дней свободного времени нет')
    const conflict = screen.getByText(TAKEN)
    expect(conflict.compareDocumentPosition(noTime)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(screen.queryByRole('group', { name: 'День' })).not.toBeInTheDocument()
  })

  it('shows both the conflict and the failure when slots cannot be loaded', async () => {
    server.use(bookingFindsSlotTaken())
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    server.use(slotsFail('doctor-visit'))

    await user.click(submitButton())

    expect(await screen.findByText('Не удалось загрузить данные')).toBeVisible()
    expect(screen.getByText(TAKEN)).toBeVisible()

    server.use(slotsReply(doctorVisit, { starts: { '2026-12-25': ['11:00'] } }))
    await user.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByRole('button', { name: '11:00' })).toBeVisible()
    expect(screen.getByText(TAKEN)).toBeVisible()
  })

  it.each([
    ['a lost answer', bookingNeverAnswers()],
    ['a server error', bookingFails()],
  ])('stays on the form after %s, and a repeat leads to the confirmation', async (_, failure) => {
    let requests = 0
    server.use(
      http.post(BOOKINGS_PATH, () => {
        requests++
      }),
      failure,
    )
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)

    await user.click(submitButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не удалось получить ответ. Нажмите „Записаться“ ещё раз: второй записи не появится',
    )
    expect(nameField()).toHaveValue('Анна Иванова')
    expect(emailField()).toHaveValue('anna@example.com')
    expect(requests).toBe(1)

    server.use(bookingSucceeds(doctorVisit, '2026-12-25T10:30:00+03:00', 200))
    await user.click(submitButton())
    expect(await confirmation()).toBeVisible()
  })

  it('goes back from the form to the same day and then to the catalog', async () => {
    const { user } = renderInTab('/booking')
    await openForm(user)

    window.history.back()
    expect(await day(FRIDAY)).toHaveAttribute('aria-pressed', 'true')

    window.history.back()
    expect(await catalog()).toBeVisible()
  })

  it('"other time" adds no steps to the history', async () => {
    const { user } = renderInTab('/booking')
    await openForm(user)

    await user.click(screen.getByRole('button', { name: 'Другое время' }))
    expect(await day(FRIDAY)).toHaveAttribute('aria-pressed', 'true')

    window.history.back()
    expect(await catalog()).toBeVisible()
  })

  it('goes back from the confirmation to the slots and forward to it again', async () => {
    server.use(bookingSucceeds(doctorVisit, '2026-12-25T10:30:00+03:00'))
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    await user.click(submitButton())
    await confirmation()

    window.history.back()
    expect(await day(FRIDAY)).toBeVisible()

    window.history.forward()
    expect(await confirmation()).toBeVisible()

    // The details are forgotten after a successful booking.
    window.history.back()
    await chooseSlot(user, '11:00')
    expect(nameField()).toHaveValue('')
    expect(emailField()).toHaveValue('')
  })

  it('keeps the details for another time but forgets them in the catalog', async () => {
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)

    await user.click(screen.getByRole('button', { name: 'Другое время' }))
    await chooseSlot(user, '11:00')
    expect(nameField()).toHaveValue('Анна Иванова')
    expect(emailField()).toHaveValue('anna@example.com')

    window.history.back()
    await day(FRIDAY)
    window.history.back()
    await catalog()
    await openForm(user)
    expect(nameField()).toHaveValue('')
    expect(emailField()).toHaveValue('')
  })

  it('keeps only the slot when the form is reloaded', async () => {
    const { user, reload } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)

    reload()

    expect(screen.getByText('пятница, 25 декабря, 10:00–10:30')).toBeVisible()
    expect(nameField()).toHaveValue('')
    expect(emailField()).toHaveValue('')

    window.history.back()
    expect(await day(FRIDAY)).toHaveAttribute('aria-pressed', 'true')
  })

  it('never stores the details of a guest who has not booked yet', async () => {
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)

    expect(JSON.stringify(window.history.state)).not.toMatch(/Анна|anna/)
    expect(window.localStorage).toHaveLength(0)
    expect(window.sessionStorage).toHaveLength(0)
  })

  it('returns to the day of the slot that was opened with "forward"', async () => {
    server.use(bookingFindsSlotTaken())
    const { user } = renderInTab('/booking')
    await openForm(user)
    window.history.back()
    await user.click(await day(THURSDAY))
    window.history.forward()
    await screen.findByText('пятница, 25 декабря, 10:00–10:30')
    await introduce(user)

    await user.click(submitButton())

    await screen.findByText(TAKEN)
    expect(await day(FRIDAY)).toHaveAttribute('aria-pressed', 'true')
  })

  it('returns to the day of the slot after a visit to the catalog', async () => {
    const { user } = renderInTab('/booking')
    await openForm(user)
    window.history.back()
    await day(FRIDAY)
    window.history.back()
    await catalog()
    window.history.forward()
    expect(await day(THURSDAY)).toHaveAttribute('aria-pressed', 'true')
    window.history.forward()

    await user.click(await screen.findByRole('button', { name: 'Другое время' }))

    expect(await day(FRIDAY)).toHaveAttribute('aria-pressed', 'true')
  })

  it('ignores a late conflict while the form of another slot is open', async () => {
    const answer = heldAnswer(takenReply)
    server.use(http.post(BOOKINGS_PATH, answer.resolver))
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    await user.click(submitButton())
    await user.click(screen.getByRole('button', { name: 'Другое время' }))
    await chooseSlot(user, '11:00')

    server.use(bookingSucceeds(doctorVisit, '2026-12-25T11:30:00+03:00'))
    answer.release()
    // The answer to this request comes after the late one.
    await user.click(submitButton())
    await confirmation()
    window.history.back()

    await day(FRIDAY)
    expect(screen.queryByText(TAKEN)).not.toBeInTheDocument()
  })

  it('puts a late confirmation in place of the form of another slot', async () => {
    const answer = heldAnswer(bookedReply)
    server.use(http.post(BOOKINGS_PATH, answer.resolver))
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    await user.click(submitButton())
    await user.click(screen.getByRole('button', { name: 'Другое время' }))
    await chooseSlot(user, '11:00')

    answer.release()

    await confirmation()
    window.history.back()
    expect(await day(FRIDAY)).toBeVisible()
    expect(screen.queryByRole('textbox', { name: 'Имя' })).not.toBeInTheDocument()
  })

  it('goes back only once when "other time" is clicked twice', async () => {
    // jsdom merges two steps back in a row into one, a browser makes both. So the page itself would
    // look right here even with the bug, and only the calls show it.
    const back = vi.spyOn(window.history, 'go')
    onTestFinished(() => back.mockRestore())
    const { user } = renderInTab('/booking')
    await openForm(user)

    // Without a pause: the browser goes back asynchronously, the form is still there.
    const otherTime = screen.getByRole('button', { name: 'Другое время' })
    fireEvent.click(otherTime)
    fireEvent.click(otherTime)

    expect(await day(FRIDAY)).toHaveAttribute('aria-pressed', 'true')
    expect(back).toHaveBeenCalledTimes(1)
  })

  it('opens an outdated slot from "forward" without the old conflict', async () => {
    server.use(bookingFindsSlotTaken())
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    await user.click(submitButton())
    await screen.findByText(TAKEN)

    window.history.forward()
    expect(await screen.findByText('пятница, 25 декабря, 10:00–10:30')).toBeVisible()
    expect(nameField()).toHaveValue('Анна Иванова')

    window.history.back()
    await day(FRIDAY)
    expect(screen.queryByText(TAKEN)).not.toBeInTheDocument()
  })

  it('selects the first day with slots after a reload of the slots', async () => {
    const { user, reload } = renderInTab('/booking/doctor-visit')
    await user.click(await day(FRIDAY))

    reload()

    expect(await day(THURSDAY)).toHaveAttribute('aria-pressed', 'true')
  })

  it('selects the first day with slots when the day has left the window', async () => {
    const { user } = renderInTab('/booking')
    await openForm(user)
    server.use(
      slotsReply(doctorVisit, {
        firstDate: '2026-12-26',
        starts: { '2026-12-28': ['09:00'] },
      }),
    )

    window.history.back()

    expect(await day('понедельник, 28 декабря')).toHaveAttribute('aria-pressed', 'true')
  })

  it('does not show old slots while new ones are being loaded', async () => {
    const { user } = renderInTab('/booking')
    await openForm(user)
    server.use(
      http.get('/api/event-types/doctor-visit/slots', async () => {
        await delay('infinite')
        return HttpResponse.error()
      }),
    )

    window.history.back()

    expect(await screen.findByRole('status', { name: 'Загрузка' })).toBeVisible()
    expect(screen.queryByRole('group', { name: 'День' })).not.toBeInTheDocument()
    expect(slotButton('10:00')).not.toBeInTheDocument()
  })

  it('offers the catalog when the event type has disappeared', async () => {
    server.use(bookingFindsNoEventType())
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)

    await user.click(submitButton())

    expect(await screen.findByRole('heading', { name: 'Такого типа встречи нет' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Записаться' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: '← Все типы встреч' }))
    expect(await catalog()).toBeVisible()
  })

  it('refreshes the slots when a conflict comes after the guest left the form', async () => {
    const answer = heldAnswer(takenReply)
    server.use(http.post(BOOKINGS_PATH, answer.resolver))
    const { user } = renderInTab('/booking')
    await openForm(user)
    await introduce(user)
    await user.click(submitButton())
    await user.click(screen.getByRole('button', { name: 'Другое время' }))
    await screen.findByRole('button', { name: '10:00' })
    server.use(slotsReply(doctorVisit, { starts: { '2026-12-25': ['11:00'] } }))

    answer.release()

    expect(await screen.findByText(TAKEN)).toBeVisible()
    await waitFor(() => expect(slotButton('10:00')).not.toBeInTheDocument())
    const days = within(await screen.findByRole('group', { name: 'День' }))
    expect(days.getByRole('button', { name: FRIDAY })).toHaveAttribute('aria-pressed', 'true')
  })
})
