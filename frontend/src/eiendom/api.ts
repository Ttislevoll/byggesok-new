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
export type LagretEiendom = Eiendom & { id: string; hentet: string }

export type Adressetreff = Matrikkel & { adressetekst: string; postnummer: string | null; poststed: string | null }
export type Søkesvar = { antall: number; treff: Adressetreff[] }

export type Kommune = { kommunenummer: string; kommunenavn: string; fylkesnavn: string }

/** 4627-8/900, med festenummer bak når det finnes */
export const matrikkeltekst = (m: Matrikkel) =>
  `${m.kommunenummer}-${m.gnr}/${m.bnr}${m.festenr ? `/${m.festenr}` : ''}`

export const sammeEiendom = (a: Matrikkel, b: Matrikkel) => matrikkeltekst(a) === matrikkeltekst(b)

export const søkAdresser = async (sok: string, kommunenummer: string | null): Promise<Søkesvar> => {
  const spørring = new URLSearchParams({ sok, ...(kommunenummer && { kommunenummer }) })
  return (await kall(`/api/eiendommer/adresser?${spørring}`)).json()
}

export const hentOppslag = async (m: Matrikkel): Promise<Oppslag> =>
  (await kall(`/api/eiendommer/${m.kommunenummer}/${m.gnr}/${m.bnr}/${m.festenr}`)).json()

export const hentKommuner = async (): Promise<Kommune[]> => (await kall('/api/kommuner')).json()

export const hentEiendommer = async (prosjektId: string): Promise<LagretEiendom[]> =>
  (await kall(`/api/prosjekter/${prosjektId}/eiendommer`)).json()

export const leggTilEiendom = async (prosjektId: string, matrikkel: Matrikkel): Promise<LagretEiendom> =>
  (await kall(`/api/prosjekter/${prosjektId}/eiendommer`, 'POST', matrikkel)).json()

export const fjernEiendom = async (prosjektId: string, id: string) => {
  await kall(`/api/prosjekter/${prosjektId}/eiendommer/${id}`, 'DELETE')
}
