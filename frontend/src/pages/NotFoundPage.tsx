import { Anchor, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <Stack gap="md" align="flex-start">
      <Title order={1}>Страница не найдена</Title>
      <Text c="dimmed">Такого адреса нет.</Text>
      <Anchor component={Link} to="/">
        На главную
      </Anchor>
    </Stack>
  )
}
