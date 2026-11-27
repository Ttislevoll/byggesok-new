import { useMutation, useQuery } from '@tanstack/react-query'
import { Fragment, useCallback, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { forklaring } from '@/lib/request'
import { useMapContent } from '@/map/mapContent'
import {
  hentPunkt,
  matrikkeltekst,
  sammeEiendom,
  type Eiendom,
  type Matrikkel,
  type NyEiendom,
  type Teig,
} from './api'
import { EiendomInfo } from './EiendomInfo'
import { EiendomPopup } from './EiendomPopup'
import { EiendomSearch } from './EiendomSearch'
import { OppslagStatus } from './OppslagStatus'
import { tilleggsnøkkel, useOppslag } from './queries'

/** En eiendom som er lagt til, lagret eller på vei inn i et nytt prosjekt. */
export type TillagtEiendom = Eiendom & { id: string; hentet?: string }

type Props = {
  eiendommer: TillagtEiendom[]
  /** Eiendommene er lest inn, så kartet kan zoome til dem */
  lastet: boolean
  listefeil?: boolean
  kommunenummer: string | null
  kommunenavn: string | null
  leggTil: (ny: NyEiendom) => Promise<{ teiger: Teig[] }>
  /** Vises på hver rad i listen */
  radhandling?: (eiendom: TillagtEiendom) => ReactNode
  /** Vises under informasjonen om en valgt eiendom i listen */
  infohandling?: (eiendom: TillagtEiendom, lukk: () => void) => ReactNode
}

type Valg = { treff: Matrikkel } | { lagret: string } | null

const ingen: never[] = []

/** Liste, søk og valg i kartet for eiendommene i et prosjekt. */
export function EiendomPanel({ eiendommer, lastet, listefeil, kommunenummer, kommunenavn, leggTil, ...handlinger }: Props) {
  const [valg, setValg] = useState<Valg>(null)
  const [punkt, setPunkt] = useState<number[] | null>(null)
  const [fremhevet, setFremhevet] = useState<string | null>(null)
  const [utsnitt, setUtsnitt] = useState<Teig[] | null>(null)
  // Nytt nummer gir et tomt søkefelt
  const [søkNummer, setSøkNummer] = useState(0)
  const [boks] = useState(() => document.createElement('div'))

  const treff = valg && 'treff' in valg ? valg.treff : null
  const oppslag = useOppslag(treff)
  const funnet = treff ? oppslag.data : undefined
  const valgtLagret = valg && 'lagret' in valg ? eiendommer.find((e) => e.id === valg.lagret) : undefined
  const iPunktet = useQuery({
    queryKey: ['punkt', punkt],
    queryFn: () => hentPunkt(punkt!),
    enabled: punkt !== null,
    retry: false,
  })
  const finnes = (m: Matrikkel) => eiendommer.some((e) => sammeEiendom(e, m))

  const tillegg = useMutation({
    mutationKey: tilleggsnøkkel,
    mutationFn: leggTil,
    onMutate: () => ({ valg, punkt }),
    onSuccess: ({ teiger }, ny, før) => {
      // Fra kartet blir utsnittet stående, så man kan klikke på naboene
      if (ny.kilde === 'kart') return
      // Har brukeren valgt noe annet mens vi ventet, får det stå
      if (før.valg !== valg || før.punkt !== punkt) return
      setValg(null)
      setSøkNummer((nummer) => nummer + 1)
      setUtsnitt([...teiger])
    },
  })

  function leggTilFra(kilde: NyEiendom['kilde'], { kommunenummer, gnr, bnr, festenr }: Matrikkel) {
    tillegg.mutate({ kommunenummer, gnr, bnr, festenr, kilde })
  }

  // Rydder bort en gammel feil. Et pågående tillegg nullstilles ikke.
  const { isError, reset } = tillegg
  const glemFeil = useCallback(() => {
    if (isError) reset()
  }, [isError, reset])

  function velg(nytt: Valg) {
    glemFeil()
    setPunkt(null)
    setValg(nytt)
  }

  // Zoomer til et søketreff når teigene er hentet. Ny liste, så det skjer også når samme treff velges igjen.
  const [zoometTil, setZoometTil] = useState<Valg>(null)
  if (funnet && zoometTil !== valg) {
    setZoometTil(valg)
    setUtsnitt([...funnet.teiger])
  }

  // Et åpnet prosjekt zoomer til eiendommene sine, én gang
  const [startet, setStartet] = useState(false)
  if (lastet && !startet) {
    setStartet(true)
    if (eiendommer.length) setUtsnitt(eiendommer.flatMap((e) => e.teiger))
  }

  const lagrede = useMemo(() => eiendommer.map(({ id, teiger }) => ({ id, teiger })), [eiendommer])
  const forhåndsvisning = useMemo(
    () => (punkt ? iPunktet.data?.flatMap((e) => e.teiger) : funnet?.teiger) ?? ingen,
    [punkt, iPunktet.data, funnet],
  )
  const onKlikk = useCallback(
    (koordinat: number[]) => {
      glemFeil()
      setValg(null)
      setPunkt(koordinat)
    },
    [glemFeil, setValg, setPunkt],
  )
  useMapContent({
    lagrede,
    forhåndsvisning,
    utsnitt,
    fremhevet,
    boks: useMemo(() => (punkt ? { posisjon: punkt, element: boks } : null), [punkt, boks]),
    onKlikk,
    onHover: setFremhevet,
  })

  const liste = (
    <section key="liste" className="flex flex-col gap-2 text-sm">
      <h2 className="text-base font-semibold">Eiendommer</h2>
      {listefeil && (
        <p role="alert" className="text-destructive">
          Får ikke hentet eiendommene
        </p>
      )}
      {lastet && eiendommer.length === 0 && <p className="text-muted-foreground">Ingen eiendommer ennå.</p>}
      <ul aria-label="Eiendommer i prosjektet" className="flex flex-col gap-1">
        {eiendommer.map((e) => (
          <li
            key={e.id}
            data-fremhevet={e.id === fremhevet}
            className="flex items-center gap-2 rounded-md border bg-background data-[fremhevet=true]:border-primary data-[fremhevet=true]:bg-muted"
            onPointerEnter={() => setFremhevet(e.id)}
            onPointerLeave={() => setFremhevet(null)}
          >
            <button
              type="button"
              aria-pressed={e.id === valgtLagret?.id}
              className="flex-1 cursor-pointer rounded-md px-2 py-1 text-left hover:bg-muted aria-pressed:bg-muted"
              onClick={() => {
                velg({ lagret: e.id })
                setUtsnitt([...e.teiger])
              }}
            >
              {matrikkeltekst(e)}
              <span className="block text-xs text-muted-foreground">{e.adresser[0] ?? 'Ingen adresse'}</span>
            </button>
            {handlinger.radhandling?.(e)}
          </li>
        ))}
      </ul>
    </section>
  )
  const valgtInfo = valgtLagret && (
    <EiendomInfo key="valgt" eiendom={valgtLagret} kommunenavn={kommunenavn} hentet={valgtLagret.hentet}>
      {handlinger.infohandling?.(valgtLagret, () => setValg(null))}
    </EiendomInfo>
  )
  const søk = (
    <Fragment key="søk">
      <EiendomSearch
        key={søkNummer}
        kommunenummer={kommunenummer}
        finnes={finnes}
        opptatt={tillegg.isPending}
        onVelg={(treff) => velg({ treff })}
        onLeggTil={(treff) => leggTilFra('søk', treff)}
      />
      {tillegg.isError && (
        <p role="alert" className="text-sm text-destructive">
          Eiendommen ble ikke lagt til{forklaring(tillegg.error) && `. ${forklaring(tillegg.error)}`}
        </p>
      )}
      <OppslagStatus henter={oppslag.isFetching} feil={oppslag.error} />
      {funnet && (
        <EiendomInfo eiendom={funnet} kommunenavn={funnet.kommunenavn}>
          {finnes(funnet) ? (
            <p>Ligger i prosjektet</p>
          ) : (
            <Button disabled={tillegg.isPending} onClick={() => leggTilFra('søk', funnet)}>
              Legg til i prosjekt
            </Button>
          )}
        </EiendomInfo>
      )}
    </Fragment>
  )
  // Uten eiendommer står søket øverst. Nøklene gjør at søket beholder teksten når det flytter seg.
  const tom = lastet && eiendommer.length === 0

  return (
    <>
      {tom ? [søk, liste] : [liste, valgtInfo, søk]}

      {punkt &&
        createPortal(
          <EiendomPopup
            henter={iPunktet.isFetching}
            feil={iPunktet.error}
            eiendommer={iPunktet.data}
            kommunenummer={kommunenummer}
            finnes={finnes}
            opptatt={tillegg.isPending}
            onLeggTil={(e) => leggTilFra('kart', e)}
            onLukk={() => setPunkt(null)}
          />,
          boks,
        )}
    </>
  )
}
