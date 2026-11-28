import type { Geometritype, Tiltakstype, TiltaksdelSkjema } from './api'

export type Felt = keyof TiltaksdelSkjema
export type Felttekster = Record<Felt, string>

type Feltvalg = {
  felt: Felt
  navn: string
  art: 'tekst' | 'tall' | 'lang' | 'tiltakstype'
  /** Tomt felt merkes «Mangler» */
  ventet?: boolean
  /** Geometritypene feltet gjelder. Uten den gjelder det alle. */
  gjelder?: Geometritype[]
}

export const hovedfelter: Feltvalg[] = [
  { felt: 'navn', navn: 'Navn', art: 'tekst' },
  { felt: 'tiltakstype', navn: 'Tiltakstype', art: 'tiltakstype' },
  { felt: 'beskrivelse', navn: 'Beskrivelse', art: 'lang' },
]

/** Feltene under «Oppgitt av deg». Ikke faglig verifiserte krav. */
const oppgittfelter: Feltvalg[] = [
  { felt: 'oppgittLengde', navn: 'Lengde (m)', art: 'tall', ventet: true, gjelder: ['linje'] },
  { felt: 'oppgittGrunnflate', navn: 'Grunnflate (m²)', art: 'tall', ventet: true, gjelder: ['flate'] },
  { felt: 'oppgittHøyde', navn: 'Største høyde (m)', art: 'tall', ventet: true },
  { felt: 'materiale', navn: 'Materiale', art: 'tekst', ventet: true },
  { felt: 'merknad', navn: 'Merknad', art: 'lang' },
]

export const oppgittfelterFor = (type: Geometritype) =>
  oppgittfelter.filter((f) => !f.gjelder || f.gjelder.includes(type))

/** Større enn null, med maks to desimaler. Komma og punktum godtas. */
export const tallmønster = String.raw`\s*(?!0+([.,]0*)?\s*$)\d{1,9}([.,]\d{1,2})?\s*`

const tall = (tekst: string) => (tekst.trim() ? Number(tekst.trim().replace(',', '.')) : null)
const fritekst = (tekst: string) => tekst.trim() || null
/** Med komma og uten overflødige nuller */
const talltekst = (verdi: number | null) => (verdi === null ? '' : String(verdi).replace('.', ','))

export const tilTekster = (del: TiltaksdelSkjema): Felttekster => ({
  navn: del.navn,
  tiltakstype: del.tiltakstype,
  beskrivelse: del.beskrivelse ?? '',
  oppgittLengde: talltekst(del.oppgittLengde),
  oppgittHøyde: talltekst(del.oppgittHøyde),
  oppgittGrunnflate: talltekst(del.oppgittGrunnflate),
  materiale: del.materiale ?? '',
  merknad: del.merknad ?? '',
})

/** Tallene må følge `tallmønster`, som skjemaet sørger for. */
export const fraTekster = (tekster: Felttekster): TiltaksdelSkjema => ({
  navn: tekster.navn.trim(),
  // Nedtrekkslisten gir bare kjente typer
  tiltakstype: tekster.tiltakstype as Tiltakstype,
  beskrivelse: fritekst(tekster.beskrivelse),
  oppgittLengde: tall(tekster.oppgittLengde),
  oppgittHøyde: tall(tekster.oppgittHøyde),
  oppgittGrunnflate: tall(tekster.oppgittGrunnflate),
  materiale: fritekst(tekster.materiale),
  merknad: fritekst(tekster.merknad),
})
