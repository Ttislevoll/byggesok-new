import { kall } from '@/lib/request'

/** Koordinatene er i EPSG:25832 og rundes aldri av. En flate har én ring, uten hull. */
export type Geometri =
  | { type: 'punkt'; koordinater: number[] }
  | { type: 'linje'; koordinater: number[][] }
  | { type: 'flate'; koordinater: number[][][] }

export type Geometritype = Geometri['type']

export const geometrinavn: Record<Geometritype, string> = { punkt: 'Punkt', linje: 'Linje', flate: 'Flate' }

export const tiltakstyper = { mur: 'Mur' }
export type Tiltakstype = keyof typeof tiltakstyper

export type TiltaksdelSkjema = { navn: string; beskrivelse: string | null }
export type NyTiltaksdel = TiltaksdelSkjema & { tiltakstype: Tiltakstype; geometri: Geometri }
export type Tiltaksdel = NyTiltaksdel & { id: string }

const url = (prosjektId: string) => `/api/prosjekter/${prosjektId}/tiltaksdeler`

export const hentTiltaksdeler = async (prosjektId: string): Promise<Tiltaksdel[]> =>
  (await kall(url(prosjektId))).json()

export const opprettTiltaksdel = async (prosjektId: string, ny: NyTiltaksdel): Promise<Tiltaksdel> =>
  (await kall(url(prosjektId), 'POST', ny)).json()

export const endreTiltaksdel = async (prosjektId: string, id: string, skjema: TiltaksdelSkjema) => {
  await kall(`${url(prosjektId)}/${id}`, 'PUT', skjema)
}

export const slettTiltaksdel = async (prosjektId: string, id: string) => {
  await kall(`${url(prosjektId)}/${id}`, 'DELETE')
}
