import type { NyEiendom } from '@/eiendom/api'
import { kall } from '@/lib/request'

export type Prosjekt = {
  id: string
  navn: string
  beskrivelse: string | null
  /** Tomt til prosjektet har fått en eiendom */
  kommunenummer: string | null
  kommunenavn: string | null
  endret: string
  eiendommer: { id: string; gnr: number; bnr: number; festenr: number; adresser: string[] }[]
}

export type ProsjektSkjema = Pick<Prosjekt, 'navn' | 'beskrivelse'>

export const hentProsjekter = async (): Promise<Prosjekt[]> => (await kall('/api/prosjekter')).json()

export const opprettProsjekt = async (skjema: ProsjektSkjema & { eiendommer: NyEiendom[] }): Promise<Prosjekt> =>
  (await kall('/api/prosjekter', 'POST', skjema)).json()

export const endreProsjekt = async (id: string, skjema: ProsjektSkjema): Promise<Prosjekt> =>
  (await kall(`/api/prosjekter/${id}`, 'PUT', skjema)).json()

export const slettProsjekt = async (id: string) => {
  await kall(`/api/prosjekter/${id}`, 'DELETE')
}
