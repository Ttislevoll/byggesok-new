import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'
import type { MapContent } from '@/map/mapContent'

// OpenLayers trenger en ekte nettleser. Her vises bare hva kartet har fått.
vi.mock('@/map/MapView', () => ({
  MapView: ({ lagrede, forhåndsvisning }: MapContent) => (
    <p data-testid="kart">
      {lagrede.length} lagrede, {forhåndsvisning.length} i forhåndsvisning
    </p>
  ),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const matrikkel = { kommunenummer: '4627', gnr: 8, bnr: 900, festenr: 0 }
const teig = {
  koordinater: [[[291074, 6704324], [291067, 6704319], [291061, 6704330], [291074, 6704324]]],
  nøyaktighetsklasse: 'Gult',
  flereMatrikkelenheter: false,
  uregistrertJordsameie: false,
}
const eiendom = { ...matrikkel, adresser: ['Kleppevegen 100'], teiger: [teig] }
const lagret = { ...eiendom, id: 'e1', hentet: '2026-11-27T12:00:00Z' }

/** Simulert backend med ett prosjekt. */
function vis(sti: string, { harEiendom = false, kildenSvikter = false } = {}) {
  const kall: { metode: string; url: string; innhold?: unknown }[] = []
  let eiendommer = harEiendom ? [lagret] : []
  const prosjekt = () => ({
    id: '1',
    navn: 'Mur mot veien',
    beskrivelse: null,
    kommunenummer: eiendommer.length ? '4627' : null,
    kommunenavn: eiendommer.length ? 'Askøy' : null,
    endret: '2026-11-27T12:00:00Z',
    eiendommer,
  })

  vi.stubGlobal('fetch', async (url: string, valg: RequestInit = {}) => {
    const metode = valg.method ?? 'GET'
    kall.push({ metode, url, innhold: valg.body && JSON.parse(valg.body as string) })
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    if (url === '/api/kommuner')
      return Response.json([{ kommunenummer: '4627', kommunenavn: 'Askøy', fylkesnavn: 'Vestland' }])
    if (url.startsWith('/api/eiendommer/adresser'))
      return Response.json({
        antall: 448,
        treff: [{ ...matrikkel, adressetekst: 'Kleppevegen 100', postnummer: '5308', poststed: 'KLEPPESTØ' }],
      })
    if (url.startsWith('/api/eiendommer/')) return Response.json({ ...eiendom, kommunenavn: 'Askøy' })
    if (metode === 'POST' && kildenSvikter)
      return Response.json({ title: 'Får ikke svar fra Kartverket' }, { status: 502 })
    if (url === '/api/prosjekter/1/eiendommer') {
      if (metode === 'GET') return Response.json(eiendommer)
      eiendommer = [lagret]
      return Response.json(lagret, { status: 201 })
    }
    if (metode === 'DELETE') {
      eiendommer = []
      return new Response(null, { status: 204 })
    }
    if (metode === 'POST') return Response.json(prosjekt(), { status: 201 })
    return Response.json([prosjekt()])
  })

  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={klient}>
      <MemoryRouter initialEntries={[sti]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return kall
}

const trykk = (navn: string) => fireEvent.click(screen.getByRole('button', { name: navn }))
const kart = () => screen.getByTestId('kart').textContent
const info = () => screen.findByRole('region', { name: 'Eiendomsinfo' })

async function velgAdresse() {
  const felt = screen.getByRole('combobox', { name: 'Adresse' })
  fireEvent.change(felt, { target: { value: 'Kleppev' } })
  await within(screen.getByRole('listbox', { name: 'Adressetreff' })).findByRole('option')
  fireEvent.keyDown(felt, { key: 'ArrowDown' })
  fireEvent.keyDown(felt, { key: 'Enter' })
  await info()
}

test('et valgt adresseforslag forhåndsvises og lagres først med «Legg til»', async () => {
  const kall = vis('/prosjekter/1')
  await screen.findByText('Ingen eiendommer ennå.')

  await velgAdresse()

  expect(within(await info()).getByText('Gult')).toBeTruthy()
  expect(kart()).toBe('0 lagrede, 1 i forhåndsvisning')
  expect(kall.some((k) => k.metode === 'POST')).toBe(false)

  trykk('Legg til i prosjekt')

  expect(await screen.findByRole('button', { name: 'Fjern fra prosjektet' })).toBeTruthy()
  expect(kart()).toBe('1 lagrede, 0 i forhåndsvisning')
  expect(kall.find((k) => k.metode === 'POST')!.innhold).toEqual(matrikkel)
})

test('søker ikke før det er skrevet tre tegn, og viser totalt antall treff', async () => {
  const kall = vis('/prosjekter/ny')
  const felt = screen.getByRole('combobox', { name: 'Adresse' })

  fireEvent.change(felt, { target: { value: 'Kl' } })
  await new Promise((ferdig) => setTimeout(ferdig, 400))
  expect(kall.some((k) => k.url.includes('adresser'))).toBe(false)

  fireEvent.change(felt, { target: { value: 'Kle' } })
  expect(await screen.findByText('Viser 1 av 448 treff. Skriv mer for å avgrense.')).toBeTruthy()
})

test('matrikkelsøket slår opp eiendommen i valgt kommune', async () => {
  const kall = vis('/prosjekter/ny')
  await screen.findByRole('option', { name: 'Askøy (4627, Vestland)' })

  fireEvent.change(screen.getByLabelText('Kommune'), { target: { value: '4627' } })
  fireEvent.change(screen.getByLabelText('Gnr'), { target: { value: '8' } })
  fireEvent.change(screen.getByLabelText('Bnr'), { target: { value: '900' } })
  trykk('Søk')
  await info()

  expect(kall.some((k) => k.url === '/api/eiendommer/4627/8/900/0')).toBe(true)
})

test('kommunen er låst og søket begrenset når prosjektet har en eiendom', async () => {
  const kall = vis('/prosjekter/1', { harEiendom: true })
  await screen.findByRole('button', { name: /4627-8\/900/ })
  expect(screen.getByLabelText<HTMLSelectElement>('Kommune').disabled).toBe(true)

  await velgAdresse()

  expect(kall.some((k) => k.url.includes('kommunenummer=4627'))).toBe(true)
  expect(screen.getByText('Ligger i prosjektet')).toBeTruthy()
})

test('valgt eiendom følger med når prosjektet opprettes', async () => {
  const kall = vis('/prosjekter/ny')
  await velgAdresse()
  expect(screen.getByText('Legges til: 4627-8/900')).toBeTruthy()

  fireEvent.change(screen.getByLabelText('Navn'), { target: { value: 'Ny mur' } })
  trykk('Opprett prosjekt')
  await screen.findByRole('heading', { name: 'Mur mot veien' })

  expect(kall.find((k) => k.metode === 'POST')!.innhold).toMatchObject({ navn: 'Ny mur', eiendom: matrikkel })
})

test('sier hvorfor eiendommen ikke ble lagt til', async () => {
  vis('/prosjekter/1', { kildenSvikter: true })
  await screen.findByText('Ingen eiendommer ennå.')
  await velgAdresse()

  trykk('Legg til i prosjekt')

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Eiendommen ble ikke lagt til. Får ikke svar fra Kartverket',
  )
})

test('en eiendom fjernes først etter bekreftelse', async () => {
  vis('/prosjekter/1', { harEiendom: true })
  fireEvent.click(await screen.findByRole('button', { name: /4627-8\/900/ }))
  expect(within(await info()).getByText('27. november 2026')).toBeTruthy()

  trykk('Fjern fra prosjektet')
  trykk('Avbryt')
  trykk('Fjern fra prosjektet')
  trykk('Ja, fjern')

  expect(await screen.findByText('Ingen eiendommer ennå.')).toBeTruthy()
  expect(kart()).toBe('0 lagrede, 0 i forhåndsvisning')
})

test('kortet viser kommune og adresse', async () => {
  vis('/', { harEiendom: true })

  expect(await screen.findByText('Kleppevegen 100')).toBeTruthy()
  expect(screen.getByText('Askøy')).toBeTruthy()
})
