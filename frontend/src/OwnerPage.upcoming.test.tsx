import { screen, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { UpcomingBooking } from './api/generated'
import { UPCOMING_PATH, upcomingFails, upcomingReplies } from './test/bookings'
import {
  call,
  catalogFails,
  catalogReplies,
  doctorVisit,
  EVENT_TYPES_PATH,
} from './test/eventTypes'
import { renderApp } from './test/render'
import { server } from './test/server'

const upcoming = () => within(screen.getByRole('region', { name: 'Предстоящие записи' }))
const catalog = () => within(screen.getByRole('region', { name: 'Каталог типов встреч' }))

const anna: UpcomingBooking = {
  eventType: doctorVisit,
  startsAt: '2026-12-24T00:30:00+03:00',
  endsAt: '2026-12-24T01:00:00+03:00',
  guestName: 'Анна Иванова',
  guestEmail: 'anna@example.com',
  guestTopic: 'Обсудить проект',
}
// A booking without a topic is declared in full: spreading anna would inherit her guestTopic.
const boris: UpcomingBooking = {
  eventType: call,
  startsAt: '2026-12-24T23:00:00+03:00',
  endsAt: '2026-12-24T23:45:00+03:00',
  guestName: 'Борис',
  guestEmail: 'boris@example.com',
}
const vera: UpcomingBooking = {
  eventType: doctorVisit,
  startsAt: '2027-01-04T09:00:00+03:00',
  endsAt: '2027-01-04T09:30:00+03:00',
  guestName: 'Вера',
  guestEmail: 'vera@example.com',
}

describe('Owner page: upcoming bookings', () => {
  it('shows bookings by day in the time zone of the owner', async () => {
    server.use(catalogReplies([]), upcomingReplies([anna, boris, vera]))
    renderApp('/owner')

    // The browser of the tests is in Honolulu, where the first booking is on another day.
    const thursday = within(await screen.findByRole('list', { name: 'Четверг, 24 декабря' }))
    const monday = within(screen.getByRole('list', { name: 'Понедельник, 4 января' }))
    expect(
      upcoming()
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Четверг, 24 декабря', 'Понедельник, 4 января'])
    expect(upcoming().getByText('Europe/Minsk')).toBeVisible()

    const [first, second, ...others] = thursday.getAllByRole('listitem')
    expect(others).toHaveLength(0)
    for (const text of [
      '00:30–01:00',
      'Запись к врачу',
      'Анна Иванова',
      'anna@example.com',
      'Обсудить проект',
    ]) {
      expect(first).toHaveTextContent(text)
    }
    for (const text of ['23:00–23:45', 'Звонок', 'Борис', 'boris@example.com']) {
      expect(second).toHaveTextContent(text)
    }
    expect(monday.getAllByRole('listitem')).toHaveLength(1)
    expect(upcoming().queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows a multi-line topic and leaves a booking without one unchanged', async () => {
    const withTopic: UpcomingBooking = { ...anna, guestTopic: 'Первая строка\nВторая строка' }
    server.use(catalogReplies([]), upcomingReplies([withTopic, boris]))
    renderApp('/owner')

    const [first, second] = await upcoming().findAllByRole('listitem')
    expect(first).toHaveTextContent('Первая строка Вторая строка')
    expect(second).toHaveTextContent('Борис')
    expect(second).toHaveTextContent('boris@example.com')
    expect(second).not.toHaveTextContent('Вторая строка')
    expect(second).not.toHaveTextContent('Обсудить проект')
  })

  it('stands above the catalog', async () => {
    server.use(catalogReplies([]), upcomingReplies([]))
    renderApp('/owner')

    await upcoming().findByText('Предстоящих записей нет')
    const headings = screen.getAllByRole('heading', { level: 2 }).map((it) => it.textContent)
    expect(headings).toEqual(['Предстоящие записи', 'Каталог типов встреч', 'Новый тип встречи'])
  })

  it('keeps the catalog and the form when bookings fail to load', async () => {
    server.use(catalogReplies([call]), upcomingFails())
    const { user } = renderApp('/owner')

    expect(await upcoming().findByText('Не удалось загрузить данные')).toBeVisible()
    expect(await catalog().findByText('Звонок')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Создать' })).toBeEnabled()

    server.use(upcomingReplies([anna]), catalogFails())
    await user.click(upcoming().getByRole('button', { name: 'Повторить' }))
    expect(await upcoming().findByText('Анна Иванова')).toBeVisible()
    expect(catalog().getByText('Звонок')).toBeVisible()
  })

  it('keeps bookings when the catalog fails to load', async () => {
    server.use(catalogFails(), upcomingReplies([anna]))
    const { user } = renderApp('/owner')

    expect(await catalog().findByText('Не удалось загрузить данные')).toBeVisible()
    expect(await upcoming().findByText('Анна Иванова')).toBeVisible()

    server.use(catalogReplies([call]), upcomingFails())
    await user.click(catalog().getByRole('button', { name: 'Повторить' }))
    expect(await catalog().findByText('Звонок')).toBeVisible()
    expect(upcoming().getByText('Анна Иванова')).toBeVisible()
  })

  it('does not wait for one list to show the other', async () => {
    const staysPending = async () => {
      await delay('infinite')
      return HttpResponse.error()
    }
    server.use(catalogReplies([call]), http.get(UPCOMING_PATH, staysPending))
    const { unmount } = renderApp('/owner')
    expect(await catalog().findByText('Звонок')).toBeVisible()
    expect(await upcoming().findByRole('status', { name: 'Загрузка' })).toBeVisible()
    unmount()

    server.use(upcomingReplies([anna]), http.get(EVENT_TYPES_PATH, staysPending))
    renderApp('/owner')
    expect(await upcoming().findByText('Анна Иванова')).toBeVisible()
    expect(await catalog().findByRole('status', { name: 'Загрузка' })).toBeVisible()
  })
})
