import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'
import type { MapContent } from '@/map/mapContent'
import type { Geometri, Tiltaksdel } from './api'

const linje: Geometri = { type: 'linje', koordinater: [[291074.4212345678, 6704324.16], [291067.29, 6704319.66]] }
const sløyfe: Geometri = { type: 'flate', koordinater: [[[0, 0], [10, 10], [10, 0], [0, 10], [0, 0]]] }

const flyttet: Geometri = { type: 'linje', koordinater: [[291080, 6704330], [291067.29, 6704319.66]] }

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
        <button onClick={() => kart.onPåbegynt(true)}>sett første punkt</button>
        <button onClick={() => kart.onTegnet(linje)}>fullfør linjen</button>
        <button onClick={() => kart.onTegnet(sløyfe)}>fullfør sløyfen</button>
        <p data-testid="redigering">{kart.redigering ?? 'ingen'}</p>
        <p data-testid="geometri">{JSON.stringify(kart.tiltaksdeler[0]?.geometri)}</p>
        <p data-testid="senter">{JSON.stringify(kart.senterPå)}</p>
        <button onClick={() => kart.onRedigert(flyttet)}>dra et punkt</button>
        <button onClick={() => kart.onRedigert(sløyfe)}>dra til sløyfe</button>
        <button onClick={kart.onFerdig}>esc i kartet</button>
        <button onClick={() => kart.onVelgTiltaksdel(kart.tiltaksdeler[0].id)}>klikk på tegningen</button>
        <button onClick={() => kart.onVelgTiltaksdel(kart.tiltaksdeler[1].id)}>klikk på den andre</button>
      </>
    ),
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const tomt = { oppgittLengde: null, oppgittHøyde: null, oppgittGrunnflate: null, materiale: null, merknad: null }
const lagret: Tiltaksdel = { ...tomt, id: 't1', opprettet: '2026-11-27T12:00:00Z', tiltakstype: 'mur', navn: 'Mur 1', beskrivelse: null, geometri: linje }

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
    if (url.endsWith('/analyse')) return new Response(null, { status: 204 })
    if (!url.includes('/tiltaksdeler')) return Response.json([])
    if (metode === 'GET') return Response.json(deler)
    // Som en ekte server: skjermen rekker å bli tegnet før feilen kommer
    if (lagringSvikter) await new Promise((ferdig) => setTimeout(ferdig, 20))
    if (lagringSvikter) return Response.json({ title: 'Ugyldig geometri' }, { status: 400 })
    const id = url.split('/')[5]
    if (metode === 'DELETE') deler = deler.filter((d) => d.id !== id)
    if (metode === 'PUT') {
      deler = deler.map((d) => (d.id === id ? { ...d, ...innhold } : d))
      return Response.json(deler.find((d) => d.id === id))
    }
    if (metode === 'POST') {
      await ventPåLagring
      const ny = { id: `t${deler.length + 1}`, opprettet: `2026-11-27T12:00:0${deler.length}Z`, ...innhold }
      deler = [...deler, ny].sort((a, b) => a.opprettet.localeCompare(b.opprettet))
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
  expect(kall.find((k) => k.metode === 'PUT')!.innhold).toMatchObject({ ...tomt, navn: 'Nordmuren', beskrivelse: null, geometri: linje })
})

test('en tiltaksdel velges i listen og slettes uten bekreftelse', async () => {
  vis({ deler: [lagret] })
  fireEvent.click(await rad())

  trykk('Slett tiltaksdelen')

  await ferdigLastet()
  expect(kart()).toBe('0 tegnet, valgt ingen')
  expect(screen.getByText('Ingen tiltaksdel er valgt.')).toBeTruthy()
})

const knapp = (navn: string) => screen.getByRole<HTMLButtonElement>('button', { name: navn })
const rader = () =>
  within(screen.getByRole('list', { name: 'Tiltaksdeler i prosjektet' }))
    .queryAllByRole('button')
    .map((r) => r.firstChild!.textContent)
const venterPå = (forventet: string[]) => waitFor(() => expect(rader()).toEqual(forventet))
const angreKlar = () => waitFor(() => expect(knapp('Angre').disabled).toBe(false))
const mur2: Tiltaksdel = { ...lagret, id: 't2', navn: 'Mur 2', opprettet: '2026-11-27T12:00:01Z' }

test('en sletting angres, med samme identitet og plass, og kan gjøres om', async () => {
  const { kall } = vis({ deler: [lagret, mur2] })
  fireEvent.click(await rad())
  expect(knapp('Angre').disabled).toBe(true)
  trykk('Slett tiltaksdelen')
  await venterPå(['Mur 2'])
  await angreKlar()

  trykk('Angre')

  await venterPå(['Mur 1', 'Mur 2'])
  expect(kart()).toBe('2 tegnet, valgt t1')
  expect(kall.find((k) => k.metode === 'POST')!.innhold).toMatchObject({ id: 't1', opprettet: lagret.opprettet })

  await waitFor(() => expect(knapp('Gjør om').disabled).toBe(false))
  trykk('Gjør om')
  await venterPå(['Mur 2'])
})

test('en ny tegning kan angres', async () => {
  vis()
  await tegnLinje()
  trykk('Lagre')
  await angreKlar()

  trykk('Angre')

  await ferdigLastet()
  expect(kart()).toBe('0 tegnet, valgt ingen')
})

test('hver lagring av navnet er ett angresteg, og en ny endring tømmer «gjør om»', async () => {
  vis({ deler: [lagret] })
  fireEvent.click(await rad())
  const giNavn = async (navn: string) => {
    const valgt = screen.getByRole('region', { name: 'Valgt tiltaksdel' })
    fireEvent.change(within(valgt).getByLabelText('Navn'), { target: { value: navn } })
    fireEvent.click(within(valgt).getByRole('button', { name: 'Lagre' }))
    await venterPå([navn])
  }
  await giNavn('Nordmuren')
  await giNavn('Sørmuren')

  trykk('Angre')
  await venterPå(['Nordmuren'])
  expect(screen.getByDisplayValue('Nordmuren')).toBeTruthy()

  await giNavn('Vestmuren')
  await waitFor(() => expect(knapp('Gjør om').disabled).toBe(true))
})

test('Ctrl+Z, Ctrl+Y og Ctrl+Shift+Z virker, men ikke i et tekstfelt', async () => {
  vis({ deler: [lagret] })
  fireEvent.click(await rad())
  trykk('Slett tiltaksdelen')
  await ferdigLastet()
  await angreKlar()

  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'z', ctrlKey: true })
  fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
  await venterPå(['Mur 1'])

  await waitFor(() => expect(knapp('Gjør om').disabled).toBe(false))
  fireEvent.keyDown(window, { key: 'y', ctrlKey: true })
  await ferdigLastet()

  await angreKlar()
  fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
  await venterPå(['Mur 1'])
  fireEvent.keyDown(window, { key: 'Z', ctrlKey: true, shiftKey: true })
  await ferdigLastet()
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

const vist = (id: string) => screen.getByTestId(id).textContent
const geometriIKartet = (g: Geometri) => waitFor(() => expect(vist('geometri')).toBe(JSON.stringify(g)))

async function endrePunkter(deler = [lagret]) {
  const oppsett = vis({ deler })
  fireEvent.click(await rad())
  trykk('Endre punkter')
  return oppsett
}

test('en redigering lagres med en gang, og angre henter geometrien tilbake', async () => {
  const { kall } = await endrePunkter()
  expect(vist('redigering')).toBe('punkter')

  trykk('dra et punkt')

  await geometriIKartet(flyttet)
  await angreKlar()
  expect(kall.find((k) => k.metode === 'PUT')!.innhold).toMatchObject({ geometri: flyttet })
  expect(screen.queryByRole('dialog')).toBeNull()

  trykk('Angre')

  await geometriIKartet(linje)
  // Den berørte blir valgt og vist, og man er fortsatt i redigeringen
  expect(kart()).toBe('1 tegnet, valgt t1')
  expect(vist('senter')).toBe(JSON.stringify(linje))
  expect(vist('redigering')).toBe('punkter')
})

test.each(['Ferdig', 'esc i kartet'])('«%s» avslutter redigeringen og beholder endringen', async (avslutt) => {
  await endrePunkter()
  trykk('dra et punkt')
  await geometriIKartet(flyttet)

  trykk(avslutt)

  expect(vist('redigering')).toBe('ingen')
  expect(vist('geometri')).toBe(JSON.stringify(flyttet))
})

test('velger man en annen i listen, avsluttes redigeringen', async () => {
  await endrePunkter([lagret, mur2])

  fireEvent.click(screen.getByRole('button', { name: /^Mur 2/ }))
  fireEvent.click(screen.getByRole('button', { name: /^Mur 1/ }))

  expect(vist('redigering')).toBe('ingen')
})

test('et punkt kan bare flyttes, ikke få endret punktene', async () => {
  vis({ deler: [{ ...lagret, geometri: { type: 'punkt', koordinater: [1, 2] } }] })
  fireEvent.click(await rad())

  expect(screen.queryByRole('button', { name: 'Endre punkter' })).toBeNull()
  trykk('Flytt')
  expect(vist('redigering')).toBe('flytt')
})

test('en endring som gir kryssende kanter, avvises uten å lagres', async () => {
  const { kall } = await endrePunkter()

  trykk('dra til sløyfe')

  expect(screen.getByRole('alert').textContent).toContain('kanter som krysser')
  expect(vist('geometri')).toBe(JSON.stringify(linje))
  expect(kall.some((k) => k.metode === 'PUT')).toBe(false)
})

test('feiler lagringen, vises det som er lagret, og historikken står uendret', async () => {
  vis({ deler: [lagret], lagringSvikter: true })
  fireEvent.click(await rad())
  trykk('Endre punkter')

  trykk('dra et punkt')

  expect((await screen.findByRole('alert')).textContent).toBe('Endringen ble ikke lagret. Ugyldig geometri')
  await geometriIKartet(linje)
  expect(knapp('Angre').disabled).toBe(true)
})

test('feiler slettingen, vises en feilmelding', async () => {
  vis({ deler: [lagret], lagringSvikter: true })
  fireEvent.click(await rad())

  trykk('Slett tiltaksdelen')

  expect((await screen.findByRole('alert')).textContent).toBe('Tiltaksdelen ble ikke slettet')
  expect(rader()).toEqual(['Mur 1'])
})

test('feiler lagringen av navnet, står teksten man skrev og en feilmelding', async () => {
  vis({ deler: [lagret], lagringSvikter: true })
  fireEvent.click(await rad())
  const valgt = screen.getByRole('region', { name: 'Valgt tiltaksdel' })
  fireEvent.change(within(valgt).getByLabelText('Navn'), { target: { value: 'Nordmuren' } })

  fireEvent.click(within(valgt).getByRole('button', { name: 'Lagre' }))

  expect((await screen.findByRole('alert')).textContent).toContain('Endringen ble ikke lagret')
  expect(within(valgt).getByLabelText<HTMLInputElement>('Navn').value).toBe('Nordmuren')
})

test('holder man Ctrl+Z inne, angres bare ett steg', async () => {
  vis({ deler: [lagret] })
  fireEvent.click(await rad())
  trykk('Slett tiltaksdelen')
  await ferdigLastet()
  await angreKlar()

  fireEvent.keyDown(window, { key: 'z', ctrlKey: true, repeat: true })
  await new Promise((ferdig) => setTimeout(ferdig, 50))

  expect(rader()).toEqual([])
})

test('angres slettingen av den man redigerte, starter ikke redigeringen igjen', async () => {
  await endrePunkter()
  trykk('Slett tiltaksdelen')
  await ferdigLastet()
  await angreKlar()

  trykk('Angre')

  await venterPå(['Mur 1'])
  expect(vist('redigering')).toBe('ingen')
})

const trykket = (navn: string) => knapp(navn).getAttribute('aria-pressed')

test('måling, tegning og redigering avløser hverandre, og ingenting lagres', async () => {
  const { kall } = vis({ deler: [lagret] })
  fireEvent.click(await rad())
  trykk('Endre punkter')

  trykk('Mål avstand')
  expect(trykket('Mål avstand')).toBe('true')
  expect(vist('redigering')).toBe('ingen')

  trykk('Mål areal')
  expect(trykket('Mål avstand')).toBe('false')

  trykk('Linje')
  expect(trykket('Mål areal')).toBe('false')

  trykk('Mål areal')
  expect(trykket('Linje')).toBe('false')

  trykk('Flytt')
  expect(trykket('Mål areal')).toBe('false')
  expect(kall.every((k) => k.metode === 'GET')).toBe(true)
})

const høyre = () => screen.getByRole('region', { name: 'Valgt tiltaksdel' })
const felt = (navn: string) => within(høyre()).getByLabelText<HTMLInputElement>(navn)
const skriv = (navn: string, verdi: string) => fireEvent.change(felt(navn), { target: { value: verdi } })
/** Merkene som hører til et felt */
const merker = (navn: string) => document.getElementById(felt(navn).getAttribute('aria-describedby') ?? '')?.textContent ?? ''
const lagre = () => fireEvent.click(within(høyre()).getByRole('button', { name: 'Lagre' }))
const puter = (kall: { metode: string }[]) => kall.filter((k) => k.metode === 'PUT')

async function velgMur(deler = [lagret]) {
  const oppsett = vis({ deler })
  fireEvent.click(await rad())
  return oppsett
}

const flate: Geometri = { type: 'flate', koordinater: [[[0, 0], [10, 0], [10, 10], [0, 0]]] }
const punkt: Geometri = { type: 'punkt', koordinater: [1, 2] }
/** Navnene på feltene under «Oppgitt av deg», i rekkefølge */
const oppgittfelt = () => {
  const etter = within(høyre()).getByRole('heading', { name: 'Oppgitt av deg' })
  return [...høyre().querySelectorAll('label')]
    .filter((l) => etter.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING)
    .map((l) => l.textContent)
}

test.each([
  ['punkt', punkt, ['Største høyde (m)', 'Materiale', 'Merknad']],
  ['linje', linje, ['Lengde (m)', 'Største høyde (m)', 'Materiale', 'Merknad']],
  ['flate', flate, ['Grunnflate (m²)', 'Største høyde (m)', 'Materiale', 'Merknad']],
])('%s har sine oppgitte felter, og alle unntatt merknad merkes «Mangler»', async (_, geometri, navn) => {
  await velgMur([{ ...lagret, geometri }])

  expect(oppgittfelt()).toEqual(navn)
  for (const n of navn) expect(merker(n)).toBe(n === 'Merknad' ? '' : 'Mangler')
})

test('tiltakstypen byttes med samme «Lagre», navnet står, og byttet kan angres', async () => {
  const { kall } = await velgMur()
  expect(within(felt('Tiltakstype')).getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Mur',
    'Garasje',
    'Tilbygg',
    'Pergola',
    'Balkong',
  ])

  skriv('Tiltakstype', 'garasje')
  expect(merker('Tiltakstype')).toBe('Ikke lagret')
  lagre()

  await waitFor(() => expect(screen.getByRole('button', { name: /^Mur 1/ }).textContent).toContain('Garasje · Linje'))
  expect(puter(kall)[0]).toMatchObject({ innhold: { tiltakstype: 'garasje', navn: 'Mur 1' } })

  await angreKlar()
  trykk('Angre')
  await waitFor(() => expect(felt('Tiltakstype').value).toBe('mur'))
})

test('en ny tegning er en mur til man velger noe annet, og navneforslaget står', async () => {
  const { kall } = vis()
  const ny = await tegnLinje()
  const type = within(ny).getByLabelText<HTMLSelectElement>('Tiltakstype')
  expect(type.value).toBe('mur')

  fireEvent.change(type, { target: { value: 'pergola' } })
  expect(within(ny).getByLabelText<HTMLInputElement>('Navn').value).toBe('Mur 1')
  trykk('Lagre')

  await rad()
  expect(kall.find((k) => k.metode === 'POST')!.innhold).toMatchObject({ tiltakstype: 'pergola', navn: 'Mur 1' })
})

test('oppgitte tall godtar komma og punktum, lagres samlet og vises med komma', async () => {
  const { kall } = await velgMur()
  skriv('Lengde (m)', '12.50')
  skriv('Største høyde (m)', ' 1,25 ')
  skriv('Materiale', 'Granitt')
  skriv('Merknad', 'Ring naboen')

  lagre()

  await waitFor(() => expect(felt('Lengde (m)').value).toBe('12,5'))
  expect(felt('Største høyde (m)').value).toBe('1,25')
  expect(merker('Materiale')).toBe('')
  expect(puter(kall)).toHaveLength(1)
  expect(puter(kall)[0]).toMatchObject({
    innhold: { oppgittLengde: 12.5, oppgittHøyde: 1.25, materiale: 'Granitt', merknad: 'Ring naboen' },
  })

  await angreKlar()
  trykk('Angre')
  await waitFor(() => expect(felt('Materiale').value).toBe(''))
  expect(felt('Lengde (m)').value).toBe('')
})

test.each(['0', '0,00', '-1', '1,005', '1 000', 'tolv'])('«%s» lagres ikke som mål', async (verdi) => {
  const { kall } = await velgMur()
  skriv('Lengde (m)', verdi)

  lagre()

  expect(felt('Lengde (m)').validity.valid).toBe(false)
  expect(puter(kall)).toHaveLength(0)
})

test('ulagrede felter merkes «Ikke lagret» til de lagres eller settes tilbake', async () => {
  await velgMur()
  skriv('Navn', 'Nordmuren')
  skriv('Lengde (m)', '3')
  expect(merker('Navn')).toBe('Ikke lagret')
  expect(merker('Lengde (m)')).toBe('Ikke lagret')
  expect(merker('Materiale')).toBe('Mangler')

  skriv('Navn', 'Mur 1')
  expect(merker('Navn')).toBe('')

  lagre()
  await waitFor(() => expect(merker('Lengde (m)')).toBe(''))
})

test('en geometriendring og angre beholder det man har skrevet', async () => {
  await velgMur()
  skriv('Merknad', 'Husk')
  trykk('Endre punkter')

  trykk('dra et punkt')
  await angreKlar()
  trykk('Angre')
  await geometriIKartet(linje)

  expect(felt('Merknad').value).toBe('Husk')
  expect(screen.queryByRole('dialog')).toBeNull()
})

const forkastvarsel = () => screen.findByRole('dialog', { name: 'Forkast endringene?' })

test.each([
  ['listen', () => fireEvent.click(screen.getByRole('button', { name: /^Mur 2/ }))],
  ['kartet', () => trykk('klikk på den andre')],
])('bytter man tiltaksdel i %s med ulagrede felter, spør appen først', async (_, bytt) => {
  await velgMur([lagret, mur2])
  skriv('Navn', 'Nordmuren')

  bytt()
  await forkastvarsel()
  trykk('Fortsett å redigere')
  expect(felt('Navn').value).toBe('Nordmuren')
  expect(kart()).toBe('2 tegnet, valgt t1')

  bytt()
  await forkastvarsel()
  trykk('Forkast')
  expect(felt('Navn').value).toBe('Mur 2')
  fireEvent.click(screen.getByRole('button', { name: /^Mur 1/ }))
  expect(felt('Navn').value).toBe('Mur 1')
})

test('angre som treffer en annen tiltaksdel, bytter ikke uten å spørre', async () => {
  await velgMur([lagret, mur2])
  skriv('Navn', 'Nordmuren')
  lagre()
  await angreKlar()
  fireEvent.click(screen.getByRole('button', { name: /^Mur 2/ }))
  skriv('Merknad', 'Husk')

  trykk('Angre')

  await forkastvarsel()
  trykk('Fortsett å redigere')
  expect(felt('Merknad').value).toBe('Husk')
})

test('man spørres før man forlater siden med ulagrede felter', async () => {
  await velgMur()
  skriv('Merknad', 'Husk')

  const lukking = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(lukking)
  expect(lukking.defaultPrevented).toBe(true)

  fireEvent.click(screen.getByRole('link', { name: 'Alle prosjekter' }))
  await forkastvarsel()
  trykk('Bli her')
  expect(felt('Merknad').value).toBe('Husk')

  fireEvent.click(screen.getByRole('link', { name: 'Alle prosjekter' }))
  await forkastvarsel()
  trykk('Forkast')
  expect(await screen.findByRole('link', { name: /Mur mot veien/ })).toBeTruthy()
})

test('angres en tiltaksdel med ulagrede felter bort, er de fortsatt vernet', async () => {
  vis({ deler: [{ ...mur2, id: 't9' }] })
  await screen.findByRole('button', { name: /^Mur 2/ })
  trykk('Linje')
  trykk('fullfør linjen')
  await dialog()
  trykk('Lagre')
  await angreKlar()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  skriv('Merknad', 'Husk')

  trykk('Angre')
  await venterPå(['Mur 2'])

  const lukking = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(lukking)
  expect(lukking.defaultPrevented).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: /^Mur 2/ }))
  await forkastvarsel()
  trykk('Fortsett å redigere')

  await waitFor(() => expect(knapp('Gjør om').disabled).toBe(false))
  trykk('Gjør om')
  await waitFor(() => expect(felt('Merknad').value).toBe('Husk'))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('er både en tegning og felter ulagret, nevner varselet begge', async () => {
  await velgMur()
  skriv('Merknad', 'Husk')
  trykk('Linje')
  trykk('sett første punkt')

  fireEvent.click(screen.getByRole('link', { name: 'Alle prosjekter' }))

  const varsel = await screen.findByRole('dialog', { name: 'Tegningen er ikke lagret' })
  expect(varsel.textContent).toContain('tegningen og det du har skrevet')
})

test('en tiltaksdel utenfor eiendommene merkes i listen og i høyre kolonne', async () => {
  vis({ deler: [{ ...lagret, utenforEiendommene: true }, { ...lagret, id: 't2', navn: 'Mur 2', utenforEiendommene: false }] })

  fireEvent.click(await rad())

  const [første, andre] = within(screen.getByRole('list', { name: 'Tiltaksdeler i prosjektet' })).getAllByRole('button')
  expect(første.textContent).toContain('Utenfor eiendommene')
  expect(andre.textContent).not.toContain('Utenfor eiendommene')
  const valgt = screen.getByRole('region', { name: 'Valgt tiltaksdel' })
  expect(valgt.textContent).toContain('utenfor prosjektets eiendommer')

  fireEvent.click(andre)

  expect(valgt.textContent).not.toContain('utenfor prosjektets eiendommer')
})
