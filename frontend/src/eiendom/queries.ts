import { queryOptions, skipToken, useQuery, type QueryClient } from '@tanstack/react-query'
import { hentEiendommer, hentForslag, hentKommuner, hentOppslag, matrikkeltekst, type Matrikkel } from './api'

export const useKommuner = () => useQuery({ queryKey: ['kommuner'], queryFn: hentKommuner, staleTime: Infinity })

export const oppslagsvalg = (matrikkel: Matrikkel) => ({
  queryKey: ['oppslag', matrikkeltekst(matrikkel)],
  queryFn: () => hentOppslag(matrikkel),
  staleTime: 5 * 60_000,
  retry: false,
})

export const useOppslag = (matrikkel: Matrikkel | null) =>
  useQuery(matrikkel ? oppslagsvalg(matrikkel) : { queryKey: ['oppslag', null], queryFn: skipToken })

export const eiendomsvalg = (prosjektId: string) =>
  queryOptions({ queryKey: ['eiendommer', prosjektId], queryFn: () => hentEiendommer(prosjektId) })

export const forslagsvalg = (prosjektId: string) =>
  queryOptions({
    queryKey: ['forslag', prosjektId],
    queryFn: ({ signal }) => hentForslag(prosjektId, signal),
    staleTime: 5 * 60_000,
    retry: false,
  })

/** Henter forslagene på nytt etter en endring. Det ventes ikke, siden kilden kan være treg. */
export function oppdaterForslag(klient: QueryClient, prosjektId: string) {
  const { queryKey } = forslagsvalg(prosjektId)
  // Et pågående svar kan være fra før endringen, og må ikke bli stående
  void klient.cancelQueries({ queryKey }).then(() => klient.invalidateQueries({ queryKey }))
}
