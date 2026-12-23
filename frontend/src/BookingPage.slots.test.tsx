import { screen, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  call,
  catalogReplies,
  doctorVisit,
  slotsFail,
  slotsFindNoEventType,
  slotsReply,
} from './test/eventTypes'
import { renderApp } from './test/render'
import { server } from './test/server'

const day = (name: string) => screen.getByRole('button', { name })
const slotsIn = (group: string) =>
  within(screen.getByRole('group', { name: group }))
    .getAllByRole('button')
    .map((button) => button.textContent)

describe('Booking page: slots of an event type', () => {
  it('opens from the catalog and leads back to it', async () => {
    server.use(
      catalogReplies([doctorVisit, call]),
      slotsReply(call, { starts: { '2026-12-24': ['09:00'] } }),
    )
    const { user } = renderApp('/booking')

    await user.click(await screen.findByRole('link', { name: /Звонок/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Звонок' })).toBeVisible()
    expect(screen.getByText('45 минут')).toBeVisible()

    await user.click(screen.getByRole('link', { name: '← Все типы встреч' }))
    expect(await screen.findByRole('link', { name: /Запись к врачу/ })).toBeVisible()
  })

  it('shows the full description with its line breaks', async () => {
    const description = 'Первая строка\nВторая строка\nТретья строка'
    server.use(slotsReply({ ...doctorVisit, description }, { starts: { '2026-12-24': ['09:00'] } }))
    renderApp('/booking/doctor-visit')

    const text = await screen.findByText(/Первая строка/)

    expect(text.textContent).toBe(description)
    expect(text).toHaveStyle({ whiteSpace: 'pre-line' })
  })

  it('shows 14 days, disables empty ones and selects the first day with slots', async () => {
    server.use(
      slotsReply(doctorVisit, {
        starts: { '2026-12-24': ['09:00', '11:45', '12:00', '17:30'], '2026-12-25': ['13:15'] },
      }),
    )
    const { user } = renderApp('/booking/doctor-visit')

    const days = within(await screen.findByRole('group', { name: 'День' })).getAllByRole('button')
    expect(days).toHaveLength(14)
    expect(days[0]).toHaveAccessibleName('среда, 23 декабря')
    expect(days[13]).toHaveAccessibleName('вторник, 5 января')
    expect(days.filter((button) => !button.hasAttribute('disabled'))).toHaveLength(2)

    expect(day('четверг, 24 декабря')).toHaveAttribute('aria-pressed', 'true')
    expect(slotsIn('До полудня')).toEqual(['09:00', '11:45'])
    expect(slotsIn('После полудня')).toEqual(['12:00', '17:30'])

    await user.click(day('пятница, 25 декабря'))

    expect(day('пятница, 25 декабря')).toHaveAttribute('aria-pressed', 'true')
    expect(day('четверг, 24 декабря')).toHaveAttribute('aria-pressed', 'false')
    expect(slotsIn('После полудня')).toEqual(['13:15'])
    expect(screen.queryByRole('group', { name: 'До полудня' })).not.toBeInTheDocument()

    await user.click(day('суббота, 26 декабря'))
    expect(day('пятница, 25 декабря')).toHaveAttribute('aria-pressed', 'true')
  })

  it('labels the time zone with the offset on the selected day', async () => {
    server.use(
      slotsReply(doctorVisit, {
        timeZone: 'Europe/Berlin',
        starts: { '2026-12-24': ['09:00'], '2026-12-28': ['09:00'] },
        offsets: { '2026-12-24': '+01:00', '2026-12-28': '+02:00' },
      }),
    )
    const { user } = renderApp('/booking/doctor-visit')

    expect(await screen.findByText('Europe/Berlin (UTC+1)')).toBeVisible()

    await user.click(day('понедельник, 28 декабря'))
    expect(screen.getByText('Europe/Berlin (UTC+2)')).toBeVisible()
  })

  it.each([
    ['+05:30', 'UTC+5:30'],
    ['-10:00', 'UTC-10'],
    ['Z', 'UTC'],
  ])('writes the offset %s as %s', async (offset, label) => {
    server.use(
      slotsReply(doctorVisit, {
        timeZone: 'Some/Zone',
        starts: { '2026-12-24': ['09:00'] },
        offsets: { '2026-12-24': offset },
      }),
    )
    renderApp('/booking/doctor-visit')

    expect(await screen.findByText(`Some/Zone (${label})`)).toBeVisible()
  })

  it('says that there is no free time in the whole window', async () => {
    server.use(slotsReply(doctorVisit, { starts: {} }))
    renderApp('/booking/doctor-visit')

    expect(await screen.findByText('На ближайшие 14 дней свободного времени нет')).toBeVisible()
    expect(screen.queryByRole('group', { name: 'День' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← Все типы встреч' })).toBeVisible()
  })

  it('offers the catalog instead of a retry for an unknown event type', async () => {
    server.use(slotsFindNoEventType('no-such-type'))
    renderApp('/booking/no-such-type')

    expect(await screen.findByText('Такого типа встречи нет')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← Все типы встреч' })).toHaveAttribute(
      'href',
      '/booking',
    )
  })

  it('treats a malformed id as an unknown event type without asking the server', async () => {
    renderApp('/booking/a%2Fb')

    expect(await screen.findByText('Такого типа встречи нет')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
  })

  it('lets the guest retry after a failure', async () => {
    server.use(slotsFail('doctor-visit'))
    const { user } = renderApp('/booking/doctor-visit')
    expect(await screen.findByText('Не удалось загрузить данные')).toBeVisible()

    server.use(slotsReply(doctorVisit, { starts: { '2026-12-24': ['09:00'] } }))
    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByRole('button', { name: '09:00' })).toBeVisible()
  })

  it('shows the way back and an indicator while loading', async () => {
    server.use(
      http.get('/api/event-types/doctor-visit/slots', async () => {
        await delay('infinite')
        return HttpResponse.error()
      }),
    )
    renderApp('/booking/doctor-visit')

    expect(screen.getByRole('link', { name: '← Все типы встреч' })).toBeVisible()
    expect(await screen.findByRole('status', { name: 'Загрузка' })).toBeVisible()
  })
})
