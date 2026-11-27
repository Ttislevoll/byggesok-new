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

export const tiltakstyper = { mur: 'Mur' }
export type Tiltakstype = keyof typeof tiltakstyper

export type TiltaksdelSkjema = { navn: string; beskrivelse: string | null }
export type NyTiltaksdel = TiltaksdelSkjema & { tiltakstype: Tiltakstype; geometri: Geometri }
/** `opprettet` bestemmer plassen i listen */
export type Tiltaksdel = NyTiltaksdel & { id: string; opprettet: string }

const url = (prosjektId: string) => `/api/prosjekter/${prosjektId}/tiltaksdeler`

export const hentTiltaksdeler = async (prosjektId: string): Promise<Tiltaksdel[]> =>
  (await kall(url(prosjektId))).json()

/** Med `id` og `opprettet` gjenopprettes en slettet tiltaksdel. */
export const opprettTiltaksdel = async (prosjektId: string, ny: NyTiltaksdel | Tiltaksdel): Promise<Tiltaksdel> =>
  (await kall(url(prosjektId), 'POST', ny)).json()

export const endreTiltaksdel = async (
  prosjektId: string,
  { id, navn, beskrivelse, geometri }: Tiltaksdel,
): Promise<Tiltaksdel> => (await kall(`${url(prosjektId)}/${id}`, 'PUT', { navn, beskrivelse, geometri })).json()

export const slettTiltaksdel = async (prosjektId: string, id: string) => {
  await kall(`${url(prosjektId)}/${id}`, 'DELETE')
}
