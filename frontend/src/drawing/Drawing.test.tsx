import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'
import type { MapContent } from '@/map/mapContent'
import type { Geometri, Tiltaksdel } from './api'

const linje: Geometri = { type: 'linje', koordinater: [[291074.4212345678, 6704324.16], [291067.29, 6704319.66]] }
const sløyfe: Geometri = { type: 'flate', koordinater: [[[0, 0], [10, 10], [10, 0], [0, 10], [0, 0]]] }

// OpenLayers trenger en ekte nettleser. Her tegnes det med knapper.
vi.mock('@/map/MapView', async () => {
  const { DrawingToolbar } = await import('@/drawing/DrawingToolbar')
  return {
    MapView: (kart: MapContent) => (
      <>
        <p data-testid="kart">
          {kart.tiltaksdeler.length} tegnet, valgt {kart.valgtTiltaksdel ?? 'ingen'}
        </p>
        <p data-testid="start">{kart.startutsnitt?.length ?? 0}</p>
        {kart.onVerktøy && (
          <DrawingToolbar verktøy={kart.verktøy} nærNok melding={kart.tegnefeil} onVelg={kart.onVerktøy} />
        )}
        <button onClick={() => kart.onPåbegynt(true)}>sett første punkt</button>
        <button onClick={() => kart.onTegnet(linje)}>fullfør linjen</button>
        <button onClick={() => kart.onTegnet(sløyfe)}>fullfør sløyfen</button>
        <button onClick={() => kart.onVelgTiltaksdel(kart.tiltaksdeler[0].id)}>klikk på tegningen</button>
      </>
    ),
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const lagret: Tiltaksdel = { id: 't1', tiltakstype: 'mur', navn: 'Mur 1', beskrivelse: null, geometri: linje }

function vis({ deler = [] as Tiltaksdel[], lagringSvikter = false, ventPåLagring = null as Promise<void> | null } = {}) {
  const kall: { metode: string; url: string; innhold?: unknown }[] = []
  const prosjekt = { id: '1', navn: 'Mur mot veien', beskrivelse: null, kommunenummer: null, kommunenavn: null, eiendommer: [], endret: '2026-11-27T12:00:00Z' }

  vi.stubGlobal('fetch', async (url: string, valg: RequestInit = {}) => {
    const metode = valg.method ?? 'GET'
    const innhold = valg.body && JSON.parse(valg.body as string)
    kall.push({ metode, url, innhold })
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    if (url === '/api/prosjekter/1' && metode === 'DELETE') return new Response(null, { status: 204 })
    if (url === '/api/prosjekter') return Response.json([prosjekt])
    if (!url.includes('/tiltaksdeler')) return Response.json([])
    if (metode === 'GET') return Response.json(deler)
    if (lagringSvikter) return Response.json({ title: 'Ugyldig geometri' }, { status: 400 })
    const id = url.split('/')[5]
    if (metode === 'DELETE') deler = deler.filter((d) => d.id !== id)
    if (metode === 'PUT') deler = deler.map((d) => (d.id === id ? { ...d, ...innhold } : d))
    if (metode === 'POST') {
      await ventPåLagring
      const ny = { id: `t${deler.length + 1}`, ...innhold }
      deler = [...deler, ny]
      return Response.json(ny, { status: 201 })
    }
    return new Response(null, { status: 204 })
  })

  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const ruter = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: ['/prosjekter/1'] })
  render(
    <QueryClientProvider client={klient}>
      <RouterProvider router={ruter} />
    </QueryClientProvider>,
  )
  return { kall, ruter }
}

const trykk = (navn: string) => fireEvent.click(screen.getByRole('button', { name: navn }))
const kart = () => screen.getByTestId('kart').textContent
const ferdigLastet = () => screen.findByText('Ingen tiltaksdeler ennå.')
const dialog = () => screen.findByRole('dialog', { name: 'Ny tiltaksdel' })
const rad = () => screen.findByRole('button', { name: /^Mur 1/ })

async function tegnLinje() {
  await ferdigLastet()
  trykk('Linje')
  trykk('sett første punkt')
  trykk('fullfør linjen')
  return dialog()
}

test('en tegning lagres fra dialogen, med foreslått navn og uendrede koordinater', async () => {
  const { kall } = vis()
  const ny = await tegnLinje()
  expect(within(ny).getByLabelText<HTMLInputElement>('Navn').value).toBe('Mur 1')
  expect(kart()).toBe('1 tegnet, valgt ny')
  expect(kall.some((k) => k.metode === 'POST')).toBe(false)

  trykk('Lagre')

  await rad()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(kart()).toBe('1 tegnet, valgt t1')
  expect(kall.find((k) => k.metode === 'POST')!.innhold).toEqual({
    navn: 'Mur 1',
    beskrivelse: null,
    tiltakstype: 'mur',
    geometri: linje,
  })
})

test('verktøyet slås av etter én tegning', async () => {
  vis()
  await ferdigLastet()
  const verktøy = () => screen.getByRole('button', { name: 'Linje' }).getAttribute('aria-pressed')

  trykk('Linje')
  expect(verktøy()).toBe('true')
  trykk('fullfør linjen')
  await dialog()
  trykk('Forkast')

  expect(verktøy()).toBe('false')
})

test('«Forkast» fjerner tegningen uten å lagre', async () => {
  const { kall } = vis()
  await tegnLinje()

  trykk('Forkast')

  expect(screen.queryByRole('dialog')).toBeNull()
  expect(kart()).toBe('0 tegnet, valgt ingen')
  expect(kall.some((k) => k.metode === 'POST')).toBe(false)
})

test('Esc lukker ikke dialogen', async () => {
  vis()
  const ny = await tegnLinje()

  fireEvent.keyDown(ny, { key: 'Escape' })

  expect(screen.getByRole('dialog', { name: 'Ny tiltaksdel' })).toBeTruthy()
})

test('feiler lagringen, blir dialogen stående med forklaringen', async () => {
  vis({ lagringSvikter: true })
  await tegnLinje()

  trykk('Lagre')

  expect((await screen.findByRole('alert')).textContent).toBe('Tiltaksdelen ble ikke lagret. Ugyldig geometri')
  expect(screen.getByRole('dialog', { name: 'Ny tiltaksdel' })).toBeTruthy()
  expect(kart()).toBe('1 tegnet, valgt ny')
})

test('en flate med kryssende kanter avvises før dialogen', async () => {
  vis()
  await ferdigLastet()
  trykk('Flate')

  trykk('fullfør sløyfen')

  expect(screen.getByRole('alert').textContent).toContain('kanter som krysser hverandre')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(kart()).toBe('0 tegnet, valgt ingen')
})

test('en tiltaksdel velges i kartet, og navn og beskrivelse kan endres', async () => {
  const { kall } = vis({ deler: [lagret] })
  await rad()

  trykk('klikk på tegningen')
  const valgt = screen.getByRole('region', { name: 'Valgt tiltaksdel' })
  fireEvent.change(within(valgt).getByLabelText('Navn'), { target: { value: 'Nordmuren' } })
  fireEvent.click(within(valgt).getByRole('button', { name: 'Lagre' }))

  expect(await screen.findByRole('button', { name: /^Nordmuren/ })).toBeTruthy()
  expect(kall.find((k) => k.metode === 'PUT')!.innhold).toEqual({ navn: 'Nordmuren', beskrivelse: null })
})

test('en tiltaksdel velges i listen og slettes etter bekreftelse', async () => {
  vis({ deler: [lagret] })
  fireEvent.click(await rad())

  trykk('Slett tiltaksdelen')
  trykk('Behold')
  trykk('Slett tiltaksdelen')
  trykk('Ja, slett tiltaksdelen')

  await ferdigLastet()
  expect(kart()).toBe('0 tegnet, valgt ingen')
  expect(screen.getByText('Ingen tiltaksdel er valgt.')).toBeTruthy()
})

test('et åpnet prosjekt zoomer til tiltaksdelene', async () => {
  vis({ deler: [lagret] })
  await rad()

  expect(screen.getByTestId('start').textContent).toBe('2')
})

test('man varsles før man forlater en påbegynt tegning', async () => {
  vis()
  await ferdigLastet()
  trykk('Linje')
  trykk('sett første punkt')

  fireEvent.click(screen.getByRole('link', { name: 'Alle prosjekter' }))
  expect(await screen.findByRole('dialog', { name: 'Tegningen er ikke lagret' })).toBeTruthy()
  trykk('Bli her')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('button', { name: 'Linje' })).toBeTruthy()

  fireEvent.click(screen.getByRole('link', { name: 'Alle prosjekter' }))
  await screen.findByRole('dialog')
  trykk('Forlat siden')
  expect(await screen.findByRole('link', { name: /Mur mot veien/ })).toBeTruthy()
})

test('varsler også når dialogen er åpen, både ved tilbake og lukking av fanen', async () => {
  const { ruter } = vis()
  await tegnLinje()

  const lukking = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(lukking)
  expect(lukking.defaultPrevented).toBe(true)

  void ruter.navigate('/')
  expect(await screen.findByRole('dialog', { name: 'Tegningen er ikke lagret' })).toBeTruthy()
})

test('uten påbegynt tegning går man rett videre', async () => {
  vis()
  await ferdigLastet()
  trykk('Linje')

  fireEvent.click(screen.getByRole('link', { name: 'Alle prosjekter' }))

  expect(await screen.findByRole('link', { name: /Mur mot veien/ })).toBeTruthy()
})

test('sletter man prosjektet midt i en tegning, kommer man til forsiden uten varsel', async () => {
  vis()
  await ferdigLastet()
  trykk('Linje')
  trykk('sett første punkt')

  trykk('Slett')
  trykk('Ja, slett')

  expect(await screen.findByRole('button', { name: 'Nytt prosjekt' })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('blir tegningen lagret mens varselet står, går man videre', async () => {
  let fullfør = () => {}
  const { ruter } = vis({ ventPåLagring: new Promise<void>((ferdig) => (fullfør = ferdig)) })
  await tegnLinje()
  trykk('Lagre')
  void ruter.navigate('/')
  await screen.findByRole('dialog', { name: 'Tegningen er ikke lagret' })

  fullfør()

  expect(await screen.findByRole('button', { name: 'Nytt prosjekt' })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})
