import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ProsjektPanel } from './ProsjektPanel'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Prosjekt = { id: string; navn: string; beskrivelse: string | null; kommunenummer: string }

/** Simulert /api/prosjekter som holder prosjektene i minnet. */
function vis(prosjekter: Prosjekt[] = [], feilVedLagring: boolean | (() => boolean) = false) {
  vi.stubGlobal('fetch', async (url: string, valg: RequestInit = {}) => {
    const id = url.split('/')[3]
    const metode = valg.method ?? 'GET'
    if (metode === 'GET') return Response.json(prosjekter)
    if (typeof feilVedLagring === 'function' ? feilVedLagring() : feilVedLagring) return new Response(null, { status: 500 })
    if (metode === 'DELETE') {
      prosjekter = prosjekter.filter((p) => p.id !== id)
      return new Response(null, { status: 204 })
    }
    const skjema = JSON.parse(valg.body as string)
    const prosjekt = { id: id ?? 'ny', kommunenummer: '4627', ...skjema }
    prosjekter = [prosjekt, ...prosjekter.filter((p) => p.id !== prosjekt.id)]
    return Response.json(prosjekt, { status: id ? 200 : 201 })
  })
  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={klient}>
      <ProsjektPanel />
    </QueryClientProvider>,
  )
}

const mur: Prosjekt = { id: '1', navn: 'Mur mot veien', beskrivelse: 'Støttemur', kommunenummer: '4627' }

const skriv = (felt: string, verdi: string) =>
  fireEvent.change(screen.getByLabelText(felt), { target: { value: verdi } })
const trykk = (knapp: string) => fireEvent.click(screen.getByRole('button', { name: knapp }))
const overskrift = (navn: string) => screen.findByRole('heading', { name: navn })

test('et nytt prosjekt åpnes når det er opprettet', async () => {
  vis()

  skriv('Navn', 'Ny mur')
  skriv('Beskrivelse', 'Langs eiendomsgrensen')
  trykk('Opprett prosjekt')

  expect(await overskrift('Ny mur')).toBeTruthy()
  expect(screen.getByText('Langs eiendomsgrensen')).toBeTruthy()
})

test('et lagret prosjekt kan åpnes og lukkes', async () => {
  vis([mur])

  fireEvent.click(await screen.findByRole('button', { name: 'Mur mot veien' }))
  expect(await overskrift('Mur mot veien')).toBeTruthy()
  expect(screen.getByText('Kommune 4627')).toBeTruthy()

  trykk('Lukk')
  expect(screen.getByRole('button', { name: 'Opprett prosjekt' })).toBeTruthy()
})

test('navnet på et åpent prosjekt kan endres', async () => {
  vis([mur])
  fireEvent.click(await screen.findByRole('button', { name: 'Mur mot veien' }))

  trykk('Endre')
  skriv('Navn', 'Mur mot naboen')
  trykk('Lagre')

  expect(await overskrift('Mur mot naboen')).toBeTruthy()
  expect(screen.getByText('Støttemur')).toBeTruthy()
})

test('et prosjekt slettes først etter bekreftelse', async () => {
  vis([mur])
  fireEvent.click(await screen.findByRole('button', { name: 'Mur mot veien' }))

  trykk('Slett')
  trykk('Avbryt')
  expect(await overskrift('Mur mot veien')).toBeTruthy()

  trykk('Slett')
  trykk('Ja, slett')
  expect(await screen.findByText('Ingen prosjekter ennå.')).toBeTruthy()
})

test('sier fra når prosjektet ikke blir lagret', async () => {
  vis([], true)

  skriv('Navn', 'Ny mur')
  trykk('Opprett prosjekt')

  expect((await screen.findByRole('alert')).textContent).toBe('Prosjektet ble ikke lagret')
  expect(screen.getByLabelText<HTMLInputElement>('Navn').value).toBe('Ny mur')
})

test('teksten beholdes når det andre prosjektet ikke blir lagret', async () => {
  let nede = false
  vis([], () => nede)
  skriv('Navn', 'Første')
  trykk('Opprett prosjekt')
  await overskrift('Første')
  trykk('Lukk')

  nede = true
  skriv('Navn', 'Andre')
  trykk('Opprett prosjekt')

  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.getByLabelText<HTMLInputElement>('Navn').value).toBe('Andre')
})

test('en gammel feilmelding forsvinner når et annet prosjekt åpnes', async () => {
  vis([mur], true)
  skriv('Navn', 'Ny mur')
  trykk('Opprett prosjekt')
  await screen.findByRole('alert')

  trykk('Mur mot veien')
  trykk('Lukk')

  expect(screen.queryByRole('alert')).toBeNull()
})
