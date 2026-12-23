import { screen } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  call,
  catalogFails,
  catalogNeverAnswers,
  catalogReplies,
  doctorVisit,
  EVENT_TYPES_PATH,
} from './test/eventTypes'
import { renderApp } from './test/render'
import { server } from './test/server'

describe('Booking page: event type catalog', () => {
  it('shows the guest every event type in the order of the server', async () => {
    server.use(catalogReplies([doctorVisit, call]))
    renderApp('/booking')

    const items = await screen.findAllByRole('listitem')

    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Запись к врачу')
    expect(items[0]).toHaveTextContent('30 мин')
    expect(items[0]).toHaveTextContent('Онлайн-консультация')
    expect(items[1]).toHaveTextContent('Звонок')
    expect(items[1]).toHaveTextContent('45 мин')
  })

  it('shows HTML and Markdown as plain text', async () => {
    server.use(catalogReplies([{ ...call, name: '<b>Звонок</b>', description: '**важно**' }]))
    renderApp('/booking')

    expect(await screen.findByText('<b>Звонок</b>')).toBeVisible()
    expect(screen.getByText('**важно**')).toBeVisible()
  })

  it('tells the guest that the catalog is empty', async () => {
    server.use(catalogReplies([]))
    renderApp('/booking')

    expect(
      await screen.findByText('Пока записаться не на что: владелец ещё не добавил типы встреч'),
    ).toBeVisible()
  })

  it('shows the title at once and the loading indicator only after a delay', async () => {
    server.use(
      http.get(EVENT_TYPES_PATH, async () => {
        await delay(700)
        return HttpResponse.json([call])
      }),
    )
    renderApp('/booking')

    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeVisible()
    expect(screen.queryByRole('status', { name: 'Загрузка' })).not.toBeInTheDocument()

    expect(await screen.findByRole('status', { name: 'Загрузка' })).toBeVisible()

    expect(await screen.findByText('Звонок')).toBeVisible()
    expect(screen.queryByRole('status', { name: 'Загрузка' })).not.toBeInTheDocument()
  })

  it.each([
    ['server error', catalogFails()],
    ['network failure', catalogNeverAnswers()],
  ])('lets the guest retry after a %s', async (_, failure) => {
    server.use(failure)
    const { user } = renderApp('/booking')

    expect(await screen.findByText('Не удалось загрузить данные')).toBeVisible()

    server.use(catalogReplies([call]))
    await user.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByText('Звонок')).toBeVisible()
    expect(screen.queryByText('Не удалось загрузить данные')).not.toBeInTheDocument()
  })
})
