import { Alert, Button, Loader, Stack } from '@mantine/core'
import { type ReactNode, useEffect, useState } from 'react'
import type { Loaded } from './useLoaded'

type LoadedContentProps<T> = {
  loaded: Loaded<T>
  onRetry: () => void
  children: (data: T) => ReactNode
}

/** Shows one of three states of a read request: loading, failure with a retry button, or data. */
export default function LoadedContent<T>({ loaded, onRetry, children }: LoadedContentProps<T>) {
  if (loaded.status === 'loading') return <DelayedLoader />
  if (loaded.status === 'failed') {
    return (
      <Alert color="red" title="Не удалось загрузить данные">
        <Stack align="flex-start">
          <Button variant="default" size="xs" onClick={onRetry}>
            Повторить
          </Button>
        </Stack>
      </Alert>
    )
  }
  return children(loaded.data)
}

const LOADER_DELAY_MS = 300

/** Does not flash when the answer comes quickly. */
function DelayedLoader() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), LOADER_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])

  return visible ? <Loader role="status" aria-label="Загрузка" /> : null
}
