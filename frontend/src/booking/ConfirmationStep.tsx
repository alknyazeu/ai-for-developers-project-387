import { Alert, Anchor, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'
import type { Booking } from '../api/generated'
import BookedTime from './BookedTime'

/** The only trace of the booking that the guest gets: there are no emails. */
export default function ConfirmationStep({ booking }: { booking: Booking }) {
  return (
    <Stack maw={560} mx="auto" align="flex-start">
      <Title order={1}>Вы записаны</Title>
      <BookedTime {...booking} />
      <Stack gap={4} style={{ overflowWrap: 'anywhere' }}>
        <Text>{booking.guestName}</Text>
        <Text>{booking.guestEmail}</Text>
        {booking.guestTopic && <Text style={{ whiteSpace: 'pre-wrap' }}>{booking.guestTopic}</Text>}
      </Stack>
      <Alert role="note" w="100%">
        Письма не будет: сохраните дату и время
      </Alert>
      <Anchor component={Link} to="/booking">
        Записаться ещё раз
      </Anchor>
    </Stack>
  )
}
