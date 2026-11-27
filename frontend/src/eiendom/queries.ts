import { queryOptions, skipToken, useQuery } from '@tanstack/react-query'
import { hentEiendommer, hentKommuner, hentOppslag, matrikkeltekst, type Matrikkel } from './api'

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
