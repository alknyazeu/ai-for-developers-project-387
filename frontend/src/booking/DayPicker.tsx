import { SimpleGrid, Text, UnstyledButton } from '@mantine/core'
import type { DaySlots } from '../api/generated'
import { dayAndMonth, longDate, shortWeekday } from './ownerTime'

type DayPickerProps = {
  days: DaySlots[]
  selected: string
  onSelect: (date: string) => void
}

/** The booking window as two weeks of tiles. Days without slots cannot be selected. */
export default function DayPicker({ days, selected, onSelect }: DayPickerProps) {
  return (
    <SimpleGrid cols={7} spacing={6} role="group" aria-label="День">
      {days.map(({ date, slots }) => {
        const active = date === selected
        const empty = slots.length === 0
        return (
          <UnstyledButton
            key={date}
            aria-label={longDate(date)}
            aria-pressed={active}
            disabled={empty}
            onClick={() => onSelect(date)}
            py="xs"
            ta="center"
            bg={active ? 'blue' : empty ? 'gray.1' : 'blue.0'}
            c={active ? 'white' : empty ? 'gray.6' : undefined}
            style={{ borderRadius: 8, cursor: empty ? 'default' : 'pointer' }}
          >
            <Text size="xs">{shortWeekday(date)}</Text>
            <Text size="sm" fw={600}>
              {dayAndMonth(date)}
            </Text>
          </UnstyledButton>
        )
      })}
    </SimpleGrid>
  )
}
