import { Anchor, Button, List, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

const steps = [
  'Выберите тип встречи: например, «Консультация, 30 минут».',
  'Выберите день и свободное время в ближайшие две недели.',
  'Укажите имя и email и подтвердите запись.',
]

export default function HomePage() {
  return (
    <Stack gap="xl">
      <Stack gap="md" align="flex-start">
        <Title order={1}>Запишитесь на звонок за минуту</Title>
        <Text size="lg" c="dimmed">
          Выберите подходящий тип встречи и свободное время в календаре. Регистрация не нужна.
        </Text>
        <Button component={Link} to="/booking" size="lg">
          Записаться
        </Button>
      </Stack>

      <Stack gap="sm">
        <Title order={2}>Как это работает</Title>
        <List type="ordered" spacing="xs">
          {steps.map((step) => (
            <List.Item key={step}>{step}</List.Item>
          ))}
        </List>
      </Stack>

      <Anchor component={Link} to="/owner" size="sm" c="dimmed">
        Я владелец
      </Anchor>
    </Stack>
  )
}
