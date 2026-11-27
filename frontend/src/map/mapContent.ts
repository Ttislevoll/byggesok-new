import { createContext, useContext, useEffect } from 'react'
import type { Teig } from '@/eiendom/api'

export type MapContent = {
  /** Teiger lagret i prosjektet */
  lagrede: Teig[]
  /** Teiger til et treff som ikke er lagret */
  forhåndsvisning: Teig[]
  /** Kartet flytter seg hit hver gang listen byttes ut */
  utsnitt: Teig[] | null
}

export const ingenting: MapContent = { lagrede: [], forhåndsvisning: [], utsnitt: null }

export const MapContentContext = createContext<(innhold: MapContent) => void>(() => {})

/** Siden bestemmer hva kartet viser. Listene må være stabile mellom visninger. */
export function useMapContent(lagrede: Teig[], forhåndsvisning: Teig[], utsnitt: Teig[] | null) {
  const vis = useContext(MapContentContext)
  useEffect(() => vis({ lagrede, forhåndsvisning, utsnitt }), [vis, lagrede, forhåndsvisning, utsnitt])
  useEffect(() => () => vis(ingenting), [vis])
}
