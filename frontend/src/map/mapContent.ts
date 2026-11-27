import { createContext, useContext, useEffect, type Dispatch, type SetStateAction } from 'react'
import type { Geometri, Geometritype } from '@/drawing/api'
import type { Teig } from '@/eiendom/api'
import type { MapTiltaksdel } from './drawingSetup'

/** Teigene til én eiendom som er lagt til */
export type MapEiendom = { id: string; teiger: Teig[] }

export type MapContent = {
  lagrede: MapEiendom[]
  /** Teiger til et søketreff eller et klikk, ikke nødvendigvis lagt til */
  forhåndsvisning: Teig[]
  /** Kartet flytter seg hit hver gang listen byttes ut */
  utsnitt: Teig[] | null
  /** Punktene kartet skal vise når et prosjekt åpnes */
  startutsnitt: number[][] | null
  /** Id til eiendommen som fremheves */
  fremhevet: string | null
  /** Boksen ved et klikk. Siden fyller elementet, kartet plasserer det. */
  boks: { posisjon: number[]; element: HTMLElement } | null
  /** Klikk når kartet er nært nok til å velge eiendom */
  onKlikk: (koordinat: number[]) => void
  onHover: (id: string | null) => void
  tiltaksdeler: MapTiltaksdel[]
  valgtTiltaksdel: string | null
  /** Det som tegnes nå */
  verktøy: Geometritype | null
  tegnefeil: string | null
  /** Uten den vises ingen verktøylinje */
  onVerktøy: ((verktøy: Geometritype | null) => void) | null
  onPåbegynt: (påbegynt: boolean) => void
  onTegnet: (geometri: Geometri) => void
  onVelgTiltaksdel: (id: string) => void
}

export const ingenting: MapContent = {
  lagrede: [],
  forhåndsvisning: [],
  utsnitt: null,
  startutsnitt: null,
  fremhevet: null,
  boks: null,
  onKlikk: () => {},
  onHover: () => {},
  tiltaksdeler: [],
  valgtTiltaksdel: null,
  verktøy: null,
  tegnefeil: null,
  onVerktøy: null,
  onPåbegynt: () => {},
  onTegnet: () => {},
  onVelgTiltaksdel: () => {},
}

export const MapContentContext = createContext<Dispatch<SetStateAction<MapContent>>>(() => {})

/** Elementet i høyre kolonne, som siden kan fylle */
export const RightColumnContext = createContext<HTMLElement | null>(null)

/**
 * Siden bestemmer hva kartet viser. Flere kan bidra, med hver sine felter.
 * `bidrag` må være stabilt mellom visninger (useMemo).
 */
export function useMapContent(bidrag: Partial<MapContent>) {
  const vis = useContext(MapContentContext)
  useEffect(() => {
    vis((forrige) => ({ ...forrige, ...bidrag }))
    const nullstilt = Object.fromEntries(Object.keys(bidrag).map((felt) => [felt, ingenting[felt as keyof MapContent]]))
    return () => vis((forrige) => ({ ...forrige, ...nullstilt }))
  }, [vis, bidrag])
}
