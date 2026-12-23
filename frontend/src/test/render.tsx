import { MantineProvider } from '@mantine/core'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter, MemoryRouter } from 'react-router'
import App from '../App'

export function renderApp(path = '/') {
  const user = userEvent.setup()
  const result = render(
    <MantineProvider>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </MantineProvider>,
  )
  return { user, ...result }
}

/** Uses the real history of the tab, so that the page can be reloaded and the user can go back. */
export function renderInTab(path: string) {
  window.history.pushState(null, '', path)
  const user = userEvent.setup()
  const app = (
    <MantineProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </MantineProvider>
  )
  let { unmount } = render(app)
  return {
    user,
    /** Everything in memory is lost, only the address and the history state remain. */
    reload() {
      unmount()
      unmount = render(app).unmount
    },
  }
}
