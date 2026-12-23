import { Stack, Title } from '@mantine/core'
import { type ReactNode, useId } from 'react'
import EventTypeForm from '../eventTypes/EventTypeForm'
import EventTypeCatalog from '../eventTypes/EventTypeCatalog'
import { useEventTypeCatalog } from '../eventTypes/useEventTypeCatalog'
import LoadedContent from '../loading/LoadedContent'
import UpcomingBookings from '../upcomingBookings/UpcomingBookings'

export default function OwnerPage() {
  const { loaded, reload } = useEventTypeCatalog()

  return (
    <Stack gap="xl">
      <Title order={1}>Страница владельца</Title>
      <Section title="Предстоящие записи">
        <UpcomingBookings />
      </Section>
      <Section title="Каталог типов встреч">
        <LoadedContent loaded={loaded} onRetry={reload}>
          {(eventTypes) => (
            <EventTypeCatalog
              eventTypes={eventTypes}
              emptyText="Типов встреч пока нет. Создайте первый"
              audience="owner"
            />
          )}
        </LoadedContent>
      </Section>
      <Section title="Новый тип встречи">
        <EventTypeForm onCatalogOutdated={reload} />
      </Section>
    </Stack>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId()
  return (
    <Stack component="section" aria-labelledby={titleId}>
      <Title order={2} id={titleId}>
        {title}
      </Title>
      {children}
    </Stack>
  )
}
