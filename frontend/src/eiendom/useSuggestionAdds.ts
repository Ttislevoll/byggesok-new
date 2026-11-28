import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { forklaring } from '@/lib/request'
import { bareMatrikkel, matrikkeltekst, type Forslag, type NyEiendom } from './api'
import { tegningsversjon } from './queries'

/** Tillegg fra forslagslisten, ett om gangen. Det som svikter, stopper ikke resten. */
export function useSuggestionAdds(prosjektId: string, leggTil: (ny: NyEiendom) => Promise<unknown>) {
  const klient = useQueryClient()
  const mutationKey = ['forslag-tillegg', prosjektId]
  /** Forklaringen på siste feil per matrikkeltekst, null når det ikke finnes noen */
  const [feil, setFeil] = useState<ReadonlyMap<string, string | null>>(new Map())
  /** Uten forklaring ryddes feilen bort */
  const merk = (navn: string, nyFeil?: string | null) =>
    setFeil((før) => {
      const neste = new Map(før)
      if (nyFeil === undefined) neste.delete(navn)
      else neste.set(navn, nyFeil)
      return neste
    })

  const tillegg = useMutation({
    mutationKey,
    mutationFn: async (valgte: Forslag[]) => {
      const versjon = tegningsversjon(klient, prosjektId)
      for (const forslag of valgte) {
        const navn = matrikkeltekst(forslag)
        merk(navn)
        // Listen de ble valgt fra gjelder ikke lenger, så eiendommen er kanskje ikke berørt
        if (tegningsversjon(klient, prosjektId) !== versjon) {
          merk(navn, 'Tegningen ble endret underveis')
          continue
        }
        try {
          await leggTil({ ...bareMatrikkel(forslag), kilde: 'forslag' })
        } catch (e) {
          merk(navn, forklaring(e as Error))
        }
      }
    },
  })
  const opptatt = useIsMutating({ mutationKey }) > 0

  return { leggTil: tillegg.mutate, opptatt, feil }
}
