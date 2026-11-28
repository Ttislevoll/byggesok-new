import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { tiltaksdelvalg } from '@/drawing/queries'
import { AddError } from './AddError'
import { matrikkeltekst, sammeEiendom, type Forslag, type Matrikkel, type NyEiendom } from './api'
import { forslagsvalg, tegningsversjonvalg } from './queries'
import { useSuggestionAdds } from './useSuggestionAdds'
import type { ForslagIKartet } from './useSuggestionMap'

type Props = {
  prosjektId: string
  /** Eiendommene som er i prosjektet */
  eiendommer: Matrikkel[]
  kommunenummer: string | null
  leggTil: (ny: NyEiendom) => Promise<unknown>
  kart: ForslagIKartet
}

/** Berørte eiendommer som ikke er i prosjektet. Skjult når det ikke er noe å foreslå. */
export function SuggestionList({ prosjektId, eiendommer, kommunenummer, leggTil, kart }: Props) {
  const hentet = useQuery(forslagsvalg(prosjektId))
  const deler = useQuery(tiltaksdelvalg(prosjektId)).data ?? []
  const tillegg = useSuggestionAdds(prosjektId, leggTil)
  const versjon = useQuery(tegningsversjonvalg(prosjektId)).data
  // Svaret er fra før siste endring av tegningen. Nye tillegg endrer ikke hva som berøres.
  const utdatert = hentet.data !== undefined && hentet.data.versjon !== versjon

  // Svaret kan være eldre enn det som nettopp er lagt til eller slettet
  const rader = (hentet.data?.forslag ?? [])
    .filter((f) => !eiendommer.some((e) => sammeEiendom(e, f)))
    .map((forslag) => ({
      forslag,
      navn: deler.filter((d) => forslag.tiltaksdeler.includes(d.id)).map((d) => d.navn),
    }))
    .filter((rad) => rad.navn.length > 0)
  const ufullstendig = hentet.data?.ufullstendig ?? false
  const annenKommune = (f: Forslag) => kommunenummer !== null && f.kommunenummer !== kommunenummer
  const kanLeggesTil = rader.map((rad) => rad.forslag).filter((f) => !annenKommune(f))
  // Den første eiendommen bestemmer kommunen, så uten den kan det ikke velges mellom flere
  const flereKommuner = new Set(kanLeggesTil.map((f) => f.kommunenummer)).size > 1

  // Uten tiltaksdeler er det ingenting å vente på
  const henter = hentet.isPending && hentet.isFetching && deler.length > 0
  if (!hentet.isError && !henter && !ufullstendig && rader.length === 0) return null
  // En feil etter forrige svar skjuler ikke radene og meldingene deres
  const visListe = !henter && hentet.data !== undefined && (!hentet.isError || ufullstendig || rader.length > 0)
  const mangler = ufullstendig || rader.some((rad) => rad.forslag.adresser === null)
  const sperret = tillegg.opptatt || utdatert

  return (
    <section aria-label="Berørte eiendommer" className="flex flex-col items-start gap-2 text-sm">
      {henter && <p role="status">Henter berørte eiendommer …</p>}
      {!henter && hentet.isError && (
        <p role="alert" className="text-destructive">
          Får ikke hentet berørte eiendommer
        </p>
      )}
      {visListe && (
        <>
          <h2 className="text-base font-semibold">Berørte eiendommer utenfor prosjektet ({rader.length})</h2>
          {utdatert && !hentet.isError && <p role="status">Oppdaterer berørte eiendommer …</p>}
          {ufullstendig && (
            <p role="alert" className="text-destructive">
              Svaret er ufullstendig. Det kan være flere berørte eiendommer.
            </p>
          )}
        </>
      )}
      {!henter && (hentet.isError || mangler) && (
        <Button variant="outline" size="sm" disabled={hentet.isFetching} onClick={() => void hentet.refetch()}>
          Prøv igjen
        </Button>
      )}
      {visListe && (
        <>
          <p className="text-xs text-muted-foreground">Matrikkelgrensene kan være upresise.</p>
          {kanLeggesTil.length > 0 && !flereKommuner && (
            <Button size="sm" disabled={sperret} onClick={() => tillegg.leggTil(kanLeggesTil)}>
              Legg til alle
            </Button>
          )}
          <ul aria-label="Forslag" className="flex w-full flex-col gap-1">
            {rader.map(({ forslag, navn }) => (
              <Rad
                key={matrikkeltekst(forslag)}
                forslag={forslag}
                navn={navn}
                annenKommune={annenKommune(forslag)}
                sperret={sperret}
                feil={tillegg.feil.get(matrikkeltekst(forslag))}
                onLeggTil={() => tillegg.leggTil([forslag])}
                kart={kart}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

type RadProps = Pick<Props, 'kart'> & {
  forslag: Forslag
  navn: string[]
  annenKommune: boolean
  /** Det kan ikke legges til noe akkurat nå */
  sperret: boolean
  /** Hvorfor siste tillegg sviktet, når det gjorde det */
  feil?: string | null
  onLeggTil: () => void
}

function Rad({ forslag, navn, annenKommune, sperret, feil, onLeggTil, kart }: RadProps) {
  const { kommunenummer, gnr, bnr, festenr, adresser } = forslag
  const valgt = kart.valgt !== null && sammeEiendom(kart.valgt, forslag)
  // En rad som forsvinner under pekeren får aldri pointerleave
  const { forlat } = kart
  useEffect(
    () => () => forlat({ kommunenummer, gnr, bnr, festenr }),
    [forlat, kommunenummer, gnr, bnr, festenr],
  )

  return (
    <li
      className="flex flex-col gap-1 rounded-md border bg-background px-2 py-1"
      onPointerEnter={() => kart.pek(forslag)}
      onPointerLeave={() => kart.pek(null)}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Vis ${matrikkeltekst(forslag)} i kartet`}
          aria-pressed={valgt}
          className="flex-1 cursor-pointer rounded-md text-left hover:bg-muted aria-pressed:bg-muted"
          onClick={() => kart.velg(forslag)}
        >
          {matrikkeltekst(forslag)}
          <span className="block text-xs text-muted-foreground">
            {adresser === null ? 'Får ikke hentet adresse' : (adresser[0] ?? 'Ingen adresse')}
          </span>
          <span className="block text-xs text-muted-foreground">Berøres av {navn.join(', ')}</span>
        </button>
        {!annenKommune && (
          <Button size="sm" variant="outline" disabled={sperret} onClick={onLeggTil}>
            Legg til
          </Button>
        )}
      </div>
      {annenKommune && <p className="text-xs">Ligger i en annen kommune enn prosjektet</p>}
      {valgt && kart.info}
      {feil !== undefined && <AddError forklaring={feil} />}
    </li>
  )
}
