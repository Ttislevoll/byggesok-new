import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useContext, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { RightColumnContext, useMapContent } from '@/map/mapContent'
import {
  geometrinavn,
  opprettTiltaksdel,
  tiltakstyper,
  type Geometri,
  type Geometritype,
  type NyTiltaksdel,
} from './api'
import { foreslåttNavn, harKryssendeKanter } from './geometry'
import { LeaveWarning } from './LeaveWarning'
import { tiltaksdelvalg } from './queries'
import { SelectedTiltaksdel } from './SelectedTiltaksdel'
import { TiltaksdelDialog } from './TiltaksdelDialog'

const ingen: never[] = []
/** Id i kartet for det som er tegnet, men ikke lagret */
const utkastId = 'ny'

/** Tegning, liste og valg av tiltaksdelene i et prosjekt. */
export function Tiltaksdeler({ prosjektId }: { prosjektId: string }) {
  const klient = useQueryClient()
  const høyre = useContext(RightColumnContext)
  const deler = useQuery(tiltaksdelvalg(prosjektId))
  const [verktøy, setVerktøy] = useState<Geometritype | null>(null)
  const [påbegynt, setPåbegynt] = useState(false)
  /** Tegnet, men ikke lagret */
  const [utkast, setUtkast] = useState<Geometri | null>(null)
  const [valgtId, setValgtId] = useState<string | null>(null)
  const [tegnefeil, setTegnefeil] = useState<string | null>(null)

  const liste = deler.data ?? ingen
  const valgt = liste.find((d) => d.id === valgtId)

  const oppdater = () =>
    Promise.all([
      klient.invalidateQueries({ queryKey: tiltaksdelvalg(prosjektId).queryKey }),
      // «Sist endret» på forsiden
      klient.invalidateQueries({ queryKey: ['prosjekter'] }),
    ])

  const lagring = useMutation({
    mutationFn: (ny: NyTiltaksdel) => opprettTiltaksdel(prosjektId, ny),
    onSuccess: async (lagret) => {
      // Utkastet blir stående til den lagrede er hentet, så tegningen ikke blinker
      await oppdater()
      setUtkast(null)
      setValgtId(lagret.id)
    },
  })

  const onVerktøy = useCallback((nytt: Geometritype | null) => {
    setTegnefeil(null)
    setVerktøy(nytt)
  }, [])
  const onTegnet = useCallback((geometri: Geometri) => {
    setVerktøy(null)
    setPåbegynt(false)
    if (geometri.type === 'flate' && harKryssendeKanter(geometri.koordinater[0])) {
      setTegnefeil('Flaten har kanter som krysser hverandre, og ble ikke tatt med. Tegn den på nytt.')
      return
    }
    setUtkast(geometri)
  }, [])

  const iKartet = useMemo(
    () => [...liste, ...(utkast ? [{ id: utkastId, geometri: utkast }] : [])],
    [liste, utkast],
  )
  const valgtIKartet = utkast ? utkastId : (valgt?.id ?? null)
  useMapContent(
    useMemo(
      () => ({
        tiltaksdeler: iKartet,
        valgtTiltaksdel: valgtIKartet,
        verktøy,
        tegnefeil,
        onVerktøy,
        onPåbegynt: setPåbegynt,
        onTegnet,
        onVelgTiltaksdel: setValgtId,
      }),
      [iKartet, valgtIKartet, verktøy, tegnefeil, onVerktøy, onTegnet],
    ),
  )

  return (
    <>
      <section className="flex flex-col gap-2 text-sm">
        <h2 className="text-base font-semibold">Tiltaksdeler</h2>
        {deler.isError && (
          <p role="alert" className="text-destructive">
            Får ikke hentet tiltaksdelene
          </p>
        )}
        {deler.data?.length === 0 && <p className="text-muted-foreground">Ingen tiltaksdeler ennå.</p>}
        <ul aria-label="Tiltaksdeler i prosjektet" className="flex flex-col gap-1">
          {liste.map((d) => (
            <li key={d.id} className="rounded-md border bg-background">
              <button
                type="button"
                aria-pressed={d.id === valgt?.id}
                className="w-full cursor-pointer rounded-md px-2 py-1 text-left break-words hover:bg-muted aria-pressed:bg-muted"
                onClick={() => setValgtId(d.id)}
              >
                {d.navn}
                <span className="block text-xs text-muted-foreground">
                  {tiltakstyper[d.tiltakstype]} · {geometrinavn[d.geometri.type]}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {høyre &&
        createPortal(
          <section aria-labelledby="valgt-tiltaksdel" className="flex flex-col gap-2 text-sm">
            <h2 id="valgt-tiltaksdel" className="text-base font-semibold">
              Valgt tiltaksdel
            </h2>
            {valgt ? (
              <SelectedTiltaksdel key={valgt.id} prosjektId={prosjektId} tiltaksdel={valgt} onEndret={oppdater} />
            ) : (
              <p className="text-muted-foreground">Ingen tiltaksdel er valgt.</p>
            )}
          </section>,
          høyre,
        )}

      {utkast && (
        <TiltaksdelDialog
          foreslått={foreslåttNavn(liste.map((d) => d.navn))}
          lagrer={lagring.isPending}
          feil={lagring.error}
          onLagre={(skjema) => lagring.mutate({ ...skjema, geometri: utkast })}
          onForkast={() => {
            lagring.reset()
            setUtkast(null)
          }}
        />
      )}
      <LeaveWarning ulagret={påbegynt || utkast !== null} />
    </>
  )
}
