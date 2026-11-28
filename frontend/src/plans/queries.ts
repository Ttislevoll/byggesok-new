import { queryOptions } from '@tanstack/react-query'
import { hentPlanforslag } from './api'

export const planforslagsvalg = (prosjektId: string) =>
  queryOptions({
    queryKey: ['planforslag', prosjektId],
    queryFn: ({ signal }) => hentPlanforslag(prosjektId, signal),
    staleTime: 5 * 60_000,
    retry: false,
  })
