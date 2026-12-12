import { kall } from '@/lib/request'

export type Funn = {
  tiltaksdelId: string
  tiltaksdelNavn: string
  sjekk: string
  merkelapp: 'verifisert faktum'
  tekst: string
  kilde: string
  /** Når kilden ble hentet */
  hentet: string
  /** Det som er målt, for eksempel meter */
  råVerdi: number | null
}

export type Sjekkstatus = 'ok' | 'feil' | 'ikke kontrollert'

export type Sjekkresultat = { id: string; navn: string; status: Sjekkstatus; årsak: string | null }

export type Analyse = {
  utført: string
  sjekker: Sjekkresultat[]
  funn: Funn[]
  /** Tiltaksdeler eller eiendommer er endret, lagt til eller slettet siden analysen ble kjørt */
  utdatert: boolean
}

export const sisteAnalyseKey = (prosjektId: string) => ['analyse', prosjektId]

/** Kjører alle sjekkene i backend. Resultatet lagres som prosjektets siste analyse. */
export const kjørAnalyse = async (prosjektId: string): Promise<Analyse> =>
  (await kall(`/api/prosjekter/${prosjektId}/analyse`, 'POST')).json()

/** Prosjektets siste lagrede analyse, eller null når det ikke er analysert ennå */
export const hentSisteAnalyse = async (prosjektId: string): Promise<Analyse | null> => {
  const svar = await kall(`/api/prosjekter/${prosjektId}/analyse`)
  return svar.status === 204 ? null : svar.json()
}
