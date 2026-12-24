import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CreateBooking } from './api/generated'
import {
  bookingFails,
  bookingFindsInvalid,
  bookingNeverAnswers,
  BOOKINGS_PATH,
  bookingSucceeds,
} from './test/bookings'
import { catalogReplies, doctorVisit, slotsReply } from './test/eventTypes'
import {
  chooseSlot,
  emailField,
  introduce,
  nameField,
  submitButton,
  topicField,
} from './test/guestForm'
import { heldAnswer } from './test/heldAnswer'
import { renderInTab } from './test/render'
import { server } from './test/server'

describe('Booking page: guest details and confirmation', () => {
  beforeEach(() =>
    server.use(
      catalogReplies([doctorVisit]),
      slotsReply(doctorVisit, { starts: { '2026-12-24': ['10:00', '10:30'] } }),
    ),
  )

  it('shows what is being booked and warns that it cannot be undone', async () => {
    const { user } = renderInTab('/booking/doctor-visit')

    await chooseSlot(user)

    expect(screen.getByText('Запись к врачу, 30 минут')).toBeVisible()
    expect(screen.getByText('четверг, 24 декабря, 10:00–10:30')).toBeVisible()
    expect(screen.getByText('Europe/Minsk (UTC+3)')).toBeVisible()
    expect(
      screen.getByText('Запись нельзя отменить или перенести, проверьте время и email'),
    ).toBeVisible()
    expect(window.location.pathname).toBe('/booking/doctor-visit')

    await user.click(screen.getByRole('button', { name: 'Другое время' }))
    expect(await screen.findByRole('button', { name: '10:30' })).toBeVisible()
  })

  it('books the slot and shows the confirmation', async () => {
    let sent: CreateBooking | undefined
    server.use(
      http.post(BOOKINGS_PATH, async ({ request }) => {
        sent = (await request.clone().json()) as CreateBooking
      }),
      bookingSucceeds(doctorVisit, '2026-12-24T10:30:00+03:00'),
    )
    const { user, reload } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user, 'Обсудить проект')

    await user.click(submitButton())

    const expectConfirmation = async () => {
      expect(await screen.findByRole('heading', { level: 1, name: 'Вы записаны' })).toBeVisible()
      expect(screen.getByText('четверг, 24 декабря, 10:00–10:30')).toBeVisible()
      expect(screen.getByText('Europe/Minsk (UTC+3)')).toBeVisible()
      expect(screen.getByText('Запись к врачу, 30 минут')).toBeVisible()
      expect(screen.getByText('Анна Иванова')).toBeVisible()
      expect(screen.getByText('anna@example.com')).toBeVisible()
      expect(screen.getByText('Обсудить проект')).toBeVisible()
      expect(screen.getByText('Письма не будет: сохраните дату и время')).toBeVisible()
    }
    await expectConfirmation()
    expect(sent).toEqual({
      eventTypeId: 'doctor-visit',
      startsAt: '2026-12-24T10:00:00+03:00',
      guestName: 'Анна Иванова',
      guestEmail: 'anna@example.com',
      guestTopic: 'Обсудить проект',
    })

    reload()
    await expectConfirmation()

    await user.click(screen.getByRole('link', { name: 'Записаться ещё раз' }))
    expect(await screen.findByRole('heading', { name: 'Запись на звонок' })).toBeVisible()
  })

  it('treats a repeated request as a success', async () => {
    server.use(bookingSucceeds(doctorVisit, '2026-12-24T10:30:00+03:00', 200))
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user)

    await user.click(submitButton())

    expect(await screen.findByRole('heading', { name: 'Вы записаны' })).toBeVisible()
  })

  it('puts the confirmation in place of the form in the history', async () => {
    server.use(bookingSucceeds(doctorVisit, '2026-12-24T10:30:00+03:00'))
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user)

    await user.click(submitButton())
    await screen.findByRole('heading', { name: 'Вы записаны' })

    window.history.back()
    expect(await screen.findByRole('group', { name: 'День' })).toBeVisible()
    expect(screen.queryByRole('textbox', { name: 'Имя' })).not.toBeInTheDocument()
  })

  it('still shows the confirmation to a guest who left the form too early', async () => {
    const answer = heldAnswer(() => undefined)
    server.use(
      http.post(BOOKINGS_PATH, answer.resolver),
      bookingSucceeds(doctorVisit, '2026-12-24T10:30:00+03:00'),
    )
    const { user } = renderInTab('/booking')
    await user.click(await screen.findByRole('link', { name: /Запись к врачу/ }))
    await chooseSlot(user)
    await introduce(user)
    await user.click(submitButton())

    await user.click(screen.getByRole('button', { name: 'Другое время' }))
    await screen.findByRole('group', { name: 'День' })
    answer.release()

    expect(await screen.findByRole('heading', { name: 'Вы записаны' })).toBeVisible()
    window.history.back()
    expect(await screen.findByRole('group', { name: 'День' })).toBeVisible()
  })

  it('checks the form on submit and clears the error of a field being edited', async () => {
    // No handler for bookings: a request would end up as a lost answer.
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await user.type(nameField(), '   ')
    await user.type(emailField(), 'anna@example')

    await user.click(submitButton())

    expect(nameField()).toHaveAccessibleDescription(
      'Введите имя: одна строка, не больше 100 символов',
    )
    expect(emailField()).toHaveAccessibleDescription(
      'Введите email вида name@example.com, не больше 254 символов',
    )
    expect(submitButton()).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.type(emailField(), '.com')
    expect(emailField()).toBeValid()
    expect(nameField()).toBeInvalid()
  })

  it('shows server errors at their fields', async () => {
    server.use(bookingFindsInvalid([{ field: 'guestEmail', message: 'Ошибка сервера в email' }]))
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user)

    await user.click(submitButton())

    await waitFor(() => expect(emailField()).toHaveAccessibleDescription('Ошибка сервера в email'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('checks the length of the topic before sending', async () => {
    // No handler for bookings: a request would end up as a lost answer.
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user)
    await user.click(topicField())
    await user.paste('я'.repeat(501))

    await user.click(submitButton())

    expect(topicField()).toHaveAccessibleDescription('Не больше 500 символов')
    expect(topicField()).toBeInvalid()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows a server error about the topic at the topic field', async () => {
    server.use(bookingFindsInvalid([{ field: 'guestTopic', message: 'Ошибка сервера в теме' }]))
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user, 'Тема')

    await user.click(submitButton())

    await waitFor(() => expect(topicField()).toHaveAccessibleDescription('Ошибка сервера в теме'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps the topic for another time and forgets it after the booking', async () => {
    server.use(bookingSucceeds(doctorVisit, '2026-12-24T10:30:00+03:00'))
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user, 'Обсудить проект')

    await user.click(screen.getByRole('button', { name: 'Другое время' }))
    await user.click(await screen.findByRole('button', { name: '10:30' }))
    expect(topicField()).toHaveValue('Обсудить проект')

    await user.click(submitButton())
    await screen.findByRole('heading', { name: 'Вы записаны' })

    await user.click(screen.getByRole('link', { name: 'Записаться ещё раз' }))
    await user.click(await screen.findByRole('link', { name: /Запись к врачу/ }))
    await chooseSlot(user)
    expect(topicField()).toHaveValue('')
  })

  it('books without a topic as before', async () => {
    server.use(bookingSucceeds(doctorVisit, '2026-12-24T10:30:00+03:00'))
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user)

    await user.click(submitButton())

    expect(await screen.findByRole('heading', { name: 'Вы записаны' })).toBeVisible()
    expect(screen.getByText('Анна Иванова')).toBeVisible()
    expect(screen.queryByText('Обсудить проект')).not.toBeInTheDocument()
  })

  it.each([
    [
      'a start outside of slots',
      bookingFindsInvalid([
        { field: 'startsAt', message: 'На это время записаться нельзя, выберите другое' },
      ]),
      'На это время записаться нельзя, выберите другое',
    ],
    ['a server error', bookingFails(), /^Не удалось получить ответ/],
    ['a lost answer', bookingNeverAnswers(), /^Не удалось получить ответ/],
  ])('explains %s above the button and keeps the input', async (_, failure, text) => {
    server.use(failure)
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user)

    await user.click(submitButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(nameField()).toHaveValue('Анна Иванова')
    expect(emailField()).toHaveValue('anna@example.com')
    expect(submitButton()).toBeEnabled()
  })

  it('cannot be submitted twice while the server is answering', async () => {
    const answer = heldAnswer(() => HttpResponse.error())
    server.use(http.post(BOOKINGS_PATH, answer.resolver))
    const { user } = renderInTab('/booking/doctor-visit')
    await chooseSlot(user)
    await introduce(user)

    await user.click(submitButton())

    expect(submitButton()).toBeDisabled()
    answer.release()
    await waitFor(() => expect(submitButton()).toBeEnabled())
  })
})
