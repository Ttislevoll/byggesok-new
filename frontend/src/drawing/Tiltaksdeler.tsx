import { useMutation, useQuery } from '@tanstack/react-query'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { RightColumnContext, useMapContent } from '@/map/mapContent'
import { erKommando, iFeltEllerDialog } from '@/lib/keyboard'
import { forklaring } from '@/lib/request'
import {
  geometrinavn,
  tiltakstyper,
  type Geometri,
  type Geometritype,
  type NyTiltaksdel,
  type Redigering,
} from './api'
import { fraTekster } from './fields'
import { foreslåttNavn, krysserSegSelv } from './geometry'
import type { Måletype } from './measure'
import { LeaveWarning } from './LeaveWarning'
import { tiltaksdelvalg } from './queries'
import { SelectedTiltaksdel } from './SelectedTiltaksdel'
import { TiltaksdelDialog } from './TiltaksdelDialog'
import { useFieldDraft } from './useFieldDraft'
import { useTiltaksdelChanges, type Gjenopprettet } from './useTiltaksdelChanges'

const ingen: never[] = []
/** Id i kartet for det som er tegnet, men ikke lagret */
const utkastId = 'ny'

/** Ber om at en tiltaksdel velges. `nr` øker for hver forespørsel, så samme tiltaksdel kan velges igjen. */
export type Valgforespørsel = { id: string; nr: number }

type Props = {
  prosjektId: string
  /** Kalles når man skal arbeide med tiltaksdelene, så de ikke er skjult. Må være stabil. */
  onVisLaget: () => void
  /** Om det tegnes eller redigeres i kartet, så laget ikke kan skjules. Må være stabil. */
  onArbeid: (pågår: boolean) => void
  /** Velger tiltaksdelen som om man hadde klikket på den i listen */
  valgforespørsel?: Valgforespørsel | null
}

/** Tegning, liste og valg av tiltaksdelene i et prosjekt. */
export function Tiltaksdeler({ prosjektId, onVisLaget, onArbeid, valgforespørsel }: Props) {
  const endringer = useTiltaksdelChanges(prosjektId)
  const høyre = useContext(RightColumnContext)
  const deler = useQuery(tiltaksdelvalg(prosjektId))
  const [verktøy, setVerktøy] = useState<Geometritype | null>(null)
  const [måling, setMåling] = useState<Måletype | null>(null)
  const [påbegynt, setPåbegynt] = useState(false)
  /** Tegnet, men ikke lagret */
  const [utkast, setUtkast] = useState<Geometri | null>(null)
  const [valgtId, setValgtId] = useState<string | null>(null)
  const [kartmelding, setKartmelding] = useState<string | null>(null)
  const [redigert, setRedigert] = useState<{ id: string; type: Redigering } | null>(null)
  const [senterPå, setSenterPå] = useState<Geometri | null>(null)
  /** Økes når kartet skal tegnes på nytt fra det som er lagret */
  const [tegnPåNytt, setTegnPåNytt] = useState(0)

  const liste = deler.data ?? ingen
  const valgt = liste.find((d) => d.id === valgtId)

  const redigering = redigert && redigert.id === valgt?.id ? redigert.type : null
  const arbeider = verktøy !== null || redigering !== null
  useEffect(() => onArbeid(arbeider), [arbeider, onArbeid])
  const kladd = useFieldDraft(valgt)
  const ulagredeFelter = kladd.ulagretId !== null
  /** Tiltaksdelen man vil bytte til, mens man spørres om de ulagrede feltene */
  const [bytteTil, setBytteTil] = useState<string | null>(null)

  const bytt = (id: string) => {
    if (id !== valgtId) setRedigert(null)
    setValgtId(id)
  }
  /** All velging går gjennom her, så ulagrede felter ikke forsvinner uten spørsmål */
  const velg = (id: string) => {
    if (ulagredeFelter && id !== kladd.ulagretId) setBytteTil(id)
    else bytt(id)
  }
  const rediger = (type: Redigering | null) => {
    setKartmelding(null)
    if (type) {
      onVisLaget()
      setVerktøy(null)
      setMåling(null)
    }
    setRedigert(type && valgt ? { id: valgt.id, type } : null)
  }

  const lagring = useMutation({
    mutationFn: (ny: NyTiltaksdel) => endringer.opprett(ny),
    onSuccess: (lagret) => {
      setUtkast(null)
      velg(lagret.id)
    },
  })

  const redigerGeometri = (geometri: Geometri) => {
    if (!valgt) return
    if (krysserSegSelv(geometri)) {
      setKartmelding('Flaten har kanter som krysser hverandre, så endringen ble ikke tatt med.')
      setTegnPåNytt((n) => n + 1)
      return
    }
    setKartmelding(null)
    endringer.endre(valgt.id, { geometri }).catch((feil: Error) => {
      setKartmelding(`Endringen ble ikke lagret${forklaring(feil) ? `. ${forklaring(feil)}` : ''}`)
    })
  }

  /** Angre og gjør om viser det de traff */
  const gå = (retning: () => Promise<Gjenopprettet | null>, feilmelding: string) => {
    setKartmelding(null)
    retning().then(
      (traff) => {
        if (!traff) return
        const { tiltaksdel, finnes } = traff
        // Det kan være skrevet noe mens vi ventet
        gjeldende.current.vis(tiltaksdel.id, finnes)
        setSenterPå({ ...tiltaksdel.geometri })
      },
      () => setKartmelding(feilmelding),
    )
  }
  const visTruffet = (id: string, finnes: boolean) => {
    if (finnes) return velg(id)
    setRedigert((forrige) => (forrige?.id === id ? null : forrige))
    // Ble en med ulagrede felter borte, beholdes valget så gjør om henter begge tilbake
    if (!ulagredeFelter) setValgtId(null)
  }
  const opptatt = påbegynt || utkast !== null
  const kanAngre = endringer.kanAngre && !opptatt
  const kanGjøreOm = endringer.kanGjøreOm && !opptatt

  // Kartet og tastaturet får faste funksjoner, som kaller de gjeldende
  const gjeldende = useRef({ redigerGeometri, velg, vis: visTruffet, angre: () => {}, gjørOm: () => {}, kanAngre, kanGjøreOm })
  useEffect(() => {
    gjeldende.current = {
      redigerGeometri,
      velg,
      vis: visTruffet,
      angre: () => gå(endringer.angre, 'Fikk ikke angret'),
      gjørOm: () => gå(endringer.gjørOm, 'Fikk ikke gjort om'),
      kanAngre,
      kanGjøreOm,
    }
  })
  // Hver forespørsel behandles én gang, også når siden tegnes på nytt
  const behandlet = useRef(valgforespørsel?.nr ?? 0)
  useEffect(() => {
    if (!valgforespørsel || valgforespørsel.nr === behandlet.current) return
    behandlet.current = valgforespørsel.nr
    onVisLaget()
    gjeldende.current.velg(valgforespørsel.id)
  }, [valgforespørsel, onVisLaget])

  const [faste] = useState(() => ({
    onRedigert: (geometri: Geometri) => gjeldende.current.redigerGeometri(geometri),
    onFerdig: () => setRedigert(null),
    onVelg: (id: string) => gjeldende.current.velg(id),
    onAngre: () => gjeldende.current.angre(),
    onGjørOm: () => gjeldende.current.gjørOm(),
  }))

  // Satt opp én gang, så den får tastene før tegneverktøyet
  useEffect(() => {
    const tast = (hendelse: KeyboardEvent) => {
      const angre = erKommando(hendelse, 'z') && !hendelse.shiftKey
      const gjørOm = erKommando(hendelse, 'y') || (erKommando(hendelse, 'z') && hendelse.shiftKey)
      if ((!angre && !gjørOm) || iFeltEllerDialog(hendelse)) return
      hendelse.preventDefault()
      // En tast som holdes inne under tegning, skal ikke fortsette inn i det som er lagret
      if (hendelse.repeat) return
      const { kanAngre, kanGjøreOm } = gjeldende.current
      if (angre ? kanAngre : kanGjøreOm) gjeldende.current[angre ? 'angre' : 'gjørOm']()
    }
    window.addEventListener('keydown', tast)
    return () => window.removeEventListener('keydown', tast)
  }, [])

  const onVerktøy = useCallback((nytt: Geometritype | null) => {
    setKartmelding(null)
    if (nytt) {
      onVisLaget()
      setRedigert(null)
      setMåling(null)
    }
    setVerktøy(nytt)
  }, [onVisLaget])
  const onMål = useCallback((ny: Måletype | null) => {
    setKartmelding(null)
    if (ny) {
      setRedigert(null)
      setVerktøy(null)
    }
    setMåling(ny)
  }, [])
  const onTegnet = useCallback((geometri: Geometri) => {
    setVerktøy(null)
    setPåbegynt(false)
    if (krysserSegSelv(geometri)) {
      setKartmelding('Flaten har kanter som krysser hverandre, og ble ikke tatt med. Tegn den på nytt.')
      return
    }
    setUtkast(geometri)
  }, [])

  const iKartet = useMemo(
    () => [...liste, ...(utkast ? [{ id: utkastId, geometri: utkast }] : [])],
    // `tegnPåNytt` gir kartet en ny liste, så en avvist endring forsvinner
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [liste, utkast, tegnPåNytt],
  )
  const valgtIKartet = utkast ? utkastId : (valgt?.id ?? null)
  useMapContent(
    useMemo(
      () => ({
        tiltaksdeler: iKartet,
        valgtTiltaksdel: valgtIKartet,
        verktøy,
        måling,
        onMål,
        kartmelding,
        redigering,
        senterPå,
        onRedigert: faste.onRedigert,
        onFerdig: faste.onFerdig,
        onAngre: kanAngre ? faste.onAngre : null,
        onGjørOm: kanGjøreOm ? faste.onGjørOm : null,
        onVerktøy,
        onPåbegynt: setPåbegynt,
        onTegnet,
        onVelgTiltaksdel: faste.onVelg,
      }),
      [iKartet, valgtIKartet, verktøy, måling, onMål, kartmelding, redigering, senterPå, faste, kanAngre, kanGjøreOm, onVerktøy, onTegnet],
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
                onClick={() => {
                  onVisLaget()
                  velg(d.id)
                }}
              >
                {d.navn}
                <span className="block text-xs text-muted-foreground">
                  {tiltakstyper[d.tiltakstype]} · {geometrinavn[d.geometri.type]}
                </span>
                {d.utenforEiendommene && <span className="block text-xs text-destructive">Utenfor eiendommene</span>}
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
              <SelectedTiltaksdel
                key={valgt.id}
                tiltaksdel={valgt}
                tekster={kladd.tekster!}
                ulagrede={kladd.endret}
                onSkriv={kladd.skriv}
                redigering={redigering}
                låst={opptatt}
                onRediger={rediger}
                onLagre={async () => {
                  const sendt = kladd.tekster!
                  await endringer.endre(valgt.id, fraTekster(sendt))
                  kladd.erLagret(valgt.id, sendt)
                }}
                onSlett={async () => {
                  rediger(null)
                  await endringer.slett(valgt.id)
                  kladd.forkast(valgt.id)
                }}
              />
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
      {bytteTil && (
        <Modal tittel="Forkast endringene?" onLukk={() => setBytteTil(null)}>
          <p>Det du har skrevet{valgt && ` om «${valgt.navn}»`}, er ikke lagret.</p>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              onClick={() => {
                kladd.forkast()
                bytt(bytteTil)
                setBytteTil(null)
              }}
            >
              Forkast
            </Button>
            <Button variant="outline" onClick={() => setBytteTil(null)}>
              Fortsett å redigere
            </Button>
          </div>
        </Modal>
      )}
      <LeaveWarning tegning={opptatt} felter={ulagredeFelter} />
    </>
  )
}
