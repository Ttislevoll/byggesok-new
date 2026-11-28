import { kall } from '@/lib/request'
import type { Planslag } from './kinds'

export type Planforslag = {
  kommunenummer: string | null
  planId: string | null
  plannavn: string | null
  slag: Planslag
  /** Planstatus i klartekst */
  status: string
}
/** ufullstendig betyr at det kan finnes flere planforslag */
export type Planforslagsliste = { planforslag: Planforslag[]; ufullstendig: boolean }

export const hentPlanforslag = async (prosjektId: string, signal?: AbortSignal): Promise<Planforslagsliste> =>
  (await kall(`/api/prosjekter/${prosjektId}/planforslag`, 'GET', undefined, signal)).json()
