import { createContext, useContext, useEffect, type Dispatch, type SetStateAction } from 'react'
import type { Geometri, Geometritype, Redigering } from '@/drawing/api'
import type { Måletype } from '@/drawing/measure'
import type { Teig } from '@/eiendom/api'
import { planslag, type Planslag } from '@/plans/kinds'
import type { MapTiltaksdel } from './drawingSetup'
import type { Kartutsnitt } from './mapSetup'

/** Teigene til én eiendom som er lagt til */
export type MapEiendom = { id: string; teiger: Teig[] }

/** Lagene som kan slås av og på. Forhåndsvisning og fremheving vises uansett. */
export type Kartlag = Planslag | 'eiendomsgrenser' | 'eiendommer' | 'tiltaksdeler'

export type Synlighet = Record<Kartlag, boolean>

/** Lagene kartet kan mangle bilder til. Bakgrunnskartet kan ikke slås av. */
export const feillag = [...planslag, 'eiendomsgrenser', 'bakgrunnskart'] as const
export type Feillag = (typeof feillag)[number]

/** Lagene der kartbildene uteble */
export type Kartfeil = Partial<Record<Feillag, boolean>>

export type MapContent = {
  synlige: Synlighet
  /** Kartet melder fra når bildene til et lag uteblir, og når de kommer igjen */
  onKartfeil: (lag: Feillag, feilet: boolean) => void
  /** Kartet melder fra om hva det viser, med en gang og når det har flyttet seg */
  onKartutsnitt: (utsnitt: Kartutsnitt) => void
  lagrede: MapEiendom[]
  /** Teiger til et søketreff eller et klikk, ikke nødvendigvis lagt til */
  forhåndsvisning: Teig[]
  /** Kartet flytter seg hit hver gang listen byttes ut */
  utsnitt: Teig[] | null
  /** Punktene kartet skal vise når et prosjekt åpnes */
  startutsnitt: number[][] | null
  /** Id til eiendommen som fremheves */
  fremhevet: string | null
  /** Teiger som fremheves uten å være lagt til */
  fremhevedeTeiger: Teig[]
  /** Boksen ved et klikk. Siden fyller elementet, kartet plasserer det. */
  boks: { posisjon: number[]; element: HTMLElement } | null
  /** Klikk når kartet er nært nok til å velge eiendom */
  onKlikk: (koordinat: number[]) => void
  onHover: (id: string | null) => void
  tiltaksdeler: MapTiltaksdel[]
  valgtTiltaksdel: string | null
  /** Det som tegnes nå */
  verktøy: Geometritype | null
  /** Det måleverktøyet måler nå. Lagres ikke. */
  måling: Måletype | null
  onMål: (måling: Måletype | null) => void
  /** Hvorfor en tegning eller endring ikke ble tatt med */
  kartmelding: string | null
  /** Hvordan den valgte tiltaksdelen kan endres akkurat nå */
  redigering: Redigering | null
  onRedigert: (geometri: Geometri) => void
  onFerdig: () => void
  onAngre: (() => void) | null
  onGjørOm: (() => void) | null
  /** Vises hvis den er utenfor utsnittet, hver gang objektet byttes ut */
  senterPå: Geometri | null
  /** Uten den vises ingen verktøylinje */
  onVerktøy: ((verktøy: Geometritype | null) => void) | null
  onPåbegynt: (påbegynt: boolean) => void
  onTegnet: (geometri: Geometri) => void
  onVelgTiltaksdel: (id: string) => void
}

export const ingenting: MapContent = {
  // Utgangsstillingen for kartlagene
  synlige: { kommuneplan: false, reguleringsplan: false, eiendomsgrenser: true, eiendommer: true, tiltaksdeler: true },
  onKartfeil: () => {},
  onKartutsnitt: () => {},
  lagrede: [],
  forhåndsvisning: [],
  utsnitt: null,
  startutsnitt: null,
  fremhevet: null,
  fremhevedeTeiger: [],
  boks: null,
  onKlikk: () => {},
  onHover: () => {},
  tiltaksdeler: [],
  valgtTiltaksdel: null,
  verktøy: null,
  måling: null,
  onMål: () => {},
  kartmelding: null,
  redigering: null,
  onRedigert: () => {},
  onFerdig: () => {},
  onAngre: null,
  onGjørOm: null,
  senterPå: null,
  onVerktøy: null,
  onPåbegynt: () => {},
  onTegnet: () => {},
  onVelgTiltaksdel: () => {},
}

export const MapContentContext = createContext<Dispatch<SetStateAction<MapContent>>>(() => {})

/** Elementet i høyre kolonne, som siden kan fylle */
export const RightColumnContext = createContext<HTMLElement | null>(null)

/** Elementet øverst til venstre på kartet, der siden kan legge søket */
export const MapSearchContext = createContext<HTMLElement | null>(null)

/** Elementet øverst i midten av kartet, der siden kan si fra om feil */
export const MapNoticeContext = createContext<HTMLElement | null>(null)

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
