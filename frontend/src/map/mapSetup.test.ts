import { expect, test } from 'vitest'
import type { Kommune } from '@/kommune'
import { lagBakgrunnskart, lagKartvisning } from './mapSetup'

// Forventede verdier er regnet ut for hånd fra Kartverkets WMTSCapabilities for utm32n:
// øvre venstre hjørne (-2000000, 9045984), og flisbredde 1354 m på nivå 12.
test('henter riktig flis fra Kartverket for et punkt i UTM 32', () => {
  const kilde = lagBakgrunnskart().getSource()!
  const flis = kilde.getTileGrid()!.getTileCoordForCoordAndZ([290000, 6705000], 12)
  const url = kilde.getTileUrlFunction()(flis, 1, kilde.getProjection()!)

  expect(url).toBe('https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/utm32n/12/1728/1691.png')
  expect(kilde.getProjection()!.getCode()).toBe('EPSG:25832')
})

// Samme senter som i backend/Byggesok.Api/appsettings.json
const askøy: Kommune = { nummer: '4627', navn: 'Askøy', senter: [284065, 6714636] }

// Avgrensningsboks for kommune 4627 fra ws.geonorge.no/kommuneinfo
test('starter over Askøy i EPSG:25832', () => {
  const visning = lagKartvisning(askøy)
  const [øst, nord] = visning.getCenter()!

  expect(visning.getProjection().getCode()).toBe('EPSG:25832')
  expect(øst).toBeGreaterThan(275610)
  expect(øst).toBeLessThan(295162)
  expect(nord).toBeGreaterThan(6700066)
  expect(nord).toBeLessThan(6728790)
})
