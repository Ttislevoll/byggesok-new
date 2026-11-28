import { kall } from '@/lib/request'

/** Koordinatene er i EPSG:25832 og rundes aldri av. En flate har én ring, uten hull. */
export type Geometri =
  | { type: 'punkt'; koordinater: number[] }
  | { type: 'linje'; koordinater: number[][] }
  | { type: 'flate'; koordinater: number[][][] }

export type Geometritype = Geometri['type']

/** «Endre punkter» eller «Flytt» */
export type Redigering = 'punkter' | 'flytt'

export const geometrinavn: Record<Geometritype, string> = { punkt: 'Punkt', linje: 'Linje', flate: 'Flate' }

export const tiltakstyper = { mur: 'Mur', garasje: 'Garasje', tilbygg: 'Tilbygg', pergola: 'Pergola', balkong: 'Balkong' }
export type Tiltakstype = keyof typeof tiltakstyper

/** Det brukeren selv har oppgitt. Aldri beregnet fra tegningen. */
export type OppgitteFelter = {
  oppgittLengde: number | null
  oppgittHøyde: number | null
  oppgittGrunnflate: number | null
  materiale: string | null
  /** Internt notat som aldri går ut av appen */
  merknad: string | null
}

export type TiltaksdelSkjema = { navn: string; tiltakstype: Tiltakstype; beskrivelse: string | null } & OppgitteFelter
export type NyTiltaksdel = { navn: string; beskrivelse: string | null; tiltakstype: Tiltakstype; geometri: Geometri } &
  Partial<OppgitteFelter>
/** `opprettet` bestemmer plassen i listen */
export type Tiltaksdel = TiltaksdelSkjema & {
  geometri: Geometri
  id: string
  opprettet: string
  /** Beregnet av backend: en del ligger utenfor prosjektets teigkopier */
  utenforEiendommene?: boolean
}

const url = (prosjektId: string) => `/api/prosjekter/${prosjektId}/tiltaksdeler`

export const hentTiltaksdeler = async (prosjektId: string): Promise<Tiltaksdel[]> =>
  (await kall(url(prosjektId))).json()

/** Med `id` og `opprettet` gjenopprettes en slettet tiltaksdel. */
export const opprettTiltaksdel = async (prosjektId: string, ny: NyTiltaksdel | Tiltaksdel): Promise<Tiltaksdel> =>
  (await kall(url(prosjektId), 'POST', ny)).json()

export const endreTiltaksdel = async (prosjektId: string, del: Tiltaksdel): Promise<Tiltaksdel> =>
  (await kall(`${url(prosjektId)}/${del.id}`, 'PUT', del)).json()

export const slettTiltaksdel = async (prosjektId: string, id: string) => {
  await kall(`${url(prosjektId)}/${id}`, 'DELETE')
}
