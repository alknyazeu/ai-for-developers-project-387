import { Alert, Anchor, Button, Stack, Text, Textarea, TextInput, Title } from '@mantine/core'
import { type SubmitEvent, useState } from 'react'
import { type Booking, bookingsCreate, type GuestDetails } from '../api/generated'
import { type FieldErrors, useFields } from '../forms/useFields'
import BookedTime from './BookedTime'
import EventTypeNotFound from './EventTypeNotFound'
import UnderCatalogLink from './UnderCatalogLink'
import type { ChosenSlot } from './useBookingSteps'

type GuestStepProps = {
  slot: ChosenSlot
  /** What the guest has typed before going to another time. */
  initialGuest: GuestDetails
  onGuestChange: (guest: GuestDetails) => void
  onOtherTime: () => void
  /** This and `onBooked` may be called after the guest has left the form without waiting. */
  onConflict: (text: string) => void
  onBooked: (booking: Booking) => void
}

const LOST_ANSWER =
  'Не удалось получить ответ. Нажмите „Записаться“ ещё раз: второй записи не появится'

/** Simple checks that need no request. The server repeats them with the same texts. */
function checkGuest({ guestName, guestEmail, guestTopic }: GuestDetails) {
  const errors: FieldErrors<GuestDetails> = {}
  const name = guestName.trim()
  if (name.length === 0 || name.length > 100) {
    errors.guestName = 'Введите имя: одна строка, не больше 100 символов'
  }
  const email = guestEmail.trim()
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.guestEmail = 'Введите email вида name@example.com, не больше 254 символов'
  }
  if ((guestTopic ?? '').trim().length > 500) {
    errors.guestTopic = 'Не больше 500 символов'
  }
  return errors
}

export default function GuestStep({
  slot,
  initialGuest,
  onGuestChange,
  onOtherTime,
  onConflict,
  onBooked,
}: GuestStepProps) {
  const form = useFields(initialGuest, checkGuest)
  const [failure, setFailure] = useState<string>()
  const [eventTypeGone, setEventTypeGone] = useState(false)
  const [sending, setSending] = useState(false)

  function edit(change: Partial<GuestDetails>) {
    form.edit(change)
    onGuestChange({ ...form.fields, ...change })
  }

  async function book() {
    const { data, error } = await bookingsCreate({
      body: { eventTypeId: slot.eventType.id, startsAt: slot.startsAt, ...form.fields },
    })
    if (data) {
      onBooked(data)
      return
    }
    switch (error?.code) {
      case 'validation-failed':
        setFailure(form.showProblem(error))
        return
      case 'slot-taken':
      case 'slot-started':
        onConflict(error.detail)
        return
      case 'event-type-not-found':
        setEventTypeGone(true)
        return
      default:
        // It is unknown whether the booking exists; an exact repeat is safe.
        setFailure(LOST_ANSWER)
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    setFailure(undefined)
    if (!form.validate()) return

    setSending(true)
    await book()
    setSending(false)
  }

  if (eventTypeGone) {
    return (
      <UnderCatalogLink>
        <EventTypeNotFound />
      </UnderCatalogLink>
    )
  }
  return (
    <Stack maw={420} mx="auto">
      <Anchor component="button" type="button" ta="left" onClick={onOtherTime}>
        Другое время
      </Anchor>
      <Title order={1}>Ваши данные</Title>
      <BookedTime {...slot} />
      <form noValidate onSubmit={submit}>
        <Stack>
          <TextInput
            label="Имя"
            required
            autoComplete="name"
            value={form.fields.guestName}
            error={form.errors.guestName}
            onChange={(event) => edit({ guestName: event.currentTarget.value })}
          />
          <TextInput
            label="Email"
            type="email"
            required
            autoComplete="email"
            value={form.fields.guestEmail}
            error={form.errors.guestEmail}
            onChange={(event) => edit({ guestEmail: event.currentTarget.value })}
          />
          <Textarea
            label="Тема"
            autosize
            minRows={2}
            value={form.fields.guestTopic ?? ''}
            error={form.errors.guestTopic}
            onChange={(event) => edit({ guestTopic: event.currentTarget.value })}
          />
          {failure && (
            <Alert role="alert" color="red">
              {failure}
            </Alert>
          )}
          <Text size="sm" c="dimmed">
            Запись нельзя отменить или перенести, проверьте время и email
          </Text>
          <Button type="submit" loading={sending}>
            Записаться
          </Button>
        </Stack>
      </form>
    </Stack>
  )
}
