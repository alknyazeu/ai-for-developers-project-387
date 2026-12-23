import type { Page } from '@playwright/test'

export const nameField = (page: Page) => page.getByRole('textbox', { name: 'Имя' })
export const emailField = (page: Page) => page.getByRole('textbox', { name: 'Email' })

export async function introduce(page: Page, guest: { name: string; email: string }) {
  await nameField(page).fill(guest.name)
  await emailField(page).fill(guest.email)
}

export const submit = (page: Page) => page.getByRole('button', { name: 'Записаться' }).click()
