import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'
import type { Tiltaksdel } from '@/drawing/api'
import type { MapContent } from '@/map/mapContent'
import type { Teig } from './api'

// OpenLayers trenger en ekte nettleser. Her vises hvilke teiger kartet har fått, ved første x-koordinat.
vi.mock('@/map/MapView', () => {
  const teiger = (liste: Teig[] | null) => liste?.map((t) => t.koordinater[0][0][0]).join(', ') || 'ingen'
  return {
    MapView: (kart: MapContent) => (
      <>
        <p data-testid="fremhevet">{teiger(kart.fremhevedeTeiger)}</p>
        <p data-testid="forhåndsvisning">{teiger(kart.forhåndsvisning)}</p>
        <p data-testid="utsnitt">{teiger(kart.utsnitt)}</p>
      </>
    ),
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const kabel: Tiltaksdel = {
  id: 't1', opprettet: '2026-11-27T12:00:00Z', tiltakstype: 'mur', navn: 'Mur 1', beskrivelse: null,
  oppgittLengde: null, oppgittHøyde: null, oppgittGrunnflate: null, materiale: null, merknad: null,
  geometri: { type: 'linje', koordinater: [[0, 0], [10, 0]] },
}

/** To teiger per eiendom, så man ser at hele eiendommen vises, og hvilken det er */
const teig = (x: number, nøyaktighetsklasse: string): Teig => ({
  koordinater: [[[x, 0], [x + 1, 0], [x + 1, 1], [x, 0]]],
  nøyaktighetsklasse,
  flereMatrikkelenheter: false,
  uregistrertJordsameie: false,
})
const teigene = (bnr: number) => [teig(bnr * 10, 'Gult'), teig(bnr * 10 + 1, 'Grønt')]
const matrikkel = (bnr: number) => ({ kommunenummer: '4627', gnr: 8, bnr, festenr: 0 })

/** Simulert backend med ett prosjekt, én tiltaksdel og to forslag. */
function vis() {
  let eiendommer: object[] = []
  const prosjekt = () => ({
    id: '1', navn: 'Kabel', beskrivelse: null, kommunenummer: null, kommunenavn: null,
    endret: '2026-11-27T12:00:00Z', eiendommer,
  })

  vi.stubGlobal('fetch', async (url: string, valg: RequestInit = {}) => {
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    if (url === '/api/prosjekter') return Response.json([prosjekt()])
    if (url === '/api/prosjekter/1/forslag')
      return Response.json({
        forslag: [6, 900].map((bnr) => ({ ...matrikkel(bnr), adresser: [], tiltaksdeler: ['t1'] })),
        ufullstendig: false,
      })
    if (url === '/api/prosjekter/1/eiendommer') {
      if ((valg.method ?? 'GET') === 'GET') return Response.json(eiendommer)
      const { bnr } = JSON.parse(valg.body as string)
      const ny = { ...matrikkel(bnr), id: `e${bnr}`, adresser: [], teiger: teigene(bnr), hentet: '2026-11-27T12:00:00Z' }
      eiendommer = [...eiendommer, ny]
      return Response.json(ny, { status: 201 })
    }
    const oppslag = url.match(/^\/api\/eiendommer\/4627\/8\/(\d+)\/0$/)
    if (oppslag) {
      const bnr = Number(oppslag[1])
      return Response.json({ ...matrikkel(bnr), kommunenavn: 'Askøy', adresser: [], teiger: teigene(bnr) })
    }
    if (url.includes('/tiltaksdeler')) return Response.json([kabel])
    if (url.endsWith('/analyse')) return new Response(null, { status: 204 })
    return Response.json([])
  })

  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={klient}>
      <RouterProvider router={createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: ['/prosjekter/1'] })} />
    </QueryClientProvider>,
  )
}

const rad = async (nummer: string) => {
  const liste = await screen.findByRole('list', { name: 'Forslag' })
  return within(liste).getByRole('button', { name: `Vis ${nummer} i kartet` }).closest('li')!
}
const kartet = (felt: 'fremhevet' | 'forhåndsvisning' | 'utsnitt') => screen.getByTestId(felt).textContent

test('hold over et forslag fremhever alle teigene på eiendommen', async () => {
  vis()

  fireEvent.pointerEnter(await rad('4627-8/6'))

  await waitFor(() => expect(kartet('fremhevet')).toBe('60, 61'))
  expect(kartet('utsnitt')).toBe('ingen')

  fireEvent.pointerLeave(await rad('4627-8/6'))

  await waitFor(() => expect(kartet('fremhevet')).toBe('ingen'))
})

const velg = async (nummer: string) =>
  fireEvent.click(within(await rad(nummer)).getByRole('button', { name: `Vis ${nummer} i kartet` }))
const infobokser = () => screen.queryAllByRole('region', { name: 'Eiendomsinfo' })

test('klikk på et forslag zoomer og viser eiendomsinfo med nøyaktighetsklasse i raden', async () => {
  vis()

  await velg('4627-8/6')

  const info = await within(await rad('4627-8/6')).findByRole('region', { name: 'Eiendomsinfo' })
  expect(within(info).getByText('Nøyaktighetsklasse').nextSibling!.textContent).toBe('Gult, Grønt')
  expect(infobokser()).toHaveLength(1)
  // Raden har allerede «Legg til»
  expect(within(info).queryByRole('button')).toBeNull()
  expect(kartet('utsnitt')).toBe('60, 61')
  expect(kartet('forhåndsvisning')).toBe('60, 61')

  await velg('4627-8/900')

  await waitFor(() => expect(kartet('utsnitt')).toBe('9000, 9001'))
  expect(infobokser()).toHaveLength(1)
  expect(within(await rad('4627-8/900')).getByRole('region', { name: 'Eiendomsinfo' })).toBeTruthy()
})

test('legges et valgt forslag til, ryddes fremheving og info bort, og kartet blir stående', async () => {
  vis()
  fireEvent.pointerEnter(await rad('4627-8/6'))
  await velg('4627-8/6')
  await waitFor(() => expect(kartet('fremhevet')).toBe('60, 61'))
  await waitFor(() => expect(kartet('utsnitt')).toBe('60, 61'))

  // Raden forsvinner under pekeren, så det kommer aldri noen pointerleave
  fireEvent.click(within(await rad('4627-8/6')).getByRole('button', { name: 'Legg til' }))

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Vis 4627-8/6 i kartet' })).toBeNull())
  expect(kartet('fremhevet')).toBe('ingen')
  expect(kartet('forhåndsvisning')).toBe('ingen')
  expect(infobokser()).toHaveLength(0)
  expect(kartet('utsnitt')).toBe('60, 61')
})
