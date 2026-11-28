import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { hentPlanforslag } from './api'

export const planforslagsvalg = (prosjektId: string) =>
  queryOptions({
    queryKey: ['planforslag', prosjektId],
    queryFn: ({ signal }) => hentPlanforslag(prosjektId, signal),
    staleTime: 5 * 60_000,
    retry: false,
  })

/** Sjekker på nytt etter en lagret endring. Det ventes ikke, siden kilden kan være treg. */
export function oppdaterPlanforslag(klient: QueryClient, prosjektId: string) {
  const { queryKey } = planforslagsvalg(prosjektId)
  // Et pågående svar kan være fra før endringen, og må ikke bli stående
  void klient.cancelQueries({ queryKey }).then(() => klient.invalidateQueries({ queryKey }))
}
