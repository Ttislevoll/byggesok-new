import { kall } from '@/lib/request'

export type Matrikkel = { kommunenummer: string; gnr: number; bnr: number; festenr: number }

export type Teig = {
  /** Ringer som i GeoJSON, i EPSG:25832 */
  koordinater: number[][][]
  nøyaktighetsklasse: string | null
  flereMatrikkelenheter: boolean
  uregistrertJordsameie: boolean
}

export type Eiendom = Matrikkel & { adresser: string[]; teiger: Teig[] }
export type Oppslag = Eiendom & { kommunenavn: string }
/** Hvordan en eiendom ble valgt */
export type NyEiendom = Matrikkel & { kilde: 'søk' | 'kart' | 'forslag' }
export type LagretEiendom = Eiendom & { id: string; hentet: string }

/** adressetekst er null for en eiendom uten adresse */
export type Adressetreff = Matrikkel & { adressetekst: string | null; postnummer: string | null; poststed: string | null }
export type Søkesvar = { antall: number; treff: Adressetreff[]; merknad: string | null }

export type Kommune = { kommunenummer: string; kommunenavn: string; fylkesnavn: string }

/** 4627-8/900, med festenummer bak når det finnes */
export const matrikkeltekst = (m: Matrikkel) =>
  `${m.kommunenummer}-${m.gnr}/${m.bnr}${m.festenr ? `/${m.festenr}` : ''}`

/** Bare matrikkelnummeret, uten det andre som måtte følge med */
export const bareMatrikkel = ({ kommunenummer, gnr, bnr, festenr }: Matrikkel): Matrikkel => ({
  kommunenummer,
  gnr,
  bnr,
  festenr,
})

export const sammeEiendom = (a: Matrikkel, b: Matrikkel) => matrikkeltekst(a) === matrikkeltekst(b)

export const søkAdresser = async (sok: string, kommunenummer: string | null): Promise<Søkesvar> => {
  const spørring = new URLSearchParams({ sok, ...(kommunenummer && { kommunenummer }) })
  return (await kall(`/api/eiendommer/adresser?${spørring}`)).json()
}

export const hentOppslag = async (m: Matrikkel): Promise<Oppslag> =>
  (await kall(`/api/eiendommer/${m.kommunenummer}/${m.gnr}/${m.bnr}/${m.festenr}`)).json()

/** Koordinaten er i EPSG:25832 */
export const hentPunkt = async ([ost, nord]: number[]): Promise<Oppslag[]> =>
  (await kall(`/api/eiendommer/punkt?ost=${ost}&nord=${nord}`)).json()

export const hentKommuner = async (): Promise<Kommune[]> => (await kall('/api/kommuner')).json()

export const hentEiendommer = async (prosjektId: string): Promise<LagretEiendom[]> =>
  (await kall(`/api/prosjekter/${prosjektId}/eiendommer`)).json()

export const leggTilEiendom = async (prosjektId: string, ny: NyEiendom): Promise<LagretEiendom> =>
  (await kall(`/api/prosjekter/${prosjektId}/eiendommer`, 'POST', ny)).json()

export const fjernEiendom = async (prosjektId: string, id: string) => {
  await kall(`/api/prosjekter/${prosjektId}/eiendommer/${id}`, 'DELETE')
}

/** En berørt eiendom som ikke er i prosjektet */
export type Forslag = Matrikkel & {
  /** null når adressene ikke kunne hentes */
  adresser: string[] | null
  /** Tiltaksdelene som berører eiendommen */
  tiltaksdeler: string[]
}
/** ufullstendig betyr at det kan finnes flere berørte eiendommer */
export type Forslagsliste = { forslag: Forslag[]; ufullstendig: boolean }

export const hentForslag = async (prosjektId: string, signal?: AbortSignal): Promise<Forslagsliste> =>
  (await kall(`/api/prosjekter/${prosjektId}/forslag`, 'GET', undefined, signal)).json()
