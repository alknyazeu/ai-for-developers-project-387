import { type APIRequestContext, expect } from '@playwright/test'

export async function createEventType(
  request: APIRequestContext,
  eventType: { id: string; name: string; durationMinutes: number },
) {
  const response = await request.post('/api/event-types', { data: eventType })
  expect(response.status()).toBe(201)
}
