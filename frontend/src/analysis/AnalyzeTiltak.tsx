import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useContext } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { tiltaksdelvalg } from '@/drawing/queries'
import { eiendomsvalg } from '@/eiendom/queries'
import { RightColumnContext } from '@/map/mapContent'
import { hentSisteAnalyse, kjørAnalyse, sisteAnalyseKey } from './api'

const dato = new Intl.DateTimeFormat('nb-NO', { dateStyle: 'long' })

type Props = {
  prosjektId: string
  /** Et klikk på en tiltaksdel i funnene */
  onVelg: (tiltaksdelId: string) => void
}

/**
 * Nederst i høyre kolonne: knappen som kjører alle sjekkene i backend, og funnene over den.
 * Siste analyse lagres i backend og vises når prosjektet åpnes igjen.
 */
export function AnalyzeTiltak({ prosjektId, onVelg }: Props) {
  const høyre = useContext(RightColumnContext)
  const delerSpørring = useQuery(tiltaksdelvalg(prosjektId))
  const deler = delerSpørring.data ?? []
  const tiltaksdelerHentet = delerSpørring.isSuccess
  const eiendommer = useQuery(eiendomsvalg(prosjektId))
  const klient = useQueryClient()
  const sisteKey = sisteAnalyseKey(prosjektId)
  const siste = useQuery({ queryKey: sisteKey, queryFn: () => hentSisteAnalyse(prosjektId) })
  const analyse = useMutation({
    mutationFn: () => kjørAnalyse(prosjektId),
    onSuccess: (ny) => klient.setQueryData(sisteKey, ny),
  })
  if (!høyre) return null

  const resultat = siste.data
  // Forhåndsvarsel: sier fra før man trykker, så man slipper å kjøre en analyse som ikke kan gi noe
  const forhåndsvarsel =
    resultat || !siste.isSuccess || !tiltaksdelerHentet
      ? null
      : deler.length === 0
        ? 'Prosjektet har ingen tiltaksdeler å analysere. Tegn en tiltaksdel først.'
        : eiendommer.isSuccess && !eiendommer.data.some((e) => e.teiger.length > 0)
          ? 'Prosjektet har ingen teigkopier å måle mot. Legg til en eiendom først.'
          : null
  const ikkeOk = resultat?.sjekker.filter((s) => s.status !== 'ok') ?? []
  return (
    <>
      {createPortal(
        resultat && (
          <section aria-label="Funn" className="flex flex-col gap-2 text-sm">
            <h2 className="text-base font-semibold">Funn</h2>
            {resultat.utdatert && (
              <p role="status" className="text-destructive">
                Utdatert: tiltaksdeler eller eiendommer er endret siden analysen. Analyser på nytt.
              </p>
            )}
            {ikkeOk.map((s) => (
              <p key={s.id} role="alert" className="text-destructive">
                {`${s.navn}: ${s.status}.${s.årsak ? ` ${s.årsak}` : ''}`}
              </p>
            ))}
            {deler.length === 0 && (
              <p className="text-muted-foreground">Prosjektet har ingen tiltaksdeler å analysere. Tegn en tiltaksdel først.</p>
            )}
            {deler.map((del) => {
              const funn = resultat.funn.filter((f) => f.tiltaksdelId === del.id)
              return (
                <div key={del.id} role="group" aria-label={del.navn} className="flex flex-col gap-1">
                  <button
                    type="button"
                    className="cursor-pointer self-start text-left font-medium underline underline-offset-4 break-words"
                    onClick={() => onVelg(del.id)}
                  >
                    {del.navn}
                  </button>
                  {funn.length === 0 && <p className="text-muted-foreground">Ingen funn</p>}
                  <ul className="flex flex-col gap-1">
                    {funn.map((f, i) => (
                      <li key={`${f.sjekk}-${i}`} className="rounded-md border bg-background px-2 py-1 break-words">
                        <p>{f.tekst}</p>
                        <p className="text-xs">{f.merkelapp}</p>
                        <p className="text-xs text-muted-foreground">
                          {`Kilde: ${f.kilde}, hentet ${dato.format(new Date(f.hentet))}`}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </section>
        ),
        høyre,
      )}
      {createPortal(
        <section aria-label="Analyse" className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-neutral-200 pt-2 text-sm">
          {forhåndsvarsel && <p role="status" className="text-muted-foreground">{forhåndsvarsel}</p>}
          {analyse.isPending && <p role="status">Analyserer …</p>}
          {analyse.isError && (
            <p role="alert" className="text-destructive">
              Analysen feilet
            </p>
          )}
          <Button disabled={analyse.isPending} onClick={() => analyse.mutate()}>
            Analyser tiltak
          </Button>
        </section>,
        høyre,
      )}
    </>
  )
}
