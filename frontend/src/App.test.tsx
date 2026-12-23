import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { upcomingReplies } from './test/bookings'
import { catalogReplies } from './test/eventTypes'
import { renderApp } from './test/render'
import { server } from './test/server'

describe('App routing', () => {
  beforeEach(() => server.use(catalogReplies([]), upcomingReplies([])))

  it('renders the home page with a booking button', () => {
    renderApp('/')

    expect(screen.getByRole('heading', { level: 1, name: /Запишитесь на звонок/ })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Записаться' })).toHaveAttribute('href', '/booking')
  })

  it('opens the booking page from the home page', async () => {
    const { user } = renderApp('/')

    await user.click(screen.getByRole('link', { name: 'Записаться' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeVisible()
  })

  it('opens the owner page from the home page', async () => {
    const { user } = renderApp('/')

    await user.click(screen.getByRole('link', { name: 'Я владелец' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Страница владельца' })).toBeVisible()
  })

  it('shows the not found page for an unknown path', () => {
    renderApp('/no-such-page')

    expect(screen.getByRole('heading', { level: 1, name: 'Страница не найдена' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'На главную' })).toHaveAttribute('href', '/')
  })
})
