import { Stack, Text, Title } from '@mantine/core'
import type { EventTypeSlots } from '../api/generated'
import DayPicker from './DayPicker'
import { timeZoneLabel } from './ownerTime'
import SlotList from './SlotList'
import type { ChosenSlot } from './useBookingSteps'

export type SlotChoice = {
  /** Without it, or if it has left the booking window, the first day with slots is selected. */
  selectedDate?: string
  onSelectDate: (date: string) => void
  onChoose: (slot: ChosenSlot) => void
}

/** The event type, the days of the booking window and the free slots of the selected day. */
export default function SlotPicker({
  slots: { eventType, timeZone, days },
  selectedDate,
  onSelectDate,
  onChoose,
}: SlotChoice & { slots: EventTypeSlots }) {
  const firstDay = days.find(({ slots }) => slots.length > 0)
  // A selected day stays open even if its last slot is gone.
  const day = firstDay && (days.find(({ date }) => date === selectedDate) ?? firstDay)
  const firstSlot = day?.slots[0]

  return (
    <>
      <Stack gap={4}>
        <Title order={1} style={{ overflowWrap: 'anywhere' }}>
          {eventType.name}
        </Title>
        {/* Durations are multiples of 15, so the plural form is always the same. */}
        <Text c="dimmed">{eventType.durationMinutes} минут</Text>
      </Stack>
      {eventType.description && (
        <Text style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
          {eventType.description}
        </Text>
      )}
      {day ? (
        <>
          <DayPicker days={days} selected={day.date} onSelect={onSelectDate} />
          {firstSlot ? (
            <>
              <Text size="sm">{timeZoneLabel(timeZone, firstSlot.startsAt)}</Text>
              <SlotList
                slots={day.slots}
                onChoose={(slot) => onChoose({ ...slot, eventType, timeZone })}
              />
            </>
          ) : (
            <Text>На этот день свободного времени нет</Text>
          )}
        </>
      ) : (
        <Text>На ближайшие 14 дней свободного времени нет</Text>
      )}
    </>
  )
}
