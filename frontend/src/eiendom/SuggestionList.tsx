import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { tiltaksdelvalg } from '@/drawing/queries'
import { forklaring } from '@/lib/request'
import { matrikkeltekst, sammeEiendom, type Forslag, type Matrikkel, type NyEiendom } from './api'
import type { ForslagIKartet } from './EiendomPanel'
import { forslagsvalg } from './queries'
import { useSuggestionAdds } from './useSuggestionAdds'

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

  const prøvIgjen = (
    <Button variant="outline" size="sm" disabled={hentet.isFetching} onClick={() => void hentet.refetch()}>
      Prøv igjen
    </Button>
  )

  return (
    <section aria-label="Berørte eiendommer" className="flex flex-col items-start gap-2 text-sm">
      {henter ? (
        <p role="status">Henter berørte eiendommer …</p>
      ) : hentet.isError ? (
        <>
          <p role="alert" className="text-destructive">
            Får ikke hentet berørte eiendommer
          </p>
          {prøvIgjen}
        </>
      ) : (
        <>
          <h2 className="text-base font-semibold">Berørte eiendommer utenfor prosjektet ({rader.length})</h2>
          {ufullstendig && (
            <p role="alert" className="text-destructive">
              Svaret er ufullstendig. Det kan være flere berørte eiendommer.
            </p>
          )}
          {(ufullstendig || rader.some((rad) => rad.forslag.adresser === null)) && prøvIgjen}
          <p className="text-xs text-muted-foreground">Matrikkelgrensene kan være upresise.</p>
          {kanLeggesTil.length > 0 && !flereKommuner && (
            <Button size="sm" disabled={tillegg.opptatt} onClick={() => tillegg.leggTil(kanLeggesTil)}>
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
                opptatt={tillegg.opptatt}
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
  opptatt: boolean
  /** Hvorfor siste tillegg sviktet */
  feil?: Error
  onLeggTil: () => void
}

function Rad({ forslag, navn, annenKommune, opptatt, feil, onLeggTil, kart }: RadProps) {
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
          <Button size="sm" variant="outline" disabled={opptatt} onClick={onLeggTil}>
            Legg til
          </Button>
        )}
      </div>
      {annenKommune && <p className="text-xs">Ligger i en annen kommune enn prosjektet</p>}
      {valgt && kart.info}
      {feil && (
        <p role="alert" className="text-destructive">
          Eiendommen ble ikke lagt til{forklaring(feil) && `. ${forklaring(feil)}`}
        </p>
      )}
    </li>
  )
}
