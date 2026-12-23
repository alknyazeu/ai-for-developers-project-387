import { useCallback, useEffect, useState } from 'react'

export type Loaded<T, E = unknown> =
  | { status: 'loading' }
  /** `error` has the type from the contract only if the server answered: check its `code`. */
  | { status: 'failed'; error?: E }
  | { status: 'ready'; data: T }

/**
 * Reads data when the component appears and again on `reload`. Data that is already on the screen
 * stays there until the new answer comes.
 *
 * `read` must keep its identity between renders: a new function means a new request.
 */
export function useLoaded<T, E>(read: () => Promise<{ data?: T; error?: E }>) {
  const [loaded, setLoaded] = useState<Loaded<T, E>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let outdated = false
    // The generated client does not reject: without `data` the request has failed.
    void read().then(({ data, error }) => {
      if (outdated) return
      setLoaded(data === undefined ? { status: 'failed', error } : { status: 'ready', data })
    })
    return () => {
      outdated = true
    }
  }, [read, attempt])

  const reload = useCallback(() => {
    setLoaded((current) => (current.status === 'ready' ? current : { status: 'loading' }))
    setAttempt((current) => current + 1)
  }, [])

  return { loaded, reload }
}
