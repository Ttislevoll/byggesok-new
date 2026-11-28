import type { UseQueryResult } from '@tanstack/react-query'
import { useCallback, useState, type ReactNode } from 'react'
import { sammeEiendom, type Matrikkel, type Oppslag, type Teig } from './api'
import { EiendomInfo } from './EiendomInfo'
import { OppslagStatus } from './OppslagStatus'
import { useOppslag } from './queries'

/** Det en rad i forslagslisten kan gjøre med kartet */
export type ForslagIKartet = {
  valgt: Matrikkel | null
  /** Eiendomsinfoen om det valgte forslaget */
  info: ReactNode
  velg: (forslag: Matrikkel) => void
  /** Pekeren er over et forslag, eller ikke lenger */
  pek: (forslag: Matrikkel | null) => void
  /** Raden er borte, og kartet skal ikke vise den lenger */
  forlat: (forslag: Matrikkel) => void
}

const ingen: Teig[] = []

type Props = {
  /** Forslaget som er valgt, og oppslaget på det */
  valgt: Matrikkel | null
  oppslag: UseQueryResult<Oppslag>
  velg: (forslag: Matrikkel) => void
  /** Opphever valget hvis det er dette forslaget */
  glem: (forslag: Matrikkel) => void
}

/** Forslagene i kartet: hva pekeren fremhever, og hva det valgte viser. */
export function useSuggestionMap({ valgt, oppslag, velg, glem }: Props) {
  const [pekt, setPekt] = useState<Matrikkel | null>(null)
  const pektOppslag = useOppslag(pekt)
  const forlat = useCallback(
    (forslag: Matrikkel) => {
      setPekt((nå) => (nå && sammeEiendom(nå, forslag) ? null : nå))
      glem(forslag)
    },
    [glem],
  )

  const kart: ForslagIKartet = {
    valgt,
    info: valgt && (
      <>
        <OppslagStatus henter={oppslag.isFetching} feil={oppslag.error} />
        {oppslag.data && <EiendomInfo eiendom={oppslag.data} kommunenavn={oppslag.data.kommunenavn} />}
      </>
    ),
    velg,
    pek: setPekt,
    forlat,
  }
  return { kart, fremhevedeTeiger: pektOppslag.data?.teiger ?? ingen }
}
