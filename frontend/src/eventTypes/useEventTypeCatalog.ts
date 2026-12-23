import { eventTypesList } from '../api/generated'
import { useLoaded } from '../loading/useLoaded'

const readCatalog = () => eventTypesList()

export const useEventTypeCatalog = () => useLoaded(readCatalog)
