import type { TiltaksdelSkjema } from './api'

export type Felt = keyof TiltaksdelSkjema
export type Felttekster = Record<Felt, string>

type Feltvalg = {
  felt: Felt
  navn: string
  art: 'tekst' | 'tall' | 'lang'
  /** Tomt felt merkes «Mangler» */
  ventet?: boolean
}

export const hovedfelter: Feltvalg[] = [
  { felt: 'navn', navn: 'Navn', art: 'tekst' },
  { felt: 'beskrivelse', navn: 'Beskrivelse', art: 'lang' },
]

/** Feltene under «Oppgitt av deg». Ikke faglig verifiserte krav. */
export const oppgittfelter: Feltvalg[] = [
  { felt: 'oppgittLengde', navn: 'Lengde (m)', art: 'tall', ventet: true },
  { felt: 'oppgittHøyde', navn: 'Største høyde (m)', art: 'tall', ventet: true },
  { felt: 'oppgittGrunnflate', navn: 'Grunnflate (m²)', art: 'tall' },
  { felt: 'murtype', navn: 'Murtype', art: 'tekst', ventet: true },
  { felt: 'materiale', navn: 'Materiale', art: 'tekst', ventet: true },
  { felt: 'merknad', navn: 'Merknad', art: 'lang' },
]

/** Større enn null, med maks to desimaler. Komma og punktum godtas. */
export const tallmønster = String.raw`\s*(?!0+([.,]0*)?\s*$)\d{1,9}([.,]\d{1,2})?\s*`

const tall = (tekst: string) => (tekst.trim() ? Number(tekst.trim().replace(',', '.')) : null)
const fritekst = (tekst: string) => tekst.trim() || null
/** Med komma og uten overflødige nuller */
const talltekst = (verdi: number | null) => (verdi === null ? '' : String(verdi).replace('.', ','))

export const tilTekster = (del: TiltaksdelSkjema): Felttekster => ({
  navn: del.navn,
  beskrivelse: del.beskrivelse ?? '',
  oppgittLengde: talltekst(del.oppgittLengde),
  oppgittHøyde: talltekst(del.oppgittHøyde),
  oppgittGrunnflate: talltekst(del.oppgittGrunnflate),
  murtype: del.murtype ?? '',
  materiale: del.materiale ?? '',
  merknad: del.merknad ?? '',
})

/** Tallene må følge `tallmønster`, som skjemaet sørger for. */
export const fraTekster = (tekster: Felttekster): TiltaksdelSkjema => ({
  navn: tekster.navn.trim(),
  beskrivelse: fritekst(tekster.beskrivelse),
  oppgittLengde: tall(tekster.oppgittLengde),
  oppgittHøyde: tall(tekster.oppgittHøyde),
  oppgittGrunnflate: tall(tekster.oppgittGrunnflate),
  murtype: fritekst(tekster.murtype),
  materiale: fritekst(tekster.materiale),
  merknad: fritekst(tekster.merknad),
})
