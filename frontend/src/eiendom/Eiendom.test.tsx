import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'
import type { MapContent } from '@/map/mapContent'

// OpenLayers trenger en ekte nettleser. Her vises bare hva kartet har fått.
vi.mock('@/map/MapView', () => ({
  MapView: ({ lagrede, forhåndsvisning, utsnitt, fremhevet, boks, onKlikk, onHover }: MapContent) => (
    <>
      <p data-testid="kart">
        {lagrede.length} lagrede, {forhåndsvisning.length} i forhåndsvisning
      </p>
      <p data-testid="fremhevet">{fremhevet ?? 'ingen'}</p>
      <p data-testid="utsnitt">{utsnitt ? 'flyttet' : 'urørt'}</p>
      <button onClick={() => onKlikk([291062, 6704337])}>klikk i kartet</button>
      <button onClick={() => onHover(lagrede[0]?.id ?? null)}>hold over første i kartet</button>
      <div ref={(node) => void (boks && node?.appendChild(boks.element))} />
    </>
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

const tiltaksdel = { id: 't1', tiltakstype: 'mur', navn: 'Mur 1', geometri: { type: 'punkt', koordinater: [291100, 6704337] } }

/** Simulert backend med ett prosjekt. */
function vis(
  sti: string,
  { harEiendom = false, kildenSvikter = false, merknad = null as string | null, utenAdresse = false, iPunktet = [matrikkel], harTiltaksdel = false, ventPåLagring = null as Promise<void> | null } = {},
) {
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
    if (url.endsWith('/analyse')) return new Response(null, { status: 204 })
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    // Tiltaksdelen går utenfor teigen, så den merkes når prosjektet har en eiendom
    if (url.endsWith('/tiltaksdeler'))
      return Response.json(harTiltaksdel ? [{ ...tiltaksdel, utenforEiendommene: eiendommer.length > 0 }] : [])
    if (url === '/api/kommuner')
      return Response.json([{ kommunenummer: '4627', kommunenavn: 'Askøy', fylkesnavn: 'Vestland' }])
    if (url.startsWith('/api/eiendommer/adresser'))
      return Response.json({
        antall: 448,
        merknad,
        treff: [
          utenAdresse
            ? { ...matrikkel, adressetekst: null, postnummer: null, poststed: null }
            : { ...matrikkel, adressetekst: 'Kleppevegen 100', postnummer: '5308', poststed: 'KLEPPESTØ' },
        ],
      })
    if (url.startsWith('/api/eiendommer/punkt'))
      return Response.json(iPunktet.map((m) => ({ ...eiendom, ...m, kommunenavn: 'Askøy' })))
    if (url.startsWith('/api/eiendommer/')) return Response.json({ ...eiendom, kommunenavn: 'Askøy' })
    if (metode === 'POST' && kildenSvikter)
      return Response.json({ title: 'Får ikke svar fra Kartverket' }, { status: 502 })
    if (url === '/api/prosjekter/1/eiendommer') {
      if (metode === 'GET') return Response.json(eiendommer)
      await ventPåLagring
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
      <RouterProvider router={createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: [sti] })} />
    </QueryClientProvider>,
  )
  return kall
}

const trykk = (navn: string) => fireEvent.click(screen.getByRole('button', { name: navn }))
const kart = () => screen.getByTestId('kart').textContent
const info = () => screen.findByRole('region', { name: 'Eiendomsinfo' })

const søkefelt = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Adresse eller gnr/bnr' })
const søk = (tekst: string) => fireEvent.change(søkefelt(), { target: { value: tekst } })
const treffet = () => within(screen.getByRole('listbox', { name: 'Treff' })).findByRole('option')

async function velgAdresse() {
  const felt = søkefelt()
  søk('Kleppev')
  await treffet()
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

  expect(await screen.findByRole('button', { name: /^4627-8\/900/ })).toBeTruthy()
  expect(kart()).toBe('1 lagrede, 0 i forhåndsvisning')
  expect(kall.find((k) => k.metode === 'POST')!.innhold).toEqual({ ...matrikkel, kilde: 'søk' })
})

test('søker ikke før det er skrevet tre tegn, og viser totalt antall treff', async () => {
  const kall = vis('/prosjekter/1')
  await screen.findByText('Ingen eiendommer ennå.')
  const felt = søkefelt()

  fireEvent.change(felt, { target: { value: 'Kl' } })
  await new Promise((ferdig) => setTimeout(ferdig, 400))
  expect(kall.some((k) => k.url.includes('adresser'))).toBe(false)

  fireEvent.change(felt, { target: { value: 'Kle' } })
  expect(await screen.findByText('Viser 1 av 448 treff. Skriv mer for å avgrense.')).toBeTruthy()
})

test('teksten «Søk etter eiendom» står inne i søkefeltet, uten egen overskrift', async () => {
  vis('/prosjekter/1')
  await screen.findByText('Ingen eiendommer ennå.')

  expect(søkefelt().placeholder).toBe('Søk etter eiendom (adresse, gnr/bnr)')
  expect(screen.queryByRole('heading', { name: 'Søk etter eiendom' })).toBeNull()
  expect(screen.queryByText('Adresse eller gnr/bnr')).toBeNull()
})

test('søket har ett felt, uten kommunevelger og matrikkelfelter', async () => {
  vis('/prosjekter/1')
  await screen.findByText('Ingen eiendommer ennå.')

  expect(screen.getByRole('combobox', { name: 'Adresse eller gnr/bnr' })).toBeTruthy()
  for (const navn of ['Kommune', 'Gnr', 'Bnr', 'Festenr']) expect(screen.queryByLabelText(navn)).toBeNull()
})

test('trefflisten lukkes ved klikk utenfor, og åpnes igjen i søkefeltet', async () => {
  vis('/prosjekter/1')
  await screen.findByText('Ingen eiendommer ennå.')
  søk('Kleppev')
  fireEvent.pointerDown(await treffet())
  expect(screen.queryByRole('option')).toBeTruthy()

  fireEvent.pointerDown(screen.getByTestId('kart'))
  expect(screen.queryByRole('option')).toBeNull()
  expect(søkefelt().value).toBe('Kleppev')

  fireEvent.click(søkefelt())
  expect(await treffet()).toBeTruthy()
})

test('viser merknaden og eiendommer uten adresse i trefflisten', async () => {
  vis('/prosjekter/1', { merknad: 'Eiendommer uten adresse vises ikke her.', utenAdresse: true })
  await screen.findByText('Ingen eiendommer ennå.')

  søk('8/900')

  expect((await treffet()).textContent).toContain('Ingen adresse')
  expect(screen.getByText('Eiendommer uten adresse vises ikke her.')).toBeTruthy()
})

test('«Legg til» på raden lagrer uten forhåndsvisning og tømmer søket', async () => {
  const kall = vis('/prosjekter/1')
  await screen.findByText('Ingen eiendommer ennå.')
  søk('Kleppev')
  await treffet()

  trykk('Legg til')

  await screen.findByRole('button', { name: /^4627-8\/900/ })
  expect(kall.find((k) => k.metode === 'POST')!.innhold).toEqual({ ...matrikkel, kilde: 'søk' })
  expect(søkefelt().value).toBe('')
  expect(screen.queryByRole('option')).toBeNull()
  expect(screen.queryByRole('region', { name: 'Eiendomsinfo' })).toBeNull()
  expect(kart()).toBe('1 lagrede, 0 i forhåndsvisning')
})

test('søket begrenses til prosjektets kommune, og en lagt til eiendom kan ikke legges til igjen', async () => {
  const kall = vis('/prosjekter/1', { harEiendom: true })
  await screen.findByRole('button', { name: /^4627-8\/900/ })

  søk('Kleppev')
  await treffet()

  expect(kall.some((k) => k.url.includes('kommunenummer=4627'))).toBe(true)
  expect(screen.getByText('Ligger i prosjektet')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Legg til' })).toBeNull()
})

test('et klikk i kartet åpner en boks, og «Legg til» der flytter ikke kartet', async () => {
  const kall = vis('/prosjekter/1')
  await screen.findByText('Ingen eiendommer ennå.')

  trykk('klikk i kartet')
  const boks = await screen.findByRole('dialog', { name: 'Eiendommer i punktet' })
  expect(await within(boks).findByText('Kleppevegen 100')).toBeTruthy()
  expect(kart()).toBe('0 lagrede, 1 i forhåndsvisning')
  expect(kall.some((k) => k.metode === 'POST')).toBe(false)

  fireEvent.click(within(boks).getByRole('button', { name: 'Legg til' }))

  expect(await within(boks).findByText('Ligger i prosjektet')).toBeTruthy()
  expect(kall.find((k) => k.metode === 'POST')!.innhold).toEqual({ ...matrikkel, kilde: 'kart' })
  expect(screen.getByTestId('utsnitt').textContent).toBe('urørt')
})

test('boksen lister alle eiendommene i punktet, uten knapp for en annen kommune', async () => {
  vis('/prosjekter/1', {
    harEiendom: true,
    iPunktet: [matrikkel, { ...matrikkel, festenr: 1 }, { ...matrikkel, kommunenummer: '4626' }],
  })
  await screen.findByRole('button', { name: /^4627-8\/900/ })

  trykk('klikk i kartet')
  const boks = await screen.findByRole('dialog')

  expect(await within(boks).findByText('Ligger i prosjektet')).toBeTruthy()
  expect(within(boks).getByText('Ligger i en annen kommune enn prosjektet')).toBeTruthy()
  expect(within(boks).getAllByRole('button', { name: 'Legg til' })).toHaveLength(1)

  fireEvent.click(within(boks).getByRole('button', { name: 'Lukk' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('et klikk mens et tillegg pågår åpner ikke for et nytt tillegg, og svaret flytter ikke kartet', async () => {
  let fullfør = () => {}
  const ventPåLagring = new Promise<void>((ferdig) => (fullfør = ferdig))
  const kall = vis('/prosjekter/1', { ventPåLagring })
  await screen.findByText('Ingen eiendommer ennå.')
  søk('Kleppev')
  await treffet()
  trykk('Legg til')

  trykk('klikk i kartet')
  const boks = await screen.findByRole('dialog')
  const knapp = await within(boks).findByRole<HTMLButtonElement>('button', { name: 'Legg til' })
  expect(knapp.disabled).toBe(true)

  fullfør()
  expect(await within(boks).findByText('Ligger i prosjektet')).toBeTruthy()
  expect(kall.filter((k) => k.metode === 'POST')).toHaveLength(1)
  expect(screen.getByTestId('utsnitt').textContent).toBe('urørt')
  expect(søkefelt().value).toBe('Kleppev')
})

test('søket ligger på kartet, og et valgt treff kan lukkes', async () => {
  vis('/prosjekter/1')
  await screen.findByText('Ingen eiendommer ennå.')
  expect(søkefelt().closest('main')).toBeTruthy()

  await velgAdresse()
  expect((await info()).closest('main')).toBeTruthy()

  trykk('Lukk')
  expect(screen.queryByRole('region', { name: 'Eiendomsinfo' })).toBeNull()
  expect(kart()).toBe('0 lagrede, 0 i forhåndsvisning')
})

test('hover fremhever begge veier mellom listen og kartet', async () => {
  vis('/prosjekter/1', { harEiendom: true })
  const rad = await screen.findByRole('button', { name: /^4627-8\/900/ })
  const fremhevet = () => screen.getByTestId('fremhevet').textContent

  fireEvent.pointerEnter(rad.closest('li')!)
  expect(fremhevet()).toBe('e1')
  fireEvent.pointerLeave(rad.closest('li')!)
  expect(fremhevet()).toBe('ingen')

  trykk('hold over første i kartet')
  expect(rad.closest('li')!.dataset.fremhevet).toBe('true')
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

test('en eiendom i listen åpnes og lukkes som et trekkspill', async () => {
  vis('/prosjekter/1', { harEiendom: true })
  const rad = await screen.findByRole('button', { name: /^4627-8\/900/ })
  expect(rad.getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(rad)
  expect(rad.getAttribute('aria-expanded')).toBe('true')
  expect(rad.closest('li')!.contains(await info())).toBe(true)

  fireEvent.click(rad)
  expect(rad.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('region', { name: 'Eiendomsinfo' })).toBeNull()
})

test('en eiendom fjernes først etter bekreftelse', async () => {
  vis('/prosjekter/1', { harEiendom: true })
  fireEvent.click(await screen.findByRole('button', { name: /^4627-8\/900/ }))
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

test('merket «Utenfor eiendommene» oppdateres når eiendommene endres', async () => {
  vis('/prosjekter/1', { harTiltaksdel: true })
  await screen.findByRole('button', { name: /^Mur 1/ })
  expect(screen.queryByText('Utenfor eiendommene')).toBeNull()

  await velgAdresse()
  trykk('Legg til i prosjekt')
  expect(await screen.findByText('Utenfor eiendommene')).toBeTruthy()

  fireEvent.click(await screen.findByRole('button', { name: /^4627-8\/900/ }))
  trykk('Fjern fra prosjektet')
  trykk('Ja, fjern')
  await waitFor(() => expect(screen.queryByText('Utenfor eiendommene')).toBeNull())
})
