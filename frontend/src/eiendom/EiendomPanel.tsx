import { useMutation, useQuery } from '@tanstack/react-query'
import { useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { forklaring } from '@/lib/request'
import { MapSearchContext, useMapContent } from '@/map/mapContent'
import { AddError } from './AddError'
import {
  bareMatrikkel,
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
import { useOppslag } from './queries'
import { useSuggestionMap, type ForslagIKartet } from './useSuggestionMap'

/** En eiendom som er lagt til i prosjektet. */
export type TillagtEiendom = Eiendom & { id: string; hentet?: string }

type Props = {
  eiendommer: TillagtEiendom[]
  /** Eiendommene er lest inn */
  lastet: boolean
  listefeil?: boolean
  kommunenummer: string | null
  kommunenavn: string | null
  leggTil: (ny: NyEiendom) => Promise<{ teiger: Teig[] }>
  /** Vises under informasjonen om en åpen eiendom i listen */
  infohandling?: (eiendom: TillagtEiendom, lukk: () => void) => ReactNode
  /** Vises nederst: forslagene, som deler kartet og valget med panelet */
  forslagsliste?: (kart: ForslagIKartet) => ReactNode
}

type Valg = { treff: Matrikkel } | { forslag: Matrikkel } | { lagret: string } | null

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
  const søkeplass = useContext(MapSearchContext)

  const valgtForslag = valg && 'forslag' in valg ? valg.forslag : null
  // Et søketreff eller et forslag: begge slås opp, vises og zoomes til
  const treff = valg && 'treff' in valg ? valg.treff : valgtForslag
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

  function leggTilFra(kilde: NyEiendom['kilde'], eiendom: Matrikkel) {
    tillegg.mutate({ ...bareMatrikkel(eiendom), kilde })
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

  // Et valgt forslag som forsvinner fra listen, skal ikke bli stående i kartet
  const glemForslag = useCallback((forslag: Matrikkel) => {
    setValg((nå) => (nå && 'forslag' in nå && sammeEiendom(nå.forslag, forslag) ? null : nå))
  }, [])
  const forslagskart = useSuggestionMap({
    valgt: valgtForslag,
    oppslag,
    velg: (forslag) => velg({ forslag }),
    glem: glemForslag,
  })

  // Zoomer til et søketreff eller forslag når teigene er hentet. Ny liste, så det skjer også når samme treff velges igjen.
  const [zoometTil, setZoometTil] = useState<Valg>(null)
  if (funnet && zoometTil !== valg) {
    setZoometTil(valg)
    setUtsnitt([...funnet.teiger])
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
  const iBoksen = useMemo(() => (punkt ? { posisjon: punkt, element: boks } : null), [punkt, boks])
  const { fremhevedeTeiger } = forslagskart
  useMapContent(
    useMemo(
      () => ({
        lagrede,
        forhåndsvisning,
        utsnitt,
        fremhevet,
        fremhevedeTeiger,
        boks: iBoksen,
        onKlikk,
        onHover: setFremhevet,
      }),
      [lagrede, forhåndsvisning, utsnitt, fremhevet, fremhevedeTeiger, iBoksen, onKlikk],
    ),
  )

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
        {eiendommer.map((e) => {
          const åpen = e.id === valgtLagret?.id
          return (
            <li
              key={e.id}
              data-fremhevet={e.id === fremhevet}
              className="rounded-md border bg-background data-[fremhevet=true]:border-primary data-[fremhevet=true]:bg-muted"
              onPointerEnter={() => setFremhevet(e.id)}
              onPointerLeave={() => setFremhevet(null)}
            >
              <button
                type="button"
                aria-expanded={åpen}
                className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-muted"
                onClick={() => {
                  if (åpen) return velg(null)
                  velg({ lagret: e.id })
                  setUtsnitt([...e.teiger])
                }}
              >
                <span className="flex-1">
                  {matrikkeltekst(e)}
                  <span className="block text-xs text-muted-foreground">{e.adresser[0] ?? 'Ingen adresse'}</span>
                </span>
                <ChevronDown aria-hidden className={`size-4 shrink-0 ${åpen ? 'rotate-180' : ''}`} />
              </button>
              {åpen && (
                <EiendomInfo innfelt eiendom={e} kommunenavn={kommunenavn} hentet={e.hentet}>
                  {handlinger.infohandling?.(e, () => setValg(null))}
                </EiendomInfo>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
  // Ligger oppå kartet, så forhåndsvisningen må kunne lukkes
  const søk = (
    <div className="flex min-h-0 flex-col gap-2 overflow-y-auto rounded-lg border bg-background p-1 shadow-sm">
      <EiendomSearch
        key={søkNummer}
        kommunenummer={kommunenummer}
        finnes={finnes}
        opptatt={tillegg.isPending}
        onVelg={(treff) => velg({ treff })}
        onLeggTil={(treff) => leggTilFra('søk', treff)}
      />
      {tillegg.isError && <AddError forklaring={forklaring(tillegg.error)} />}
      {!valgtForslag && <OppslagStatus henter={oppslag.isFetching} feil={oppslag.error} />}
      {!valgtForslag && funnet && (
        <EiendomInfo eiendom={funnet} kommunenavn={funnet.kommunenavn}>
          {finnes(funnet) ? (
            <p>Ligger i prosjektet</p>
          ) : (
            <Button disabled={tillegg.isPending} onClick={() => leggTilFra('søk', funnet)}>
              Legg til i prosjekt
            </Button>
          )}
          <Button variant="outline" onClick={() => velg(null)}>
            Lukk
          </Button>
        </EiendomInfo>
      )}
    </div>
  )

  return (
    <>
      {liste}
      {handlinger.forslagsliste?.(forslagskart.kart)}
      {søkeplass && createPortal(søk, søkeplass)}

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
