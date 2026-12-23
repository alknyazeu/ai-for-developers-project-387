import { Button, Group, Stack, Text } from '@mantine/core'
import { useId } from 'react'
import type { Slot } from '../api/generated'
import { isBeforeNoon, localTime } from './ownerTime'

type SlotListProps = { slots: Slot[]; onChoose: (slot: Slot) => void }

/** Slots of one day as buttons with their start time. */
export default function SlotList({ slots, onChoose }: SlotListProps) {
  return (
    <>
      <PartOfDay
        title="До полудня"
        slots={slots.filter((slot) => isBeforeNoon(slot.startsAt))}
        onChoose={onChoose}
      />
      <PartOfDay
        title="После полудня"
        slots={slots.filter((slot) => !isBeforeNoon(slot.startsAt))}
        onChoose={onChoose}
      />
    </>
  )
}

function PartOfDay({ title, slots, onChoose }: SlotListProps & { title: string }) {
  const titleId = useId()
  if (slots.length === 0) return null

  return (
    <Stack gap="xs" role="group" aria-labelledby={titleId}>
      <Text id={titleId} size="sm" c="dimmed">
        {title}
      </Text>
      <Group gap="xs">
        {slots.map((slot) => (
          <Button key={slot.startsAt} variant="default" onClick={() => onChoose(slot)}>
            {localTime(slot.startsAt)}
          </Button>
        ))}
      </Group>
    </Stack>
  )
}
