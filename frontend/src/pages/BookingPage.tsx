import { useParams } from 'react-router'
import CatalogStep from '../booking/CatalogStep'
import EventTypeBooking from '../booking/EventTypeBooking'

/** One page with two addresses: `/booking` and `/booking/:eventTypeId`. */
export default function BookingPage() {
  const { eventTypeId } = useParams()

  if (eventTypeId === undefined) return <CatalogStep />
  return <EventTypeBooking key={eventTypeId} eventTypeId={eventTypeId} />
}
