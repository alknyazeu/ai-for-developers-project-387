import { Anchor, AppShell, Container, Group } from '@mantine/core'
import { Link, Route, Routes } from 'react-router'
import BookingPage from './pages/BookingPage'
import HomePage from './pages/HomePage'
import NotFoundPage from './pages/NotFoundPage'
import OwnerPage from './pages/OwnerPage'

export default function App() {
  return (
    <AppShell header={{ height: 60 }} padding="md">
      <AppShell.Header>
        <Container size="md" h="100%">
          <Group h="100%">
            <Anchor component={Link} to="/" fw={700} size="lg" underline="never" c="inherit">
              Календарь звонков
            </Anchor>
          </Group>
        </Container>
      </AppShell.Header>
      <AppShell.Main>
        <Container size="md" py="xl">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/booking" element={<BookingPage />} />
            <Route path="/booking/:eventTypeId" element={<BookingPage />} />
            <Route path="/owner" element={<OwnerPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Container>
      </AppShell.Main>
    </AppShell>
  )
}
