import { type APIRequestContext, expect, type Page } from '@playwright/test'

/**
 * The first free slot that starts tomorrow or later: it cannot start while the scenario is running,
 * whatever the day of the week and the time are now.
 */
export async function firstSlotFromTomorrow(request: APIRequestContext, eventTypeId: string) {
  const response = await request.get(`/api/event-types/${eventTypeId}/slots`)
  expect(response.status()).toBe(200)
  const { days } = (await response.json()) as {
    days: { date: string; slots: { startsAt: string; endsAt: string }[] }[]
  }
  const slot = days.slice(1).flatMap(({ slots }) => slots)[0]
  if (!slot) throw new Error(`No free slots for ${eventTypeId}`)

  const date = slot.startsAt.slice(0, 10)
  return {
    startsAt: slot.startsAt,
    /** 10:00, as on the button. */
    time: slot.startsAt.slice(11, 16),
    /** 10:00–10:30 */
    timeRange: `${slot.startsAt.slice(11, 16)}–${slot.endsAt.slice(11, 16)}`,
    /** четверг, 24 декабря */
    day: new Intl.DateTimeFormat('ru', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(date)),
  }
}

export const dayButton = (page: Page, day: string) =>
  page.getByRole('group', { name: 'День' }).getByRole('button', { name: day, exact: true })

export const slotButtons = (page: Page) => page.getByRole('button', { name: /^\d\d:\d\d$/ })

export const slotButton = (page: Page, time: string) =>
  page.getByRole('button', { name: time, exact: true })

export async function chooseSlot(page: Page, slot: { day: string; time: string }) {
  await dayButton(page, slot.day).click()
  await slotButton(page, slot.time).click()
}
