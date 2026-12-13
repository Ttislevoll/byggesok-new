import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'
import type { Tiltaksdel } from '@/drawing/api'
import type { LagretEiendom } from '@/eiendom/api'
import type { MapContent } from '@/map/mapContent'
import type { Planforslag, Planforslagsliste } from './api'

// OpenLayers trenger en ekte nettleser
vi.mock('@/map/MapView', () => ({
  MapView: (kart: MapContent) => (
    <button onClick={() => kart.onRedigert({ type: 'linje', koordinater: [[0, 0], [20, 0]] })}>dra et punkt</button>
  ),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const mur: Tiltaksdel = {
  id: 't1', opprettet: '2026-11-27T12:00:00Z', tiltakstype: 'mur', navn: 'Mur 1', beskrivelse: null,
  oppgittLengde: null, oppgittHøyde: null, oppgittGrunnflate: null, materiale: null, merknad: null,
  geometri: { type: 'linje', koordinater: [[0, 0], [10, 0]] },
}
const eiendom: LagretEiendom = {
  id: 'e1', kommunenummer: '4627', gnr: 8, bnr: 900, festenr: 0, adresser: [], teiger: [],
  hentet: '2026-11-27T12:00:00Z',
}

const forslag = (planId: string, annet: Partial<Planforslag> = {}): Planforslag => ({
  kommunenummer: '4627', planId, plannavn: `Plan ${planId}`, slag: 'reguleringsplan', status: 'Planforslag', ...annet,
})
const liste = (...planforslag: Planforslag[]): Planforslagsliste => ({ planforslag, ufullstendig: false })

type Valg = {
  /** Svaret på planforslag, eller null når kilden svikter */
  svar?: () => Planforslagsliste | null | Promise<Planforslagsliste>
  deler?: Tiltaksdel[]
  eiendommer?: LagretEiendom[]
}

/** Simulert backend med ett prosjekt. */
function vis({ svar = () => liste(), deler = [mur], eiendommer = [] }: Valg = {}) {
  const kall: { metode: string; url: string }[] = []
  let lagrede = eiendommer
  const prosjekt = () => ({
    id: '1', navn: 'Hytta', beskrivelse: null, kommunenummer: null, kommunenavn: null,
    endret: '2026-11-27T12:00:00Z', eiendommer: lagrede,
  })

  vi.stubGlobal('fetch', async (url: string, valg: RequestInit = {}) => {
    const metode = valg.method ?? 'GET'
    kall.push({ metode, url })
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    if (url === '/api/prosjekter') return Response.json([prosjekt()])
    if (url === '/api/prosjekter/1/planforslag') {
      const funnet = await svar()
      return funnet
        ? Response.json(funnet)
        : Response.json({ title: 'Får ikke svar fra DiBK' }, { status: 502 })
    }
    if (url === '/api/prosjekter/1/forslag') return Response.json({ forslag: [], ufullstendig: false })
    if (url.startsWith('/api/prosjekter/1/eiendommer')) {
      if (metode === 'DELETE') {
        lagrede = []
        return new Response(null, { status: 204 })
      }
      return Response.json(lagrede)
    }
    if (url.includes('/tiltaksdeler')) return Response.json(metode === 'PUT' ? deler[0] : deler)
    if (url.endsWith('/analyse')) return new Response(null, { status: 204 })
    return Response.json([])
  })

  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={klient}>
      <RouterProvider router={createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: ['/prosjekter/1'] })} />
    </QueryClientProvider>,
  )
  return kall
}

const seksjon = () => screen.findByRole('region', { name: 'Planforslag' })
const skjult = () => screen.queryByRole('region', { name: 'Planforslag' })
const rader = () => within(screen.getByRole('list', { name: 'Planforslag' })).getAllByRole('listitem')
const radtekster = () => rader().map((r) => r.textContent)
const trykk = (navn: string) => fireEvent.click(screen.getByRole('button', { name: navn }))
const hentinger = (kall: ReturnType<typeof vis>) => kall.filter((k) => k.url.endsWith('/planforslag')).length
const pause = () => new Promise((ferdig) => setTimeout(ferdig, 20))

const redigerMur = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /^Mur 1/ }))
  trykk('Endre punkter')
}

test('hvert planforslag vises med navn, plan-ID, slag og planstatus, uten lenker', async () => {
  vis({
    svar: () =>
      liste(
        forslag('499', { plannavn: 'Lønvarden Sør' }),
        forslag('9002', { plannavn: null, slag: 'kommuneplan', status: 'Planlegging igangsatt' }),
      ),
  })

  const boks = await seksjon()

  expect(within(boks).getByRole('heading').textContent).toBe('Planforslag')
  await waitFor(() =>
    expect(radtekster()).toEqual([
      'Lønvarden SørPlan-ID 499 · ReguleringsplanPlanstatus: Planforslag',
      'Uten plannavnPlan-ID 9002 · KommuneplanPlanstatus: Planlegging igangsatt',
    ]),
  )
  expect(within(boks).queryByRole('link')).toBeNull()
  expect(within(boks).getByText('Sjekken tar prøver i punkter og kan bomme på små planområder.')).toBeTruthy()
  expect(within(boks).getByText('Kilde: Direktoratet for byggkvalitet og kommunene')).toBeTruthy()
})

test('uten funn er seksjonen skjult, og det påstås ikke at det ingen planforslag er', async () => {
  const kall = vis()
  await screen.findByRole('button', { name: /^Mur 1/ })
  await waitFor(() => expect(hentinger(kall)).toBe(1))
  await pause()

  expect(skjult()).toBeNull()
  expect(screen.queryByText(/ingen planforslag/i)).toBeNull()
})

test.each([
  ['feil', () => null],
  ['venting', () => new Promise<Planforslagsliste>(() => {})],
])('et tomt prosjekt får ingen seksjon, heller ikke ved %s', async (_, svar) => {
  vis({ svar, deler: [] })
  await screen.findByRole('heading', { name: 'Hytta' })
  await pause()

  expect(skjult()).toBeNull()
})

test('et prosjekt med bare en eiendom sjekkes, og man får vite at sjekken pågår', async () => {
  vis({ svar: () => new Promise<Planforslagsliste>(() => {}), deler: [], eiendommer: [eiendom] })

  expect(within(await seksjon()).getByRole('status').textContent).toBe('Sjekker planforslag …')
})

test('svikter kilden, kan man prøve igjen', async () => {
  let nede = true
  vis({ svar: () => (nede ? null : liste(forslag('499'))) })
  const boks = await seksjon()
  expect((await within(boks).findByRole('alert')).textContent).toBe('Får ikke sjekket planforslag')

  nede = false
  trykk('Prøv igjen')

  await waitFor(() => expect(rader()).toHaveLength(1))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Prøv igjen' })).toBeNull()
})

test.each([
  ['med funn', [forslag('499')]],
  ['uten funn', []],
])('et delvis svar sies tydelig fra om, %s', async (_, funnet) => {
  let ufullstendig = true
  vis({ svar: () => ({ planforslag: funnet, ufullstendig }) })
  expect((await within(await seksjon()).findByRole('alert')).textContent).toBe(
    'Svaret er ufullstendig. Det kan være flere planforslag.',
  )

  ufullstendig = false
  trykk('Prøv igjen')

  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
})

test('sjekken kjøres på nytt etter en lagret endring', async () => {
  let funnet = liste(forslag('499'))
  vis({ svar: () => funnet })
  await seksjon()
  await redigerMur()

  funnet = liste(forslag('499'), forslag('525'))
  trykk('dra et punkt')

  await waitFor(() => expect(rader()).toHaveLength(2))
})

test('sjekken kjøres på nytt når en eiendom fjernes, og et prosjekt som blir tomt mister seksjonen', async () => {
  const kall = vis({ svar: () => liste(forslag('499')), deler: [], eiendommer: [eiendom] })
  await seksjon()

  fireEvent.click(await screen.findByRole('button', { name: /^4627-8\/900/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'Fjern fra prosjektet' }))
  trykk('Ja, fjern')

  await waitFor(() => expect(hentinger(kall)).toBe(2))
  await waitFor(() => expect(skjult()).toBeNull())
})

test('mens sjekken kjøres på nytt sies det fra, og et tregt svar fra før endringen blir ikke stående', async () => {
  let slippGammelt: (svar: Planforslagsliste) => void = () => {}
  let slippNytt: (svar: Planforslagsliste) => void = () => {}
  let antall = 0
  const kall = vis({
    svar: () => {
      antall++
      if (antall === 1) return liste(forslag('1'))
      return new Promise<Planforslagsliste>((ferdig) => {
        if (antall === 2) slippGammelt = ferdig
        else slippNytt = ferdig
      })
    },
  })
  await seksjon()
  await redigerMur()
  trykk('dra et punkt')
  await waitFor(() => expect(hentinger(kall)).toBe(2))
  expect(await screen.findByText('Sjekker planforslag på nytt …')).toBeTruthy()

  trykk('dra et punkt')
  await waitFor(() => expect(hentinger(kall)).toBe(3))
  slippNytt(liste(forslag('3')))
  await waitFor(() => expect(radtekster()).toEqual([expect.stringContaining('Plan 3')]))
  slippGammelt(liste(forslag('2')))
  await pause()

  expect(radtekster()).toEqual([expect.stringContaining('Plan 3')])
  expect(screen.queryByText('Sjekker planforslag på nytt …')).toBeNull()
})

const utdatert = 'Listen er fra før siste sjekk og kan være utdatert.'

test('svikter sjekken etter en endring, merkes radene fra før som mulig utdaterte', async () => {
  let nede = false
  vis({ svar: () => (nede ? null : liste(forslag('499'))) })
  await seksjon()
  await redigerMur()
  expect(screen.queryByText(utdatert)).toBeNull()

  nede = true
  trykk('dra et punkt')

  expect(await screen.findByText(utdatert)).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toBe('Får ikke sjekket planforslag')
  expect(rader()).toHaveLength(1)

  nede = false
  trykk('Prøv igjen')

  await waitFor(() => expect(screen.queryByText(utdatert)).toBeNull())
})
