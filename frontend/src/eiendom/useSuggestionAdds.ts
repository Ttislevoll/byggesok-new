import { useIsMutating, useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { matrikkeltekst, type Forslag, type NyEiendom } from './api'

/** Tillegg fra forslagslisten, ett om gangen. Det som svikter, stopper ikke resten. */
export function useSuggestionAdds(prosjektId: string, leggTil: (ny: NyEiendom) => Promise<unknown>) {
  const mutationKey = ['forslag-tillegg', prosjektId]
  /** Siste feil per matrikkeltekst */
  const [feil, setFeil] = useState<ReadonlyMap<string, Error>>(new Map())
  const merk = (navn: string, nyFeil: Error | null) =>
    setFeil((før) => {
      const neste = new Map(før)
      if (nyFeil) neste.set(navn, nyFeil)
      else neste.delete(navn)
      return neste
    })

  const tillegg = useMutation({
    mutationKey,
    mutationFn: async (valgte: Forslag[]) => {
      for (const forslag of valgte) {
        const { kommunenummer, gnr, bnr, festenr } = forslag
        merk(matrikkeltekst(forslag), null)
        try {
          await leggTil({ kommunenummer, gnr, bnr, festenr, kilde: 'forslag' })
        } catch (e) {
          merk(matrikkeltekst(forslag), e as Error)
        }
      }
    },
  })
  const opptatt = useIsMutating({ mutationKey }) > 0

  return { leggTil: tillegg.mutate, opptatt, feil }
}
