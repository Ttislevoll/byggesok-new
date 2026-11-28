import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'
import type { Tiltaksdel } from '@/drawing/api'
import type { MapContent } from '@/map/mapContent'

// OpenLayers trenger en ekte nettleser. Her vises bare hvilke lag kartet får beskjed om å vise.
vi.mock('@/map/MapView', async () => {
  const { DrawingToolbar } = await import('@/drawing/DrawingToolbar')
  return {
    MapView: (kart: MapContent) => (
      <>
        <p data-testid="synlige">
          {Object.entries(kart.synlige)
            .filter(([, synlig]) => synlig)
            .map(([lag]) => lag)
            .join(' ')}
        </p>
        {kart.onVerktøy && (
          <DrawingToolbar
            verktøy={kart.verktøy}
            måling={kart.måling}
            onMål={kart.onMål}
            nærNok
            melding={kart.kartmelding}
            onVelg={kart.onVerktøy}
            onAngre={kart.onAngre}
            onGjørOm={kart.onGjørOm}
          />
        )}
      </>
    ),
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const mur: Tiltaksdel = {
  id: 't1',
  opprettet: '2026-11-27T12:00:00Z',
  tiltakstype: 'mur',
  navn: 'Mur 1',
  beskrivelse: null,
  oppgittLengde: null,
  oppgittHøyde: null,
  oppgittGrunnflate: null,
  materiale: null,
  merknad: null,
  geometri: { type: 'linje', koordinater: [[291074, 6704324], [291067, 6704319]] },
}

const prosjekt = (id: string, navn: string) => ({
  id,
  navn,
  beskrivelse: null,
  kommunenummer: null,
  kommunenavn: null,
  eiendommer: [],
  endret: '2026-11-27T12:00:00Z',
})

function vis() {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    if (url === '/api/prosjekter') return Response.json([prosjekt('1', 'Mur mot veien'), prosjekt('2', 'Garasjen')])
    if (url.endsWith('/tiltaksdeler')) return Response.json([mur])
    return Response.json([])
  })
  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const ruter = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: ['/prosjekter/1'] })
  render(
    <QueryClientProvider client={klient}>
      <RouterProvider router={ruter} />
    </QueryClientProvider>,
  )
  return { ruter }
}

const rad = () => screen.findByRole('button', { name: /^Mur 1/ })
const bryter = (navn: string) => screen.getByRole<HTMLInputElement>('checkbox', { name: navn })
const slå = (navn: string) => fireEvent.click(bryter(navn))
const synlige = () => screen.getByTestId('synlige').textContent!.split(' ').filter(Boolean).sort()
const alle = ['eiendommer', 'eiendomsgrenser', 'tiltaksdeler']

test('kartlagene ligger i en seksjon som er lukket fra start, og alle tre er på', async () => {
  vis()
  await rad()

  expect(screen.getByText('Kartlag').closest('details')!.open).toBe(false)
  for (const navn of ['Tiltaksdeler', 'Prosjektets eiendommer', 'Eiendomsgrenser'])
    expect(bryter(navn).checked).toBe(true)
  expect(synlige()).toEqual(alle)
})

test.each([
  ['Eiendomsgrenser', 'eiendomsgrenser'],
  ['Prosjektets eiendommer', 'eiendommer'],
  ['Tiltaksdeler', 'tiltaksdeler'],
])('«%s» kan slås av og på igjen', async (navn, lag) => {
  vis()
  await rad()

  slå(navn)
  expect(bryter(navn).checked).toBe(false)
  expect(synlige()).toEqual(alle.filter((l) => l !== lag))

  slå(navn)
  expect(synlige()).toEqual(alle)
})

const trykk = (navn: string) => fireEvent.click(screen.getByRole('button', { name: navn }))

test.each(['Punkt', 'Linje', 'Flate'])('starter man tegning av %s, vises tiltaksdelene igjen', async (verktøy) => {
  vis()
  await rad()
  slå('Tiltaksdeler')
  slå('Eiendomsgrenser')

  trykk(verktøy)

  // Bare tiltaksdelene slås på
  expect(synlige()).toEqual(['eiendommer', 'tiltaksdeler'])
})

test('velger man en tiltaksdel i listen, vises tiltaksdelene igjen', async () => {
  vis()
  const mur1 = await rad()
  slå('Tiltaksdeler')

  fireEvent.click(mur1)

  expect(synlige()).toEqual(alle)
})

test.each(['Endre punkter', 'Flytt'])('«%s» på den valgte viser tiltaksdelene igjen', async (redigering) => {
  vis()
  fireEvent.click(await rad())
  slå('Tiltaksdeler')

  trykk(redigering)

  expect(synlige()).toEqual(alle)
})

test('måling slår ikke på tiltaksdelene', async () => {
  vis()
  await rad()
  slå('Tiltaksdeler')

  trykk('Mål avstand')

  expect(bryter('Tiltaksdeler').checked).toBe(false)
})

test('valgene går tilbake til utgangsstillingen når man forlater prosjektet', async () => {
  const { ruter } = vis()
  await rad()
  slå('Eiendomsgrenser')

  fireEvent.click(screen.getByRole('link', { name: 'Alle prosjekter' }))
  await screen.findByRole('link', { name: /Mur mot veien/ })
  await act(() => ruter.navigate('/prosjekter/1'))
  await rad()
  expect(bryter('Eiendomsgrenser').checked).toBe(true)

  // Også rett fra ett prosjekt til et annet
  slå('Eiendomsgrenser')
  await act(() => ruter.navigate('/prosjekter/2'))
  await rad()
  expect(bryter('Eiendomsgrenser').checked).toBe(true)
  expect(synlige()).toEqual(alle)
})
