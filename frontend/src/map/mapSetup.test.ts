import { expect, test } from 'vitest'
import { kanVelges, lagBakgrunnskart, lagKartvisning, norge, teigFeatures, utstrekning } from './mapSetup'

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
