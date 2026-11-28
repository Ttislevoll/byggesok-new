import { useIsMutating, useMutation, useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { tiltaksdelvalg } from '@/drawing/queries'
import { forklaring } from '@/lib/request'
import { matrikkeltekst, sammeEiendom, type Forslag, type Matrikkel, type NyEiendom } from './api'
import type { ForslagIKartet } from './EiendomPanel'
import { forslagsvalg } from './queries'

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

  // Svaret kan være eldre enn det som nettopp er lagt til eller slettet
  const rader = (hentet.data?.forslag ?? [])
    .filter((f) => !eiendommer.some((e) => sammeEiendom(e, f)))
    .map((forslag) => ({
      forslag,
      navn: deler.filter((d) => forslag.tiltaksdeler.includes(d.id)).map((d) => d.navn),
    }))
    .filter((rad) => rad.navn.length > 0)
  const ufullstendig = hentet.data?.ufullstendig ?? false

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
          <ul aria-label="Forslag" className="flex w-full flex-col gap-1">
            {rader.map(({ forslag, navn }) => (
              <Rad
                key={matrikkeltekst(forslag)}
                prosjektId={prosjektId}
                forslag={forslag}
                navn={navn}
                annenKommune={kommunenummer !== null && forslag.kommunenummer !== kommunenummer}
                leggTil={leggTil}
                kart={kart}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

type RadProps = Pick<Props, 'prosjektId' | 'leggTil' | 'kart'> & {
  forslag: Forslag
  navn: string[]
  annenKommune: boolean
}

function Rad({ prosjektId, forslag, navn, annenKommune, leggTil, kart }: RadProps) {
  const mutationKey = ['forslag-tillegg', prosjektId]
  const { kommunenummer, gnr, bnr, festenr, adresser } = forslag
  const tillegg = useMutation({
    mutationKey,
    mutationFn: () => leggTil({ kommunenummer, gnr, bnr, festenr, kilde: 'forslag' }),
  })
  // Ett tillegg om gangen
  const opptatt = useIsMutating({ mutationKey }) > 0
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
          <Button size="sm" variant="outline" disabled={opptatt} onClick={() => tillegg.mutate()}>
            Legg til
          </Button>
        )}
      </div>
      {annenKommune && <p className="text-xs">Ligger i en annen kommune enn prosjektet</p>}
      {valgt && kart.info}
      {tillegg.isError && (
        <p role="alert" className="text-destructive">
          Eiendommen ble ikke lagt til{forklaring(tillegg.error) && `. ${forklaring(tillegg.error)}`}
        </p>
      )}
    </li>
  )
}
