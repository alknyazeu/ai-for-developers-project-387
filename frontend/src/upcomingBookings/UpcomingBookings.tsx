import { Card, Group, Stack, Text, Title } from '@mantine/core'
import { useId } from 'react'
import { bookingsUpcoming, type UpcomingBooking } from '../api/generated'
import { localDate, longDate, timeRange } from '../booking/ownerTime'
import LoadedContent from '../loading/LoadedContent'
import { useLoaded } from '../loading/useLoaded'

const readUpcoming = () => bookingsUpcoming()

/** The server decides which bookings are upcoming and sorts them, here they are only grouped. */
export default function UpcomingBookings() {
  const { loaded, reload } = useLoaded(readUpcoming)

  return (
    <LoadedContent loaded={loaded} onRetry={reload}>
      {({ timeZone, bookings }) =>
        bookings.length === 0 ? (
          <Text>Предстоящих записей нет</Text>
        ) : (
          <>
            <Text size="sm" c="dimmed">
              {timeZone}
            </Text>
            {byDay(bookings).map(([date, sameDay]) => (
              <Day key={date} date={date} bookings={sameDay} />
            ))}
          </>
        )
      }
    </LoadedContent>
  )
}

/** Dates in the order of the bookings, each with its bookings. */
function byDay(bookings: UpcomingBooking[]) {
  const days = new Map<string, UpcomingBooking[]>()
  for (const booking of bookings) {
    const date = localDate(booking.startsAt)
    days.set(date, [...(days.get(date) ?? []), booking])
  }
  return [...days]
}

function Day({ date, bookings }: { date: string; bookings: UpcomingBooking[] }) {
  const titleId = useId()
  const title = longDate(date)

  return (
    <Stack gap="xs">
      <Title order={3} size="h4" id={titleId}>
        {title.charAt(0).toUpperCase() + title.slice(1)}
      </Title>
      <Stack
        component="ul"
        aria-labelledby={titleId}
        gap="xs"
        m={0}
        p={0}
        style={{ listStyle: 'none' }}
      >
        {bookings.map((booking) => (
          <li key={booking.startsAt}>
            <BookingCard booking={booking} />
          </li>
        ))}
      </Stack>
    </Stack>
  )
}

function BookingCard({ booking }: { booking: UpcomingBooking }) {
  const { eventType, startsAt, endsAt, guestName, guestEmail, guestTopic } = booking
  return (
    <Card withBorder>
      <Group align="flex-start" wrap="nowrap">
        <Text fw={600} style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
          {timeRange(startsAt, endsAt)}
        </Text>
        <Stack gap={2} miw={0} style={{ overflowWrap: 'anywhere' }}>
          <Text>{eventType.name}</Text>
          <Text size="sm">{guestName}</Text>
          <Text size="sm">{guestEmail}</Text>
          {guestTopic && (
            <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
              {guestTopic}
            </Text>
          )}
        </Stack>
      </Group>
    </Card>
  )
}
