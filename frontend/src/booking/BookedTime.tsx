import { Stack, Text } from '@mantine/core'
import type { ChosenSlot } from './useBookingSteps'
import { localDate, longDate, timeRange, timeZoneLabel } from './ownerTime'

/** What and when: the same on the form and on the confirmation. */
export default function BookedTime({ eventType, startsAt, endsAt, timeZone }: ChosenSlot) {
  return (
    <Stack gap={4}>
      <Text size="lg" fw={600}>
        {`${longDate(localDate(startsAt))}, ${timeRange(startsAt, endsAt)}`}
      </Text>
      <Text size="sm" c="dimmed">
        {timeZoneLabel(timeZone, startsAt)}
      </Text>
      <Text style={{ overflowWrap: 'anywhere' }}>
        {`${eventType.name}, ${eventType.durationMinutes} минут`}
      </Text>
    </Stack>
  )
}
