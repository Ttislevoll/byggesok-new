import { queryOptions } from '@tanstack/react-query'
import { hentTiltaksdeler } from './api'

export const tiltaksdelvalg = (prosjektId: string) =>
  queryOptions({ queryKey: ['tiltaksdeler', prosjektId], queryFn: () => hentTiltaksdeler(prosjektId) })
