import { useQuery } from '@tanstack/react-query'
import { hentKommuner, hentOppslag, matrikkeltekst, type Matrikkel } from './api'

export const useKommuner = () => useQuery({ queryKey: ['kommuner'], queryFn: hentKommuner, staleTime: Infinity })

export const useOppslag = (matrikkel: Matrikkel | null) =>
  useQuery({
    queryKey: ['oppslag', matrikkel && matrikkeltekst(matrikkel)],
    queryFn: () => hentOppslag(matrikkel!),
    enabled: matrikkel !== null,
    staleTime: 5 * 60_000,
    retry: false,
  })
