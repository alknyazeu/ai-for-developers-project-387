import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { EventType } from './api/generated'
import { upcomingReplies } from './test/bookings'
import {
  call,
  catalogFails,
  catalogReplies,
  creationFails,
  creationFindsIdTaken,
  creationFindsInvalid,
  creationNeverAnswers,
  doctorVisit,
  EVENT_TYPES_PATH,
  workingCatalog,
} from './test/eventTypes'
import { renderApp } from './test/render'
import { heldAnswer } from './test/heldAnswer'
import { server } from './test/server'

const id = () => screen.getByRole('textbox', { name: 'id' })
const name = () => screen.getByRole('textbox', { name: 'Название' })
const description = () => screen.getByRole('textbox', { name: 'Описание' })
const duration = () => screen.getByRole('textbox', { name: 'Длительность, минут' })
const submit = () => screen.getByRole('button', { name: 'Создать' })

const LOST_ANSWER =
  'Не удалось получить ответ. Проверьте каталог: если типа там нет, нажмите „Создать“ ещё раз'

async function fillIn(user: UserEvent, eventType: EventType) {
  await user.type(id(), eventType.id)
  await user.type(name(), eventType.name)
  if (eventType.description) await user.type(description(), eventType.description)
  await user.clear(duration())
  await user.type(duration(), String(eventType.durationMinutes))
}

describe('Owner page: event types', () => {
  beforeEach(() => server.use(upcomingReplies([])))

  it('creates an event type and shows it last in the catalog', async () => {
    server.use(...workingCatalog([call]))
    const { user } = renderApp('/owner')
    await screen.findByText('Звонок')

    await fillIn(user, { ...doctorVisit, durationMinutes: 60 })
    await user.click(submit())

    expect(await screen.findByText('Тип встречи создан')).toBeVisible()
    expect(await screen.findByText('Запись к врачу')).toBeVisible()
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[1]).toHaveTextContent('Запись к врачу')
    expect(items[1]).toHaveTextContent('/booking/doctor-visit')
    expect(items[1]).toHaveTextContent('60 мин')

    expect(id()).toHaveValue('')
    expect(name()).toHaveValue('')
    expect(description()).toHaveValue('')
    expect(duration()).toHaveValue('30')

    await user.type(id(), 'a')
    expect(screen.queryByText('Тип встречи создан')).not.toBeInTheDocument()
  })

  it('invites the owner to create the first event type', async () => {
    server.use(catalogReplies([]))
    renderApp('/owner')

    expect(await screen.findByText('Типов встреч пока нет. Создайте первый')).toBeVisible()
    expect(screen.getByText(/\/booking\/doctor-visit/)).toBeVisible()
    expect(duration()).toHaveValue('30')
  })

  it('changes the duration in steps of 15 minutes', async () => {
    server.use(catalogReplies([]))
    const { user } = renderApp('/owner')

    await user.click(duration())
    await user.keyboard('{ArrowUp}')

    expect(duration()).toHaveValue('45')
  })

  it('checks the form on submit and clears the error of a field being edited', async () => {
    // No handler for creation: a request would end up as a lost answer.
    server.use(catalogReplies([]))
    const { user } = renderApp('/owner')
    await user.type(id(), 'Doctor Visit')
    await user.type(name(), '   ')
    await user.click(description())
    await user.paste('я'.repeat(501))
    await user.clear(duration())
    await user.type(duration(), '20')
    expect(id()).toBeValid()

    await user.click(submit())

    expect(id()).toHaveAccessibleDescription(
      /Строчные латинские буквы, цифры и дефисы между ними, не больше 50 символов/,
    )
    expect(name()).toHaveAccessibleDescription(
      'Введите название: одна строка, не больше 100 символов',
    )
    expect(description()).toHaveAccessibleDescription('Не больше 500 символов')
    expect(duration()).toHaveAccessibleDescription('Длительность должна быть кратна 15 минутам')
    expect(duration()).toHaveValue('20')
    expect(submit()).toBeEnabled()
    expect(screen.queryByText(LOST_ANSWER)).not.toBeInTheDocument()

    await user.type(name(), 'Звонок')
    expect(name()).toBeValid()
    expect(id()).toBeInvalid()
  })

  it.each([
    ['', 'Укажите длительность'],
    ['0', 'Не меньше 15 минут'],
    ['7', 'Не меньше 15 минут'],
  ])('does not accept the duration "%s"', async (value, message) => {
    server.use(catalogReplies([]))
    const { user } = renderApp('/owner')
    await user.clear(duration())
    if (value) await user.type(duration(), value)

    await user.click(submit())

    expect(duration()).toHaveAccessibleDescription(message)
  })

  it('shows server errors at their fields and keeps the input', async () => {
    server.use(
      catalogReplies([]),
      creationFindsInvalid([{ field: 'durationMinutes', message: 'Не больше 540 минут' }]),
    )
    const { user } = renderApp('/owner')
    await fillIn(user, { ...doctorVisit, durationMinutes: 555 })

    await user.click(submit())

    expect(await screen.findByText('Не больше 540 минут')).toBeVisible()
    expect(duration()).toHaveAccessibleDescription('Не больше 540 минут')
    expect(id()).toHaveValue('doctor-visit')
  })

  it('shows the general text when the server names no field', async () => {
    server.use(catalogReplies([]), creationFindsInvalid([]))
    const { user } = renderApp('/owner')
    await fillIn(user, doctorVisit)

    await user.click(submit())

    expect(await screen.findByText('Проверьте введённые данные')).toBeVisible()
  })

  it('reports a taken id at the field and rereads the catalog', async () => {
    server.use(catalogReplies([]), creationFindsIdTaken())
    const { user } = renderApp('/owner')
    await screen.findByText('Типов встреч пока нет. Создайте первый')
    await fillIn(user, { ...call, id: 'doctor-visit' })
    server.use(catalogReplies([doctorVisit]))

    await user.click(submit())

    expect(await screen.findByText('Запись к врачу')).toBeVisible()
    expect(id()).toHaveAccessibleDescription(/Тип встречи с таким id уже есть/)
    expect(id()).toHaveValue('doctor-visit')
    expect(name()).toHaveValue('Звонок')
  })

  it.each([
    ['a lost answer', creationNeverAnswers()],
    ['a server error', creationFails()],
  ])('keeps the input and rereads the catalog after %s', async (_, failure) => {
    server.use(catalogReplies([]), failure)
    const { user } = renderApp('/owner')
    await screen.findByText('Типов встреч пока нет. Создайте первый')
    await fillIn(user, doctorVisit)
    server.use(catalogReplies([doctorVisit]))

    await user.click(submit())

    expect(await screen.findByText(LOST_ANSWER)).toBeVisible()
    expect(await screen.findByText('Запись к врачу')).toBeVisible()
    expect(id()).toHaveValue('doctor-visit')
    expect(name()).toHaveValue('Запись к врачу')
  })

  it('cannot be submitted twice while the server is answering', async () => {
    const answer = heldAnswer(() => HttpResponse.json(doctorVisit, { status: 201 }))
    server.use(catalogReplies([]), http.post(EVENT_TYPES_PATH, answer.resolver))
    const { user } = renderApp('/owner')
    await fillIn(user, doctorVisit)

    await user.click(submit())

    expect(submit()).toBeDisabled()
    answer.release()
    expect(await screen.findByText('Тип встречи создан')).toBeVisible()
    expect(submit()).toBeEnabled()
  })

  it('keeps the form available when the catalog fails to load', async () => {
    server.use(catalogFails())
    const { user } = renderApp('/owner')
    expect(await screen.findByText('Не удалось загрузить данные')).toBeVisible()

    server.use(...workingCatalog())
    await fillIn(user, doctorVisit)
    await user.click(submit())

    expect(await screen.findByText('Запись к врачу')).toBeVisible()
    expect(screen.queryByText('Не удалось загрузить данные')).not.toBeInTheDocument()
  })
})
