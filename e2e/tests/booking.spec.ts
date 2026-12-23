import { expect, test } from '@playwright/test'
import { createEventType } from './eventTypes.ts'
import { emailField, introduce, nameField, submit } from './guestForm.ts'
import { chooseSlot, dayButton, firstSlotFromTomorrow, slotButton, slotButtons } from './slots.ts'

test('a guest books an event type of the owner, and the owner sees the booking', async ({
  page,
  request,
}) => {
  await createEventType(request, { id: 'main-call', name: 'Долгий звонок', durationMinutes: 60 })

  await test.step('the owner creates an event type', async () => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Я владелец' }).click()
    await page.getByRole('textbox', { name: 'id' }).fill('main-visit')
    await page.getByRole('textbox', { name: 'Название' }).fill('Запись к врачу')
    await page.getByRole('textbox', { name: 'Описание' }).fill('Онлайн-консультация')
    await page.getByRole('button', { name: 'Создать' }).click()
    await expect(page.getByText('Тип встречи создан')).toBeVisible()
    await expect(page.getByText('/booking/main-visit', { exact: true })).toBeVisible()
  })

  const slot = await firstSlotFromTomorrow(request, 'main-visit')
  const confirmed = page.getByRole('heading', { name: 'Вы записаны' })

  await test.step('the guest books a slot', async () => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Записаться' }).click()
    await page.getByRole('link', { name: /Запись к врачу/ }).click()
    await chooseSlot(page, slot)
    await introduce(page, {
      name: 'Анна Иванова',
      email: 'anna@example.com',
      topic: 'Обсудить проект',
    })
    await submit(page)
    await expect(confirmed).toBeVisible()
    await expect(page.getByText('Обсудить проект')).toBeVisible()
  })

  await test.step('the confirmation survives a reload', async () => {
    await page.reload()
    await expect(confirmed).toBeVisible()
    await expect(page.getByText(`${slot.day}, ${slot.timeRange}`)).toBeVisible()
    await expect(page.getByText('anna@example.com')).toBeVisible()
    await expect(page.getByText('Обсудить проект')).toBeVisible()
  })

  await test.step('the time is taken for the other event type too', async () => {
    await page.goto('/booking/main-call')
    await dayButton(page, slot.day).click()
    await expect(slotButtons(page)).not.toHaveCount(0)
    await expect(slotButton(page, slot.time)).toHaveCount(0)
  })

  await test.step('the owner sees the booking', async () => {
    await page.goto('/owner')
    const booking = page
      .getByRole('region', { name: 'Предстоящие записи' })
      .getByRole('list', { name: new RegExp(slot.day, 'i') })
      .getByRole('listitem')
      .filter({ hasText: 'anna@example.com' })
    await expect(booking).toHaveCount(1)
    await expect(booking).toContainText(slot.timeRange)
    await expect(booking).toContainText('Запись к врачу')
    await expect(booking).toContainText('Анна Иванова')
    await expect(booking).toContainText('Обсудить проект')
  })
})

test('a guest whose slot has just been taken books another one', async ({ page, request }) => {
  await createEventType(request, { id: 'conflict-call', name: 'Звонок', durationMinutes: 30 })
  const slot = await firstSlotFromTomorrow(request, 'conflict-call')

  await page.goto('/booking/conflict-call')
  await chooseSlot(page, slot)
  await introduce(page, { name: 'Борис', email: 'boris@example.com' })

  const rival = await request.post('/api/bookings', {
    data: {
      eventTypeId: 'conflict-call',
      startsAt: slot.startsAt,
      guestName: 'Вера',
      guestEmail: 'vera@example.com',
    },
  })
  expect(rival.status()).toBe(201)
  await submit(page)

  await expect(page.getByText('Это время только что заняли. Выберите другое')).toBeVisible()
  await expect(dayButton(page, slot.day)).toHaveAttribute('aria-pressed', 'true')
  await expect(slotButtons(page)).not.toHaveCount(0)
  await expect(slotButton(page, slot.time)).toHaveCount(0)

  await slotButtons(page).first().click()
  await expect(nameField(page)).toHaveValue('Борис')
  await expect(emailField(page)).toHaveValue('boris@example.com')
  await submit(page)
  await expect(page.getByRole('heading', { name: 'Вы записаны' })).toBeVisible()
})
