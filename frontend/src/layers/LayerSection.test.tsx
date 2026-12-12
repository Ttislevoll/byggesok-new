import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Fragment } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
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
        {[1000, 2000].map((bredde) => (
          <button
            key={bredde}
            onClick={() => kart.onKartutsnitt({ område: [0, 0, bredde, bredde], bredde: 800, høyde: 600 })}
          >
            vis {bredde} m
          </button>
        ))}
        {(['reguleringsplan', 'kommuneplan', 'eiendomsgrenser', 'bakgrunnskart'] as const).map((lag) => (
          <Fragment key={lag}>
            <button onClick={() => kart.onKartfeil(lag, true)}>{lag} feiler</button>
            <button onClick={() => kart.onKartfeil(lag, false)}>{lag} hentet</button>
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
    if (url.endsWith('/analyse')) return new Response(null, { status: 204 })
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

/** Bildene i tegnforklaringen, også de som ennå ikke er hentet, som lag og bredde på utsnittet */
const bilder = () =>
  Array.from(document.querySelectorAll('img'), (bilde) => {
    const url = new URL(bilde.src)
    return `${url.searchParams.get('LAYER')} ${url.searchParams.get('BBOX')!.split(',')[2]}`
  })

/** Svaret fra tjenesten for ett av bildene. Et utsnitt uten treff gir et bilde på 2 × 1 piksler. */
function hent(bilde: string, svar: 'treff' | 'tomt' | 'feil') {
  const img = document.querySelectorAll('img')[bilder().indexOf(bilde)]
  if (svar === 'feil') return void fireEvent.error(img)
  Object.defineProperty(img, 'naturalWidth', { configurable: true, value: svar === 'tomt' ? 2 : 573 })
  Object.defineProperty(img, 'naturalHeight', { configurable: true, value: svar === 'tomt' ? 1 : 824 })
  fireEvent.load(img)
}

/** Vinduet med tegnforklaringen, når det vises. Seksjonen er lukket, så `hidden` må være med. */
const forklaring = (lag = 'kommuneplan') => {
  const vindu = screen.queryByRole('region', { name: `Tegnforklaring for ${lag}`, hidden: true })
  return vindu?.hidden ? null : vindu
}
/** Det som står i tegnforklaringen: overskrifter og bilder som vises */
const vist = (lag?: string) =>
  Array.from(forklaring(lag)?.querySelectorAll('h4, img:not([hidden])') ?? [], (e) =>
    e instanceof HTMLImageElement ? new URL(e.src).searchParams.get('LAYER') : e.textContent,
  )
const ingenTreff = () => screen.queryByText('Ingen tegnforklaring for dette kartutsnittet')

async function slåPåKommuneplan() {
  vis()
  await rad()
  trykk('vis 1000 m')
  slå('Kommuneplan')
}

test.each([
  ['Reguleringsplan', 'reguleringsplan', 'bebyggelsesplan_vn2', 'vertikalniva_2'],
  ['Kommuneplan', 'kommuneplan', 'kommunedelplan', 'kommuneplan'],
])('«%s» kan slås på, og har da tegnforklaring i et eget rullbart vindu', async (navn, lag, øverst, nederst) => {
  vis()
  await rad()
  trykk('vis 1000 m')
  expect(forklaring(lag)).toBeNull()

  slå(navn)
  expect(synlige()).toEqual([...alle, lag].sort())
  expect(bilder()).toEqual([`${øverst} 1000`, `${nederst} 1000`])
  hent(`${øverst} 1000`, 'tomt')
  hent(`${nederst} 1000`, 'treff')

  expect(screen.getByRole('region', { name: `Tegnforklaring for ${lag}`, hidden: true }).className).toContain(
    'overflow-auto',
  )
  // Delen uten treff utelates, og grunnlaget alene trenger ingen overskrift
  expect(vist(lag)).toEqual([nederst])

  slå(navn)
  expect(synlige()).toEqual(alle)
  expect(forklaring(lag)).toBeNull()
})

test('har begge delene treff, vises de under hverandre med hver sin overskrift', async () => {
  await slåPåKommuneplan()

  hent('kommuneplan 1000', 'treff')
  // Venter til begge er hentet
  expect(vist()).toEqual([])
  hent('kommunedelplan 1000', 'treff')

  expect(vist()).toEqual(['Kommunedelplan', 'kommunedelplan', 'Kommuneplan', 'kommuneplan'])
})

test('har bare den øverste delen treff, sier overskriften hva den er', async () => {
  await slåPåKommuneplan()

  hent('kommunedelplan 1000', 'treff')
  hent('kommuneplan 1000', 'tomt')

  expect(vist()).toEqual(['Kommunedelplan', 'kommunedelplan'])
})

test('uten treff i kartutsnittet står det i stedet for vinduet', async () => {
  await slåPåKommuneplan()
  expect(ingenTreff()).toBeNull()

  hent('kommunedelplan 1000', 'tomt')
  hent('kommuneplan 1000', 'tomt')

  expect(ingenTreff()).toBeTruthy()
  expect(forklaring()).toBeNull()
})

test('flyttes kartet, står den gamle tegnforklaringen til den nye er hentet', async () => {
  await slåPåKommuneplan()
  hent('kommunedelplan 1000', 'tomt')
  hent('kommuneplan 1000', 'treff')

  trykk('vis 2000 m')

  expect(bilder()).toEqual(['kommunedelplan 1000', 'kommuneplan 1000', 'kommunedelplan 2000', 'kommuneplan 2000'])
  hent('kommunedelplan 2000', 'treff')
  expect(vist()).toEqual(['kommuneplan'])
  hent('kommuneplan 2000', 'treff')
  expect(vist()).toEqual(['Kommunedelplan', 'kommunedelplan', 'Kommuneplan', 'kommuneplan'])
  expect(bilder()).toEqual(['kommunedelplan 2000', 'kommuneplan 2000'])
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

test('får man ikke tegnforklaringen, sier raden for laget fra, og neste kartbevegelse prøver på nytt', async () => {
  await slåPåKommuneplan()
  hent('kommunedelplan 1000', 'tomt')
  hent('kommuneplan 1000', 'treff')
  trykk('vis 2000 m')

  hent('kommuneplan 2000', 'feil')

  expect(screen.getByText('Får ikke hentet kommuneplan').closest('li')).toBe(bryter('Kommuneplan').closest('li'))
  // Den gamle tegnforklaringen gjelder et annet utsnitt, så den vises ikke
  expect(forklaring()).toBeNull()
  // Også kartbildet kan utebli, og det sies bare én gang
  trykk('kommuneplan feiler')
  expect(screen.getAllByText('Får ikke hentet kommuneplan')).toHaveLength(1)
  trykk('kommuneplan hentet')

  trykk('vis 1000 m')
  hent('kommunedelplan 1000', 'tomt')
  hent('kommuneplan 1000', 'treff')
  expect(screen.queryByText(/Får ikke hentet/)).toBeNull()
  expect(vist()).toEqual(['kommuneplan'])
})

test('går kartet tilbake til utsnittet som sviktet før det neste er hentet, prøves det på nytt', async () => {
  await slåPåKommuneplan()
  hent('kommuneplan 1000', 'feil')
  trykk('vis 2000 m')

  trykk('vis 1000 m')

  expect(screen.queryByText(/Får ikke hentet/)).toBeNull()
  hent('kommunedelplan 1000', 'tomt')
  hent('kommuneplan 1000', 'treff')
  expect(vist()).toEqual(['kommuneplan'])
})

test('et utsnitt man forlot halvveis, venter på begge bildene når man kommer tilbake', async () => {
  await slåPåKommuneplan()
  hent('kommunedelplan 1000', 'treff')
  trykk('vis 2000 m')
  trykk('vis 1000 m')

  hent('kommuneplan 1000', 'treff')

  expect(vist()).toEqual([])
})

describe('feilstripen i kartet', () => {
  const stripe = () => within(screen.getByRole('main')).queryByRole('alert')

  test('får kartet ikke hentet eiendomsgrensene, sier stripen i kartet og raden for laget fra', async () => {
    vis()
    await rad()

    trykk('eiendomsgrenser feiler')

    expect(stripe()!.textContent).toContain('Får ikke hentet eiendomsgrenser')
    expect(within(bryter('Eiendomsgrenser').closest('li')!).getByText('Får ikke hentet eiendomsgrenser')).toBeTruthy()

    trykk('eiendomsgrenser hentet')
    expect(stripe()).toBeNull()
    expect(screen.queryByText(/Får ikke hentet/)).toBeNull()
  })

  test('bakgrunnskartet og eiendomsgrensene deler stripen', async () => {
    vis()
    await rad()

    trykk('bakgrunnskart feiler')
    expect(stripe()!.textContent).toContain('Får ikke hentet bakgrunnskartet')
    trykk('eiendomsgrenser feiler')
    expect(stripe()!.textContent).toContain('Får ikke hentet bakgrunnskartet')
    expect(stripe()!.textContent).toContain('Får ikke hentet eiendomsgrenser')

    trykk('bakgrunnskart hentet')
    expect(stripe()!.textContent).not.toContain('bakgrunnskartet')
  })

  test('skjulte eiendomsgrenser gir ingen feilmelding', async () => {
    vis()
    await rad()
    trykk('eiendomsgrenser feiler')

    slå('Eiendomsgrenser')

    expect(stripe()).toBeNull()
    expect(screen.queryByText(/Får ikke hentet/)).toBeNull()
  })

  test('planlagene sier fra i raden sin, ikke i stripen', async () => {
    vis()
    await rad()
    slå('Kommuneplan')

    trykk('kommuneplan feiler')

    expect(stripe()).toBeNull()
  })
})
