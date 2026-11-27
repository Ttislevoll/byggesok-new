import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { forklaring } from '@/lib/request'
import { useMapContent } from '@/map/mapContent'
import type { Prosjekt } from '@/prosjekter/api'
import {
  fjernEiendom,
  hentEiendommer,
  leggTilEiendom,
  matrikkeltekst,
  sammeEiendom,
  type LagretEiendom,
  type Matrikkel,
} from './api'
import { EiendomInfo } from './EiendomInfo'
import { EiendomSearch } from './EiendomSearch'
import { OppslagStatus } from './OppslagStatus'
import { useOppslag } from './queries'

type Valg = { treff: Matrikkel } | { lagret: string } | null

const ingen: never[] = []

/** Eiendommene i et prosjekt: liste, søk, valgt eiendom og det kartet viser. */
export function ProsjektEiendommer({ prosjekt }: { prosjekt: Prosjekt }) {
  const klient = useQueryClient()
  const [valg, setValg] = useState<Valg>(null)
  const eiendommer = useQuery({ queryKey: ['eiendommer', prosjekt.id], queryFn: () => hentEiendommer(prosjekt.id) })
  const lagrede = eiendommer.data ?? ingen

  const treff = valg && 'treff' in valg ? valg.treff : null
  const oppslag = useOppslag(treff)
  const funnet = treff ? oppslag.data : undefined
  const valgtLagret = valg && 'lagret' in valg ? lagrede.find((e) => e.id === valg.lagret) : undefined
  const finnesFraFør = treff && lagrede.some((e) => sammeEiendom(e, treff))

  const alleTeiger = useMemo(() => lagrede.flatMap((e) => e.teiger), [lagrede])
  const fokus = treff ? funnet?.teiger : valgtLagret ? valgtLagret.teiger : alleTeiger
  // Ny liste for hvert valg, så kartet flytter seg også når samme eiendom velges igjen
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const utsnitt = useMemo(() => (fokus ? [...fokus] : null), [valg, fokus])
  useMapContent(alleTeiger, funnet?.teiger ?? ingen, utsnitt)

  const oppdater = () =>
    Promise.all([
      klient.invalidateQueries({ queryKey: ['eiendommer', prosjekt.id] }),
      klient.invalidateQueries({ queryKey: ['prosjekter'] }),
    ])

  const tillegg = useMutation({
    mutationFn: (matrikkel: Matrikkel) => leggTilEiendom(prosjekt.id, matrikkel),
    onSuccess: async (ny) => {
      await oppdater()
      setValg({ lagret: ny.id })
    },
  })

  function velg(nytt: Valg) {
    tillegg.reset()
    setValg(nytt)
  }

  return (
    <>
      <section className="flex flex-col gap-2 text-sm">
        <h2 className="text-base font-semibold">Eiendommer</h2>
        {eiendommer.isError && (
          <p role="alert" className="text-destructive">
            Får ikke hentet eiendommene
          </p>
        )}
        {eiendommer.data?.length === 0 && <p className="text-muted-foreground">Ingen eiendommer ennå.</p>}
        <ul aria-label="Eiendommer i prosjektet" className="flex flex-col gap-1">
          {lagrede.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                aria-pressed={e.id === valgtLagret?.id}
                className="w-full cursor-pointer rounded-md border px-2 py-1 text-left hover:bg-muted aria-pressed:bg-muted"
                onClick={() => velg({ lagret: e.id })}
              >
                {matrikkeltekst(e)}
                <span className="block text-xs text-muted-foreground">{e.adresser[0] ?? 'Ingen adresse'}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {valgtLagret && (
        <EiendomInfo eiendom={valgtLagret} kommunenavn={prosjekt.kommunenavn} hentet={valgtLagret.hentet}>
          <RemoveEiendom
            key={valgtLagret.id}
            prosjektId={prosjekt.id}
            eiendom={valgtLagret}
            onFjernet={async () => {
              setValg(null)
              await oppdater()
            }}
          />
        </EiendomInfo>
      )}

      <EiendomSearch kommunenummer={prosjekt.kommunenummer} onVelg={(treff) => velg({ treff })} />
      <OppslagStatus henter={oppslag.isFetching} feil={oppslag.error} />
      {funnet && (
        <EiendomInfo eiendom={funnet} kommunenavn={funnet.kommunenavn}>
          {finnesFraFør ? (
            <p>Ligger i prosjektet</p>
          ) : (
            <Button disabled={tillegg.isPending} onClick={() => tillegg.mutate(treff!)}>
              Legg til i prosjekt
            </Button>
          )}
          {tillegg.isError && (
            <p role="alert" className="text-destructive">
              Eiendommen ble ikke lagt til{forklaring(tillegg.error) && `. ${forklaring(tillegg.error)}`}
            </p>
          )}
        </EiendomInfo>
      )}
    </>
  )
}

type RemoveProps = { prosjektId: string; eiendom: LagretEiendom; onFjernet: () => Promise<void> }

function RemoveEiendom({ prosjektId, eiendom, onFjernet }: RemoveProps) {
  const [bekrefter, setBekrefter] = useState(false)
  const fjerning = useMutation({ mutationFn: () => fjernEiendom(prosjektId, eiendom.id), onSuccess: onFjernet })

  if (!bekrefter) {
    return (
      <Button variant="outline" onClick={() => setBekrefter(true)}>
        Fjern fra prosjektet
      </Button>
    )
  }
  return (
    <>
      <p>Fjerne {matrikkeltekst(eiendom)}? De lagrede teiggrensene slettes.</p>
      {fjerning.isError && (
        <p role="alert" className="text-destructive">
          Eiendommen ble ikke fjernet
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="destructive" disabled={fjerning.isPending} onClick={() => fjerning.mutate()}>
          Ja, fjern
        </Button>
        <Button variant="outline" onClick={() => setBekrefter(false)}>
          Avbryt
        </Button>
      </div>
    </>
  )
}
