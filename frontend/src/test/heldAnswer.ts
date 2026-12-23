/** A server that keeps the request waiting until the test lets the answer go. */
export function heldAnswer<Answer>(reply: () => Answer) {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  return {
    /** For an MSW handler. */
    async resolver() {
      await released
      return reply()
    },
    release,
  }
}
