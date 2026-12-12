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

export type Analyse = { utført: string; sjekker: Sjekkresultat[]; funn: Funn[] }

/** Kjører alle sjekkene i backend. Resultatet lagres ikke. */
export const kjørAnalyse = async (prosjektId: string): Promise<Analyse> =>
  (await kall(`/api/prosjekter/${prosjektId}/analyse`, 'POST')).json()
