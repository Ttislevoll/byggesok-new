import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'
import type { Tiltaksdel } from '@/drawing/api'
import type { MapContent } from '@/map/mapContent'
import type { Forslag, Forslagsliste, LagretEiendom } from './api'

const flyttet = { type: 'linje', koordinater: [[0, 0], [20, 0]] } as const

// OpenLayers trenger en ekte nettleser
vi.mock('@/map/MapView', () => ({
  MapView: (kart: MapContent) => (
    <>
      <p data-testid="utsnitt">{kart.utsnitt ? 'flyttet' : 'urørt'}</p>
      <button onClick={() => kart.onRedigert({ type: 'linje', koordinater: [[0, 0], [20, 0]] })}>dra et punkt</button>
      <button onClick={() => kart.onAngre?.()}>angre i kartet</button>
    </>
  ),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const kabel: Tiltaksdel = {
  id: 't1', opprettet: '2026-11-27T12:00:00Z', tiltakstype: 'mur', navn: 'Mur 1', beskrivelse: null,
  oppgittLengde: null, oppgittHøyde: null, oppgittGrunnflate: null, materiale: null, merknad: null,
  geometri: { type: 'linje', koordinater: [[0, 0], [10, 0]] },
}
const gjerde: Tiltaksdel = { ...kabel, id: 't2', navn: 'Mur 2', opprettet: '2026-11-27T12:00:01Z' }

const forslag = (bnr: number, annet: Partial<Forslag> = {}): Forslag => ({
  kommunenummer: '4627', gnr: 8, bnr, festenr: 0, adresser: [], tiltaksdeler: ['t1'], ...annet,
})
const liste = (...rader: Forslag[]): Forslagsliste => ({ forslag: rader, ufullstendig: false })

type Valg = {
  /** Svaret på forslag, eller null når kilden svikter */
  svar?: () => Forslagsliste | null | Promise<Forslagsliste>
  kommunenummer?: string | null
  /** Alle tillegg svikter, eller bare disse bruksnumrene */
  leggTilSvikter?: boolean | number[]
  /** Holder igjen svaret på et tillegg */
  leggTilVenter?: Promise<void>
}

/** Simulert backend med ett prosjekt og to tiltaksdeler. */
function vis({ svar = () => liste(), kommunenummer = null, leggTilSvikter = false, leggTilVenter }: Valg = {}) {
  const kall: { metode: string; url: string; innhold?: unknown }[] = []
  let eiendommer: LagretEiendom[] = []
  let deler = [kabel, gjerde]
  const prosjekt = () => ({
    id: '1', navn: 'Kabel', beskrivelse: null, kommunenummer, kommunenavn: kommunenummer && 'Askøy',
    endret: '2026-11-27T12:00:00Z', eiendommer,
  })

  vi.stubGlobal('fetch', async (url: string, valg: RequestInit = {}) => {
    const metode = valg.method ?? 'GET'
    const innhold = valg.body && JSON.parse(valg.body as string)
    kall.push({ metode, url, innhold })
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    if (url === '/api/prosjekter') return Response.json([prosjekt()])
    if (url === '/api/prosjekter/1/forslag') {
      const funnet = await svar()
      return funnet
        ? Response.json(funnet)
        : Response.json({ title: 'Får ikke svar fra Kartverket' }, { status: 502 })
    }
    if (url === '/api/prosjekter/1/eiendommer') {
      if (metode === 'GET') return Response.json(eiendommer)
      await leggTilVenter
      if (leggTilSvikter === true || (leggTilSvikter && leggTilSvikter.includes(innhold.bnr))) return Response.json({ title: 'Fant ingen teiggrense' }, { status: 404 })
      const ny = { ...innhold, id: `e${innhold.bnr}`, adresser: [], teiger: [], hentet: '2026-11-27T12:00:00Z' }
      eiendommer = [...eiendommer, ny]
      return Response.json(ny, { status: 201 })
    }
    if (url.includes('/tiltaksdeler')) {
      if (metode === 'PUT') deler = deler.map((d) => (url.endsWith(d.id) ? { ...d, ...innhold } : d))
      return Response.json(metode === 'PUT' ? deler[0] : deler)
    }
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

const seksjon = () => screen.findByRole('region', { name: 'Berørte eiendommer' })
const rader = () => within(screen.getByRole('list', { name: 'Forslag' })).getAllByRole('listitem')
const radtekster = () => rader().map((r) => r.textContent)
const trykk = (navn: string) => fireEvent.click(screen.getByRole('button', { name: navn }))
const hentinger = (kall: ReturnType<typeof vis>) => kall.filter((k) => k.url.endsWith('/forslag')).length

test('forslagene vises med antall, adresse, tiltaksdeler og forbehold', async () => {
  vis({
    svar: () => liste(forslag(6), forslag(900, { adresser: ['Kleppevegen 100'], festenr: 2, tiltaksdeler: ['t1', 't2'] })),
  })

  const boks = await seksjon()

  expect(within(boks).getByRole('heading').textContent).toBe('Berørte eiendommer utenfor prosjektet (2)')
  await waitFor(() =>
    expect(radtekster()).toEqual([
      '4627-8/6Ingen adresseBerøres av Mur 1Legg til',
      '4627-8/900/2Kleppevegen 100Berøres av Mur 1, Mur 2Legg til',
    ]),
  )
  expect(within(boks).getByText('Matrikkelgrensene kan være upresise.')).toBeTruthy()
})

test('«Legg til» lagrer forslaget uten spørsmål, og kartet blir stående', async () => {
  const kall = vis({ svar: () => liste(forslag(6), forslag(900)) })
  await seksjon()

  fireEvent.click(within(rader()[0]).getByRole('button', { name: 'Legg til' }))

  expect(await screen.findByRole('button', { name: /^4627-8\/6/ })).toBeTruthy()
  expect(kall.find((k) => k.metode === 'POST')!.innhold).toEqual({
    kommunenummer: '4627', gnr: 8, bnr: 6, festenr: 0, kilde: 'forslag',
  })
  await waitFor(() => expect(rader()).toHaveLength(1))
  expect(screen.getByTestId('utsnitt').textContent).toBe('urørt')
  await waitFor(() => expect(hentinger(kall)).toBe(2))
})

test('feiler «Legg til», sier raden hvorfor og blir stående', async () => {
  vis({ svar: () => liste(forslag(6)), leggTilSvikter: true })
  await seksjon()

  trykk('Legg til')

  expect((await within(rader()[0]).findByRole('alert')).textContent).toBe(
    'Eiendommen ble ikke lagt til. Fant ingen teiggrense',
  )
})

test('en eiendom i en annen kommune vises uten «Legg til»', async () => {
  vis({ kommunenummer: '4627', svar: () => liste(forslag(6), forslag(1, { kommunenummer: '4601' })) })
  await seksjon()

  const [egen, annen] = rader()

  expect(within(egen).getByRole('button', { name: 'Legg til' })).toBeTruthy()
  expect(within(annen).queryByRole('button', { name: 'Legg til' })).toBeNull()
  expect(within(annen).getByText('Ligger i en annen kommune enn prosjektet')).toBeTruthy()
})

test('uten noe å foreslå er seksjonen skjult', async () => {
  const kall = vis()
  await screen.findByRole('button', { name: /^Mur 1/ })
  await waitFor(() => expect(hentinger(kall)).toBe(1))

  expect(screen.queryByRole('region', { name: 'Berørte eiendommer' })).toBeNull()
})

test('svikter kilden, kan man prøve igjen', async () => {
  let nede = true
  vis({ svar: () => (nede ? null : liste(forslag(6))) })
  expect((await screen.findByRole('alert')).textContent).toBe('Får ikke hentet berørte eiendommer')

  nede = false
  trykk('Prøv igjen')

  await waitFor(() => expect(rader()).toHaveLength(1))
  expect(screen.queryByRole('alert')).toBeNull()
})

test.each([
  ['med forslag', [forslag(6)]],
  ['uten forslag', []],
])('et ufullstendig svar sies tydelig fra om, %s', async (_, funnet) => {
  let ufullstendig = true
  vis({ svar: () => ({ forslag: funnet, ufullstendig }) })
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Svaret er ufullstendig. Det kan være flere berørte eiendommer.',
  )

  ufullstendig = false
  trykk('Prøv igjen')

  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
})

test('manglende adresser sies fra om, ikke som «Ingen adresse»', async () => {
  vis({ svar: () => liste(forslag(6, { adresser: null })) })
  await seksjon()

  expect(within(rader()[0]).getByText('Får ikke hentet adresse')).toBeTruthy()
  expect(screen.queryByText('Ingen adresse')).toBeNull()
  expect(screen.getByRole('button', { name: 'Prøv igjen' })).toBeTruthy()
})

test('listen hentes på nytt etter en lagret endring og etter angre', async () => {
  let funnet = liste(forslag(6))
  const kall = vis({ svar: () => funnet })
  await seksjon()
  fireEvent.click(screen.getByRole('button', { name: /^Mur 1/ }))
  trykk('Endre punkter')

  funnet = liste(forslag(6), forslag(899))
  trykk('dra et punkt')

  await waitFor(() => expect(rader()).toHaveLength(2))
  expect(kall.find((k) => k.metode === 'PUT')!.innhold).toMatchObject({ geometri: flyttet })

  funnet = liste(forslag(6))
  trykk('angre i kartet')

  await waitFor(() => expect(rader()).toHaveLength(1))
})

test('et tregt svar fra før endringen blir ikke stående, og lagringen venter ikke på det', async () => {
  let slipp: (svar: Forslagsliste) => void = () => {}
  let treg = true
  const kall = vis({
    svar: () => (treg ? new Promise<Forslagsliste>((ferdig) => (slipp = ferdig)) : liste(forslag(899))),
  })
  fireEvent.click(await screen.findByRole('button', { name: /^Mur 1/ }))
  await waitFor(() => expect(hentinger(kall)).toBe(1))
  trykk('Endre punkter')

  treg = false
  trykk('dra et punkt')

  await waitFor(() => expect(radtekster()).toEqual([expect.stringContaining('4627-8/899')]))
  slipp(liste(forslag(6)))
  await new Promise((ferdig) => setTimeout(ferdig, 20))
  expect(radtekster()).toEqual([expect.stringContaining('4627-8/899')])
})

const lagtTil = (kall: ReturnType<typeof vis>) =>
  kall.filter((k) => k.metode === 'POST').map((k) => (k.innhold as { bnr: number }).bnr)

test('«Legg til alle» legger til forslagene i prosjektets kommune, og kartet blir stående', async () => {
  const kall = vis({
    kommunenummer: '4627',
    svar: () => liste(forslag(6), forslag(1, { kommunenummer: '4601' }), forslag(900)),
  })
  await seksjon()

  trykk('Legg til alle')

  await waitFor(() => expect(rader()).toHaveLength(1))
  expect(rader()[0].textContent).toContain('4601-8/1')
  expect(lagtTil(kall)).toEqual([6, 900])
  expect(kall.find((k) => k.metode === 'POST')!.innhold).toMatchObject({ kilde: 'forslag' })
  expect(screen.getByTestId('utsnitt').textContent).toBe('urørt')
  expect(screen.queryByRole('button', { name: 'Legg til alle' })).toBeNull()
})

test('det som feiler under «Legg til alle», blir stående med melding, og resten legges til', async () => {
  const kall = vis({ svar: () => liste(forslag(6), forslag(899), forslag(900)), leggTilSvikter: [6, 900] })
  await seksjon()

  trykk('Legg til alle')

  await waitFor(() => expect(lagtTil(kall)).toEqual([6, 899, 900]))
  await waitFor(() => expect(rader()).toHaveLength(2))
  for (const rad of rader()) {
    expect((await within(rad).findByRole('alert')).textContent).toBe(
      'Eiendommen ble ikke lagt til. Fant ingen teiggrense',
    )
  }
})

test.each([
  ['skjult når forslagene ligger i flere', [forslag(6), forslag(1, { kommunenummer: '4601' })], false],
  ['vist når forslagene ligger i én', [forslag(6), forslag(900)], true],
])('uten kommune i prosjektet er «Legg til alle» %s', async (_, funnet, vist) => {
  vis({ svar: () => liste(...funnet) })
  await seksjon()

  expect(screen.queryByRole('button', { name: 'Legg til alle' }) !== null).toBe(vist)
  expect(screen.getAllByRole('button', { name: 'Legg til' })).toHaveLength(2)
})

test('mens «Legg til alle» pågår, kan man ikke legge til mer, og et nytt forsøk rydder bort feilen', async () => {
  const svikter = [6]
  let slipp: () => void = () => {}
  const kall = vis({
    svar: () => liste(forslag(6), forslag(900)),
    leggTilSvikter: svikter,
    leggTilVenter: new Promise<void>((ferdig) => (slipp = ferdig)),
  })
  await seksjon()
  const knapper = () => screen.getAllByRole<HTMLButtonElement>('button', { name: /^Legg til/ })

  trykk('Legg til alle')

  await waitFor(() => expect(knapper().every((k) => k.disabled)).toBe(true))
  // Neste sendes ikke før den forrige har fått svar
  expect(lagtTil(kall)).toEqual([6])
  slipp()
  await waitFor(() => expect(rader()).toHaveLength(1))
  await waitFor(() => expect(knapper().some((k) => k.disabled)).toBe(false))
  expect(screen.getByRole('alert')).toBeTruthy()

  svikter.length = 0
  trykk('Legg til alle')

  await waitFor(() => expect(screen.queryByRole('region', { name: 'Berørte eiendommer' })).toBeNull())
})
