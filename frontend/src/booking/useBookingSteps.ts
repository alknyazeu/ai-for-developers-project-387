import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Booking, EventType, Slot } from '../api/generated'

export type ChosenSlot = Slot & { eventType: EventType; timeZone: string }

/**
 * The steps after choosing a slot have no address of their own. They live in the history state of
 * the tab: it survives a reload, but another tab or device cannot open them.
 */
type StepState = { chosenSlot: ChosenSlot } | { booking: Booking } | null

export function useBookingSteps() {
  const state = useLocation().state as StepState
  const navigate = useNavigate()
  const chosenSlot = state && 'chosenSlot' in state ? state.chosenSlot : undefined
  const booking = state && 'booking' in state ? state.booking : undefined

  // Answers of the server may come when another step is already open, so they look at the current
  // step here and not at the one that was rendered when the request was sent.
  const current = useRef<{ chosenSlot?: ChosenSlot; booking?: Booking }>({})
  const goingBack = useRef(false)
  useEffect(() => {
    current.current = { chosenSlot, booking }
    goingBack.current = false
    return () => {
      current.current = {}
    }
  }, [chosenSlot, booking])

  return {
    chosenSlot,
    booking,

    toGuestDetails: (slot: ChosenSlot) =>
      void navigate('.', { state: { chosenSlot: slot } satisfies StepState }),

    /**
     * The same as "Back" in the browser: the form is always opened from the slots. The browser goes
     * back asynchronously, so a second call must not take the guest one more step back.
     */
    backToSlots() {
      if (goingBack.current) return
      goingBack.current = true
      void navigate(-1)
    },

    /**
     * Where the guest is when the answer about a slot comes: still on its form, on the slots, or on
     * a step that has nothing to do with this slot any more.
     */
    whereabouts(slot: ChosenSlot): 'form' | 'slots' | 'elsewhere' {
      const step = current.current
      if (step.chosenSlot?.startsAt === slot.startsAt) return 'form'
      return step.chosenSlot || step.booking ? 'elsewhere' : 'slots'
    },

    /**
     * Takes the place of the open form, so that "Back" does not lead to it. If the guest has left
     * the form, there is nothing to replace, but the confirmation is still shown: it is the only
     * trace of the booking.
     */
    toConfirmation: (created: Booking) =>
      void navigate(`/booking/${created.eventType.id}`, {
        state: { booking: created } satisfies StepState,
        replace: current.current.chosenSlot !== undefined,
      }),
  }
}
