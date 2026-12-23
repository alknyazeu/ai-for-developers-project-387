import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

export const nameField = () => screen.getByRole('textbox', { name: 'Имя' })
export const emailField = () => screen.getByRole('textbox', { name: 'Email' })
export const topicField = () => screen.getByRole('textbox', { name: 'Тема' })
export const submitButton = () => screen.getByRole('button', { name: 'Записаться' })

export async function chooseSlot(user: UserEvent, time = '10:00') {
  await user.click(await screen.findByRole('button', { name: time }))
}

export async function introduce(user: UserEvent, topic?: string) {
  await user.type(nameField(), 'Анна Иванова')
  await user.type(emailField(), 'anna@example.com')
  if (topic !== undefined) await user.type(topicField(), topic)
}
