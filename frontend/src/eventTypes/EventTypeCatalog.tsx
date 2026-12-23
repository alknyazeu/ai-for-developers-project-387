import { Card, Group, Stack, Text } from '@mantine/core'
import { Link } from 'react-router'
import type { EventType } from '../api/generated'

type EventTypeCatalogProps = {
  eventTypes: EventType[]
  /** Shown when there are no event types. */
  emptyText: string
  /** Guests open an event type; the owner sees its address to send it to guests. */
  audience: 'guest' | 'owner'
}

export default function EventTypeCatalog({
  eventTypes,
  emptyText,
  audience,
}: EventTypeCatalogProps) {
  if (eventTypes.length === 0) return <Text>{emptyText}</Text>

  return (
    <Stack component="ul" gap="sm" m={0} p={0} style={{ listStyle: 'none' }}>
      {eventTypes.map((eventType) => (
        <li key={eventType.id}>
          {audience === 'guest' ? (
            <Card withBorder component={Link} to={`/booking/${eventType.id}`} c="inherit" td="none">
              <Summary eventType={eventType} />
            </Card>
          ) : (
            <Card withBorder>
              <Summary eventType={eventType} />
              <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
                /booking/{eventType.id}
              </Text>
            </Card>
          )}
        </li>
      ))}
    </Stack>
  )
}

function Summary({ eventType }: { eventType: EventType }) {
  const { name, description, durationMinutes } = eventType
  return (
    <>
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <Text fw={600} miw={0} style={{ overflowWrap: 'anywhere' }}>
          {name}
        </Text>
        <Text c="dimmed" style={{ whiteSpace: 'nowrap' }}>
          {durationMinutes} мин
        </Text>
      </Group>
      {description && (
        <Text size="sm" c="dimmed" lineClamp={2} style={{ overflowWrap: 'anywhere' }}>
          {description}
        </Text>
      )}
    </>
  )
}
