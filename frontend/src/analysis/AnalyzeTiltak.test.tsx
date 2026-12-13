import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'
import type { Tiltaksdel } from '@/drawing/api'
import type { Analyse } from './api'

// OpenLayers trenger en ekte nettleser
vi.mock('@/map/MapView', () => ({ MapView: () => null }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const prosjekt = (id: string, navn: string) => ({
  id,
  navn,
  beskrivelse: null,
  kommunenummer: null,
  kommunenavn: null,
  eiendommer: [],
  endret: '2026-11-27T12:00:00Z',
})

const del = (id: string, navn: string): Tiltaksdel => ({
  id, opprettet: '2026-11-27T12:00:00Z', tiltakstype: 'mur', navn, beskrivelse: null,
  oppgittLengde: null, oppgittHøyde: null, oppgittGrunnflate: null, materiale: null, merknad: null,
  geometri: { type: 'linje', koordinater: [[0, 0], [10, 0]] },
})

const funn = (tiltaksdelId: string, tiltaksdelNavn: string, tekst: string): Analyse['funn'][number] => ({
  tiltaksdelId, tiltaksdelNavn, sjekk: 'nabogrense', merkelapp: 'verifisert faktum', tekst,
  kilde: 'Kartverket eiendom/v1', hentet: '2026-11-27T12:00:00Z', råVerdi: 2.3,
})

const nabogrenseOk = { id: 'nabogrense', navn: 'Nabogrense', status: 'ok', årsak: null } as const

function vis(
  deler: Tiltaksdel[] = [],
  svar: () => Response | Promise<Response> = () => Response.json(analyse()),
  lagretAnalyse?: Analyse,
) {
  const kall: { metode: string; url: string }[] = []
  let lagret: Response | null = lagretAnalyse ? Response.json(lagretAnalyse) : null
  vi.stubGlobal('fetch', async (url: string, valg: RequestInit = {}) => {
    kall.push({ metode: valg.method ?? 'GET', url })
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    if (url === '/api/prosjekter') return Response.json([prosjekt('1', 'Mur mot veien'), prosjekt('2', 'Garasjen')])
    if (url === '/api/prosjekter/1/analyse' && valg.method === 'POST') {
      const nytt = await svar()
      if (nytt.ok) lagret = nytt.clone()
      return nytt
    }
    if (url === '/api/prosjekter/1/analyse') return lagret ? lagret.clone() : new Response(null, { status: 204 })
    if (url === '/api/prosjekter/1/tiltaksdeler') return Response.json(deler)
    return Response.json([])
  })
  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const ruter = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: ['/prosjekter/1'] })
  render(
    <QueryClientProvider client={klient}>
      <RouterProvider router={ruter} />
    </QueryClientProvider>,
  )
  return { ruter, kall }
}

function analyse(delta: Partial<Analyse> = {}): Analyse {
  return { utført: '2026-11-27T12:00:00Z', sjekker: [nabogrenseOk], funn: [], utdatert: false, ...delta }
}

const analyser = async () => fireEvent.click(await screen.findByRole('button', { name: 'Analyser tiltak' }))

test('«Analyser tiltak» kjører analysen i backend og viser funnene per tiltaksdel i høyre kolonne', async () => {
  const { kall } = vis([del('t1', 'Mur 1'), del('t2', 'Garasje')], () =>
    Response.json(
      analyse({
        funn: [
          funn('t1', 'Mur 1', '2,3 m til nabogrensen. Kildens nøyaktighetsklasse: Gult.'),
          funn('t2', 'Garasje', 'Ligger utenfor teigkopiene i prosjektet.'),
        ],
      }),
    ),
  )
  await screen.findByRole('button', { name: /Mur 1/ })
  expect(screen.queryByRole('region', { name: 'Funn' })).toBeNull()

  await analyser()

  const funnene = await screen.findByRole('region', { name: 'Funn' })
  expect(kall).toContainEqual({ metode: 'POST', url: '/api/prosjekter/1/analyse' })
  const mur = within(within(funnene).getByRole('group', { name: 'Mur 1' }))
  mur.getByText('2,3 m til nabogrensen. Kildens nøyaktighetsklasse: Gult.')
  mur.getByText('verifisert faktum')
  mur.getByText(/Kartverket eiendom\/v1/)
  mur.getByText(/27\. november 2026/)
  within(funnene).getByText('Ligger utenfor teigkopiene i prosjektet.')
  expect(screen.queryByText(/Analyse er ikke tilgjengelig ennå/)).toBeNull()
})

test('et klikk på en tiltaksdel i funnene velger den', async () => {
  vis([del('t1', 'Mur 1'), del('t2', 'Garasje')], () =>
    Response.json(analyse({ funn: [funn('t2', 'Garasje', 'Ligger utenfor teigkopiene i prosjektet.')] })),
  )
  await analyser()
  const funnene = await screen.findByRole('region', { name: 'Funn' })

  fireEvent.click(within(funnene).getByRole('button', { name: 'Garasje' }))

  await waitFor(() => {
    const liste = screen.getByRole('list', { name: 'Tiltaksdeler i prosjektet' })
    expect(within(liste).getByRole('button', { name: /Garasje/ }).getAttribute('aria-pressed')).toBe('true')
  })
})

test('en sjekk som ikke ble kontrollert, vises med årsak, og resten av funnene står', async () => {
  vis([del('t1', 'Mur 1')], () =>
    Response.json(
      analyse({
        sjekker: [
          nabogrenseOk,
          { id: 'sjø', navn: 'Sjø', status: 'ikke kontrollert', årsak: 'Får ikke svar fra Kartverket' },
          { id: 'radon', navn: 'Radon', status: 'feil', årsak: 'Sjekken feilet' },
        ],
        funn: [funn('t1', 'Mur 1', '2,3 m til nabogrensen.')],
      }),
    ),
  )
  await analyser()

  const funnene = await screen.findByRole('region', { name: 'Funn' })
  within(funnene).getByText('2,3 m til nabogrensen.')
  within(funnene).getByText('Sjø: ikke kontrollert. Får ikke svar fra Kartverket')
  within(funnene).getByText('Radon: feil. Sjekken feilet')
})

test('en tiltaksdel uten funn står med «Ingen funn»', async () => {
  vis([del('t1', 'Mur 1')])
  await analyser()

  const mur = await screen.findByRole('group', { name: 'Mur 1' })
  within(mur).getByText('Ingen funn')
})

test('feiler selve analysen, står det i høyre kolonne og man kan prøve igjen', async () => {
  let kall = 0
  vis([del('t1', 'Mur 1')], () =>
    ++kall === 1 ? Response.json({ title: 'x' }, { status: 500 }) : Response.json(analyse()),
  )
  await analyser()

  await screen.findByText('Analysen feilet')
  await analyser()
  await screen.findByRole('region', { name: 'Funn' })
  expect(screen.queryByText('Analysen feilet')).toBeNull()
})

test('siste lagrede analyse vises når prosjektet åpnes, uten at man trykker «Analyser tiltak»', async () => {
  const { kall } = vis([del('t1', 'Mur 1')], undefined, analyse({ funn: [funn('t1', 'Mur 1', '2,3 m til nabogrensen.')] }))

  const funnene = await screen.findByRole('region', { name: 'Funn' })

  within(funnene).getByText('2,3 m til nabogrensen.')
  expect(kall.filter((k) => k.metode === 'POST')).toEqual([])
})

test('funnene står igjen når man har vært i et annet prosjekt, og en ny analyse overskriver dem', async () => {
  const { ruter } = vis([del('t1', 'Mur 1')], () =>
    Response.json(analyse({ funn: [funn('t1', 'Mur 1', 'Ny analyse')] })),
  )
  await analyser()
  await screen.findByText('Ny analyse')

  await act(() => ruter.navigate('/prosjekter/2'))
  await act(() => ruter.navigate('/prosjekter/1'))

  await screen.findByText('Ny analyse')
  expect(screen.getAllByRole('region', { name: 'Funn' })).toHaveLength(1)
})

test('et prosjekt uten tiltaksdeler får en tydelig melding i stedet for funn', async () => {
  vis([])
  await analyser()

  const funnene = await screen.findByRole('region', { name: 'Funn' })
  within(funnene).getByText('Prosjektet har ingen tiltaksdeler å analysere. Tegn en tiltaksdel først.')
  expect(within(funnene).queryByText('Ingen funn')).toBeNull()
})

test('et prosjekt uten teigkopier sier det tydelig, og tiltaksdelene vises likevel', async () => {
  vis([del('t1', 'Mur 1')], () =>
    Response.json(
      analyse({
        sjekker: [{ ...nabogrenseOk, status: 'ikke kontrollert', årsak: 'Prosjektet har ingen teigkopier' }],
      }),
    ),
  )
  await analyser()

  const funnene = await screen.findByRole('region', { name: 'Funn' })
  within(funnene).getByText('Nabogrense: ikke kontrollert. Prosjektet har ingen teigkopier')
  within(funnene).getByRole('group', { name: 'Mur 1' })
})

test('en utdatert analyse vises med «Utdatert», og en ny analyse fjerner merkingen', async () => {
  vis([del('t1', 'Mur 1')], undefined, analyse({ utdatert: true, funn: [funn('t1', 'Mur 1', '2,3 m til nabogrensen.')] }))

  const funnene = await screen.findByRole('region', { name: 'Funn' })
  within(funnene).getByText(/^Utdatert/)
  within(funnene).getByText('2,3 m til nabogrensen.')

  await analyser()

  await waitFor(() => expect(within(screen.getByRole('region', { name: 'Funn' })).queryByText(/^Utdatert/)).toBeNull())
})

test('en analyse som ikke er utdatert, vises uten «Utdatert»', async () => {
  vis([del('t1', 'Mur 1')], undefined, analyse())

  const funnene = await screen.findByRole('region', { name: 'Funn' })

  expect(within(funnene).queryByText(/^Utdatert/)).toBeNull()
})

test('et prosjekt uten tiltaksdeler eller teigkopier sier det før man analyserer', async () => {
  vis([])
  await screen.findByText('Prosjektet har ingen tiltaksdeler å analysere. Tegn en tiltaksdel først.')
  cleanup()

  vis([del('t1', 'Mur 1')])
  await screen.findByText('Prosjektet har ingen teigkopier å måle mot. Legg til en eiendom først.')
})

test('en feilet sjekk viser årsaken, og to funn med lik tekst får hver sin plass', async () => {
  vis([del('t1', 'Mur 1')], () =>
    Response.json(
      analyse({
        sjekker: [{ id: 'radon', navn: 'Radon', status: 'feil', årsak: 'Sjekken feilet: InvalidOperationException' }],
        funn: [funn('t1', 'Mur 1', 'Lik tekst'), funn('t1', 'Mur 1', 'Lik tekst')],
      }),
    ),
  )
  await analyser()

  const funnene = await screen.findByRole('region', { name: 'Funn' })
  within(funnene).getByText('Radon: feil. Sjekken feilet: InvalidOperationException')
  expect(within(funnene).getAllByText('Lik tekst')).toHaveLength(2)
})
