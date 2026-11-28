import { expect, test, vi } from 'vitest'
import { kanVelges, lagBakgrunnskart, lagKartvisning, lagPlanlag, norge, tegnforklaringer, teigFeatures, utstrekning } from './mapSetup'

// Forventede verdier er regnet ut for hånd fra Kartverkets WMTSCapabilities for utm32n:
// øvre venstre hjørne (-2000000, 9045984), og flisbredde 1354 m på nivå 12.
test('henter riktig flis fra Kartverket for et punkt i UTM 32', () => {
  const kilde = lagBakgrunnskart().getSource()!
  const flis = kilde.getTileGrid()!.getTileCoordForCoordAndZ([290000, 6705000], 12)
  const url = kilde.getTileUrlFunction()(flis, 1, kilde.getProjection()!)

  expect(url).toBe('https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/utm32n/12/1728/1691.png')
  expect(kilde.getProjection()!.getCode()).toBe('EPSG:25832')
})

// Ytterpunkter på fastlandet, regnet om til EPSG:25832
test.each([
  ['Lindesnes', 384683, 6428148],
  ['Utvær', 257053, 6775597],
  ['Nordkapp', 1097603, 7979904],
  ['Vardø', 1315029, 7957959],
])('startutsnittet tar med %s', (_, øst, nord) => {
  const [vest, sør, østgrense, nordgrense] = norge

  expect(lagKartvisning().getProjection().getCode()).toBe('EPSG:25832')
  expect(øst).toBeGreaterThan(vest)
  expect(øst).toBeLessThan(østgrense)
  expect(nord).toBeGreaterThan(sør)
  expect(nord).toBeLessThan(nordgrense)
})

test('teiger tegnes med uendrede koordinater, og utsnittet dekker alle', () => {
  const teig = (koordinater: number[][]) => ({
    koordinater: [koordinater],
    nøyaktighetsklasse: null,
    flereMatrikkelenheter: false,
    uregistrertJordsameie: false,
  })
  const a = [[291074.42, 6704324.16], [291067.29, 6704319.66], [291061.8, 6704330.27], [291074.42, 6704324.16]]
  const b = [[292000, 6705000], [292010, 6705000], [292010, 6705010], [292000, 6705000]]

  expect(teigFeatures([teig(a)])[0].getGeometry()!.getCoordinates()).toEqual([a])
  expect(utstrekning([teig(a), teig(b)])).toEqual([291061.8, 6704319.66, 292010, 6705010])
})

// 1:5000 er 1,4 m per piksel ved 0,28 mm per piksel
test('eiendommer kan velges fra omtrent målestokk 1:5000', () => {
  expect(kanVelges(1.32)).toBe(true)
  expect(kanVelges(2.64)).toBe(false)
})

/** Ber laget om et kartbilde slik kartet gjør, uten å hente det */
function kartbilde(lag: ReturnType<typeof lagPlanlag>) {
  const kilde = lag.getSource()!
  const bilde = kilde.getImage([291000, 6703000, 291800, 6703600], 1, 1, kilde.getProjection()!)!
  bilde.load()
  return bilde.getImage() as HTMLImageElement
}

// Tjenester og lagnavn fra DiBKs GetCapabilities. Første lag tegnes nederst.
test.each([
  ['reguleringsplan', 'reguleringsplaner', 'vertikalniva_2,bebyggelsesplan_vn2'],
  ['kommuneplan', 'kommuneplaner', 'kommuneplan,kommunedelplan'],
] as const)('%s hentes fra DiBK i EPSG:25832', (plan, tjeneste, lag) => {
  const url = new URL(kartbilde(lagPlanlag(plan)).src)

  expect(url.origin + url.pathname).toBe(`https://nap.ft.dibk.no/services/wms/${tjeneste}`)
  expect(url.searchParams.get('REQUEST')).toBe('GetMap')
  expect(url.searchParams.get('VERSION')).toBe('1.3.0')
  expect(url.searchParams.get('LAYERS')).toBe(lag)
  expect(url.searchParams.get('CRS')).toBe('EPSG:25832')
  expect(url.searchParams.get('TRANSPARENT')).toBe('TRUE')
})

test.each(['reguleringsplan', 'kommuneplan'] as const)('%s er av fra start, har 60 prosent dekkevne og oppgir kilden', (plan) => {
  const lag = lagPlanlag(plan)

  expect(lag.getVisible()).toBe(false)
  expect(lag.getOpacity()).toBe(0.6)
  expect(lag.getSource()!.getAttributions()!({} as never)).toEqual(['Kilde: Direktoratet for byggkvalitet og kommunene'])
})

// GetLegendGraphic tar bare ett lag, så hver del av planlaget hentes for seg. Øverste lag i kartet står først.
test.each([
  ['reguleringsplan', 'reguleringsplaner', [['Bebyggelsesplan', 'bebyggelsesplan_vn2'], ['Reguleringsplan', 'vertikalniva_2']]],
  ['kommuneplan', 'kommuneplaner', [['Kommunedelplan', 'kommunedelplan'], ['Kommuneplan', 'kommuneplan']]],
] as const)('tegnforklaringen for %s gjelder kartutsnittet og hentes fra samme tjeneste', (plan, tjeneste, deler) => {
  const utsnitt = { område: [290500, 6703500, 291500, 6704500], bredde: 800, høyde: 600 }

  const svaret = tegnforklaringer(plan, utsnitt)

  expect(svaret.map((del) => [del.navn, new URL(del.url).searchParams.get('LAYER')])).toEqual(deler)
  for (const del of svaret) {
    const url = new URL(del.url)
    expect(url.origin + url.pathname).toBe(`https://nap.ft.dibk.no/services/wms/${tjeneste}`)
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      REQUEST: 'GetLegendGraphic',
      FORMAT: 'image/png',
      CRS: 'EPSG:25832',
      SRS: 'EPSG:25832',
      BBOX: '290500,6703500,291500,6704500',
      SRCWIDTH: '800',
      SRCHEIGHT: '600',
      LEGEND_OPTIONS: 'hideEmptyRules:true',
    })
    // WIDTH og HEIGHT styrer størrelsen på symbolene i en tegnforklaring, ikke utsnittet
    expect(url.searchParams.has('WIDTH')).toBe(false)
  }
})

/** Svaret fra tjenesten: et bilde eller en feil. WMS-feil kommer som XML, så bildet kan ikke leses. */
async function svar(bilde: HTMLImageElement, type: 'load' | 'error') {
  bilde.dispatchEvent(new Event(type))
  await new Promise((ferdig) => setTimeout(ferdig))
}

/** Verdiene `feilet` har skiftet til */
function følgFeil(lag: ReturnType<typeof lagPlanlag>) {
  const skifter: boolean[] = []
  lag.on('propertychange', (h) => h.key === 'feilet' && skifter.push(lag.get('feilet') as boolean))
  return skifter
}

test('et planlag melder fra når kartbildet ikke kommer, og når det kommer igjen', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const lag = lagPlanlag('kommuneplan')
  const meldt = følgFeil(lag)
  lag.setVisible(true)

  await svar(kartbilde(lag), 'error')
  expect(meldt).toEqual([true])

  const kilde = lag.getSource()!
  const bilde = kilde.getImage([295000, 6703000, 295800, 6703600], 1, 1, kilde.getProjection()!)!
  bilde.load()
  await svar(bilde.getImage() as HTMLImageElement, 'load')
  expect(meldt).toEqual([true, false])
})

// OpenLayers henter ikke et mislykket bilde av samme utsnitt på nytt av seg selv
test('slås et planlag av og på etter en feil, glemmes feilen og kartbildet hentes på nytt', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const lag = lagPlanlag('reguleringsplan')
  const meldt = følgFeil(lag)
  lag.setVisible(true)
  const feilet = kartbilde(lag)
  await svar(feilet, 'error')

  lag.setVisible(false)
  expect(meldt.at(-1)).toBe(false)
  lag.setVisible(true)

  const nytt = kartbilde(lag)
  expect(nytt).not.toBe(feilet)
  expect(nytt.src).toBe(feilet.src)
})
