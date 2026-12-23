import { useState } from 'react'
import { type ChosenSlot, useBookingSteps } from './useBookingSteps'
import ConfirmationStep from './ConfirmationStep'
import type { GuestDetails } from '../api/generated'
import GuestStep from './GuestStep'
import { localDate } from './ownerTime'
import SlotStep from './SlotStep'

const NO_GUEST: GuestDetails = { guestName: '', guestEmail: '', guestTopic: '' }

/**
 * Leads from the slots of one event type through the details of the guest to the confirmation.
 *
 * Remembers what must survive the way between the steps. It is kept in memory only, so leaving for
 * the catalog or a reload forgets it: the name and email are personal data.
 */
export default function EventTypeBooking({ eventTypeId }: { eventTypeId: string }) {
  const steps = useBookingSteps()
  const { chosenSlot, booking } = steps
  const [guest, setGuest] = useState(NO_GUEST)
  // After a reload of a later step the day is known from its slot.
  const [selectedDate, setSelectedDate] = useState(() => {
    const slot = chosenSlot ?? booking
    return slot && localDate(slot.startsAt)
  })
  const [conflict, setConflict] = useState<string>()
  const [slotsVersion, setSlotsVersion] = useState(0)

  // A slot may be opened by a click or by "Forward" in the browser. Either way its day is the one to
  // return to, and the previous conflict is over.
  const [previousSlot, setPreviousSlot] = useState(chosenSlot)
  if (chosenSlot !== previousSlot) {
    setPreviousSlot(chosenSlot)
    if (chosenSlot) {
      setSelectedDate(localDate(chosenSlot.startsAt))
      setConflict(undefined)
    }
  }

  function showConflict(slot: ChosenSlot, text: string) {
    const place = steps.whereabouts(slot)
    if (place === 'elsewhere') return
    setConflict(text)
    if (place === 'form') steps.backToSlots()
    // The slots on the screen were read before the conflict.
    else setSlotsVersion((version) => version + 1)
  }

  if (booking) return <ConfirmationStep booking={booking} />

  if (chosenSlot) {
    return (
      <GuestStep
        slot={chosenSlot}
        initialGuest={guest}
        onGuestChange={setGuest}
        onOtherTime={steps.backToSlots}
        onConflict={(text) => showConflict(chosenSlot, text)}
        onBooked={(created) => {
          setGuest(NO_GUEST)
          steps.toConfirmation(created)
        }}
      />
    )
  }

  return (
    <SlotStep
      key={slotsVersion}
      eventTypeId={eventTypeId}
      conflict={conflict}
      selectedDate={selectedDate}
      onSelectDate={setSelectedDate}
      onChoose={steps.toGuestDetails}
    />
  )
}
