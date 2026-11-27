import { createContext, useContext, useEffect } from 'react'
import type { Teig } from '@/eiendom/api'

/** Teigene til én eiendom som er lagt til */
export type MapEiendom = { id: string; teiger: Teig[] }

export type MapContent = {
  lagrede: MapEiendom[]
  /** Teiger til et søketreff eller et klikk, ikke nødvendigvis lagt til */
  forhåndsvisning: Teig[]
  /** Kartet flytter seg hit hver gang listen byttes ut */
  utsnitt: Teig[] | null
  /** Id til eiendommen som fremheves */
  fremhevet: string | null
  /** Boksen ved et klikk. Siden fyller elementet, kartet plasserer det. */
  boks: { posisjon: number[]; element: HTMLElement } | null
  /** Klikk når kartet er nært nok til å velge eiendom */
  onKlikk: (koordinat: number[]) => void
  onHover: (id: string | null) => void
}

export const ingenting: MapContent = {
  lagrede: [],
  forhåndsvisning: [],
  utsnitt: null,
  fremhevet: null,
  boks: null,
  onKlikk: () => {},
  onHover: () => {},
}

export const MapContentContext = createContext<(innhold: MapContent) => void>(() => {})

/** Siden bestemmer hva kartet viser. Verdiene må være stabile mellom visninger. */
export function useMapContent(innhold: MapContent) {
  const vis = useContext(MapContentContext)
  const { lagrede, forhåndsvisning, utsnitt, fremhevet, boks, onKlikk, onHover } = innhold
  useEffect(
    () => vis({ lagrede, forhåndsvisning, utsnitt, fremhevet, boks, onKlikk, onHover }),
    [vis, lagrede, forhåndsvisning, utsnitt, fremhevet, boks, onKlikk, onHover],
  )
  useEffect(() => () => vis(ingenting), [vis])
}
