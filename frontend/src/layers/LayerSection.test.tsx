import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Fragment } from 'react'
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
        {(['reguleringsplan', 'kommuneplan'] as const).map((plan) => (
          <Fragment key={plan}>
            <button onClick={() => kart.onPlanfeil(plan, true)}>{plan} feiler</button>
            <button onClick={() => kart.onPlanfeil(plan, false)}>{plan} hentet</button>
          </Fragment>
        ))}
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

test('kartlagene ligger i en lukket seksjon, og fra start er alle unntatt planlagene på', async () => {
  vis()
  await rad()

  expect(screen.getByText('Kartlag').closest('details')!.open).toBe(false)
  for (const navn of ['Tiltaksdeler', 'Prosjektets eiendommer', 'Eiendomsgrenser'])
    expect(bryter(navn).checked).toBe(true)
  for (const navn of ['Reguleringsplan', 'Kommuneplan']) expect(bryter(navn).checked).toBe(false)
  expect(synlige()).toEqual(alle)
  // Øverste lag i kartet står først
  const navn = screen.getAllByRole<HTMLInputElement>('checkbox').map((b) => b.closest('label')!.textContent)
  expect(navn).toEqual([
    'Tiltaksdeler',
    'Prosjektets eiendommer',
    'Eiendomsgrenser',
    'Reguleringsplan',
    'Kommuneplan',
  ])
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

test.each([
  ['Reguleringsplan', 'reguleringsplan', 'vertikalniva_2'],
  ['Kommuneplan', 'kommuneplan', 'kommuneplan'],
])('«%s» kan slås på, og har da tegnforklaring i et eget rullbart vindu', async (navn, lag, legendelag) => {
  vis()
  await rad()
  const forklaring = () => screen.queryByRole('region', { name: `Tegnforklaring for ${lag}`, hidden: true })
  expect(forklaring()).toBeNull()

  slå(navn)

  expect(synlige()).toEqual([...alle, lag].sort())
  expect(forklaring()!.className).toContain('overflow-auto')
  expect(forklaring()!.querySelector('img')!.src).toContain(`REQUEST=GetLegendGraphic&FORMAT=image/png&LAYER=${legendelag}`)

  slå(navn)
  expect(synlige()).toEqual(alle)
  expect(forklaring()).toBeNull()
})

test.each([
  ['Reguleringsplan', 'reguleringsplan'],
  ['Kommuneplan', 'kommuneplan'],
])('svikter kilden, sier raden for «%s» fra til kartbildet kommer', async (navn, lag) => {
  vis()
  await rad()
  slå('Reguleringsplan')
  slå('Kommuneplan')

  trykk(`${lag} feiler`)

  const melding = screen.getByText(`Får ikke hentet ${lag}`)
  expect(melding.closest('li')).toBe(bryter(navn).closest('li'))
  expect(screen.getAllByText(/Får ikke hentet/)).toHaveLength(1)

  trykk(`${lag} hentet`)
  expect(screen.queryByText(/Får ikke hentet/)).toBeNull()
})

test('seksjonen sier hva kartet ikke viser, og oppgir kilden til planene', async () => {
  vis()
  await rad()

  const seksjon = screen.getByText('Kartlag').closest('details')!
  expect(seksjon.textContent).toContain('Tomt kart betyr ikke at det ikke finnes en plan.')
  expect(seksjon.textContent).toContain('Andre vertikalnivåer enn på grunnen vises ikke.')
  expect(seksjon.textContent).toContain('Planforslag vises ikke i kartet. Spør kommunen.')
  expect(seksjon.textContent).toContain('Kilde: Direktoratet for byggkvalitet og kommunene')
})

test.each([
  ['tegning', 'Linje', 'Linje'],
  ['punktredigering', 'Endre punkter', 'Ferdig'],
  ['flytting', 'Flytt', 'Ferdig'],
])('tiltaksdelene kan ikke skjules under %s', async (_, start, slutt) => {
  vis()
  fireEvent.click(await rad())
  expect(bryter('Tiltaksdeler').disabled).toBe(false)

  trykk(start)

  expect(bryter('Tiltaksdeler').disabled).toBe(true)
  // De andre lagene kan fortsatt slås av
  expect(bryter('Eiendomsgrenser').disabled).toBe(false)

  trykk(slutt)
  expect(bryter('Tiltaksdeler').disabled).toBe(false)
})

test('får man ikke tegnforklaringen, sier raden for laget fra, og den hentes på nytt neste gang', async () => {
  vis()
  await rad()
  slå('Kommuneplan')
  const bilde = () => screen.queryByRole('img', { name: 'Tegnforklaring', hidden: true })

  fireEvent.error(bilde()!)

  expect(screen.getByText('Får ikke hentet kommuneplan').closest('li')).toBe(bryter('Kommuneplan').closest('li'))
  expect(bilde()).toBeNull()
  // Også kartbildet kan utebli, og det sies bare én gang
  trykk('kommuneplan feiler')
  expect(screen.getAllByText('Får ikke hentet kommuneplan')).toHaveLength(1)
  trykk('kommuneplan hentet')

  slå('Kommuneplan')
  slå('Kommuneplan')
  expect(bilde()).toBeTruthy()
  expect(screen.queryByText(/Får ikke hentet/)).toBeNull()
})
