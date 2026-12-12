import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

// OpenLayers trenger en ekte nettleser
vi.mock('@/map/MapView', () => ({ MapView: () => null }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Prosjekt = {
  id: string
  navn: string
  beskrivelse: string | null
  kommunenummer: string | null
  kommunenavn: string | null
  endret: string
  eiendommer: never[]
}

/** Simulert /api/prosjekter som holder prosjektene i minnet. */
function vis(sti = '/', prosjekter: Prosjekt[] = [], feilVedLagring = false) {
  vi.stubGlobal('fetch', async (url: string, valg: RequestInit = {}) => {
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    if (url.endsWith('/analyse')) return new Response(null, { status: 204 })
    if (url === '/api/kommuner' || url.endsWith('/eiendommer') || url.endsWith('/tiltaksdeler')) return Response.json([])
    const id = url.split('/')[3]
    const metode = valg.method ?? 'GET'
    if (metode === 'GET') return Response.json(prosjekter)
    if (feilVedLagring) return new Response(null, { status: 500 })
    if (metode === 'DELETE') {
      prosjekter = prosjekter.filter((p) => p.id !== id)
      return new Response(null, { status: 204 })
    }
    const skjema = JSON.parse(valg.body as string)
    const prosjekt = { id: id ?? '2', kommunenummer: null, kommunenavn: null, eiendommer: [], endret: '2026-11-27T12:00:00Z', ...skjema }
    prosjekter = [prosjekt, ...prosjekter.filter((p) => p.id !== prosjekt.id)]
    return Response.json(prosjekt, { status: id ? 200 : 201 })
  })
  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={klient}>
      <RouterProvider router={createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: [sti] })} />
    </QueryClientProvider>,
  )
}

const mur: Prosjekt = {
  id: '1',
  navn: 'Mur mot veien',
  beskrivelse: 'Støttemur',
  kommunenummer: '4627',
  kommunenavn: 'Askøy',
  endret: '2026-11-26T12:00:00Z',
  eiendommer: [],
}

const skriv = (felt: string, verdi: string) =>
  fireEvent.change(screen.getByLabelText(felt), { target: { value: verdi } })
const trykk = (knapp: string) => fireEvent.click(screen.getByRole('button', { name: knapp }))
const følg = (lenke: string | RegExp) => fireEvent.click(screen.getByRole('link', { name: lenke }))
const overskrift = (navn: string) => screen.findByRole('heading', { name: navn })

test('forsiden viser prosjektene som kort', async () => {
  vis('/', [mur])

  expect(await overskrift('Mur mot veien')).toBeTruthy()
  expect(screen.getByText('Støttemur')).toBeTruthy()
  expect(screen.getByText('Askøy')).toBeTruthy()
  expect(screen.getByText('Sist endret 26. november 2026')).toBeTruthy()
})

test('et nytt prosjekt åpnes når det er opprettet', async () => {
  vis()

  trykk('Nytt prosjekt')
  skriv('Navn', 'Ny mur')
  skriv('Beskrivelse', 'Langs eiendomsgrensen')
  trykk('Opprett prosjekt')

  expect(await overskrift('Ny mur')).toBeTruthy()
  expect(screen.getByText('Langs eiendomsgrensen')).toBeTruthy()
  expect(screen.queryByText(/kommune \(/)).toBeNull()
})

test('et kort åpner prosjektet, og man kan gå tilbake til forsiden', async () => {
  vis('/', [mur])
  await overskrift('Mur mot veien')

  følg(/Mur mot veien/)
  expect(screen.getByRole('button', { name: 'Endre' })).toBeTruthy()

  følg('Alle prosjekter')
  expect(screen.getByRole('button', { name: 'Nytt prosjekt' })).toBeTruthy()
})

test('navnet på et åpent prosjekt kan endres', async () => {
  vis('/prosjekter/1', [mur])
  await overskrift('Mur mot veien')

  trykk('Endre')
  skriv('Navn', 'Mur mot naboen')
  trykk('Lagre')

  expect(await overskrift('Mur mot naboen')).toBeTruthy()
  expect(screen.getByText('Støttemur')).toBeTruthy()
})

test('et prosjekt slettes først etter bekreftelse', async () => {
  vis('/prosjekter/1', [mur])
  await overskrift('Mur mot veien')

  trykk('Slett')
  trykk('Avbryt')
  expect(await overskrift('Mur mot veien')).toBeTruthy()

  trykk('Slett')
  trykk('Ja, slett')
  expect(await screen.findByText('Ingen prosjekter ennå.')).toBeTruthy()
})

test('sier fra når prosjektet ikke blir lagret, og beholder teksten', async () => {
  vis('/', [], true)

  trykk('Nytt prosjekt')
  skriv('Navn', 'Ny mur')
  trykk('Opprett prosjekt')

  expect((await screen.findByRole('alert')).textContent).toBe('Prosjektet ble ikke lagret')
  expect(screen.getByLabelText<HTMLInputElement>('Navn').value).toBe('Ny mur')
})

test('dialogen for nytt prosjekt kan avbrytes', () => {
  vis()

  trykk('Nytt prosjekt')
  trykk('Avbryt')

  expect(screen.queryByRole('dialog')).toBeNull()
})

test('sier fra når prosjektet ikke finnes', async () => {
  vis('/prosjekter/ukjent', [mur])

  expect((await screen.findByText('Prosjektet finnes ikke')).getAttribute('role')).toBe('alert')
})
