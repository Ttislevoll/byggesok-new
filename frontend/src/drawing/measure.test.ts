import { expect, test } from 'vitest'
import { beregnedeMål } from './measure'

// Fasit fra PostGIS: ST_Length, ST_Area og ST_Perimeter på geography(ST_Transform(geom, 4326))
test('en linje får geodetisk lengde, ikke lengden i kartplanet', () => {
  const mål = beregnedeMål({ type: 'linje', koordinater: [[291000, 6704000], [292000, 6704000], [292000, 6704500]] })

  // I kartplanet er den 1500 m
  expect(mål).toEqual({ lengde: expect.closeTo(1499.8022, 3) })
})

test('en flate får geodetisk grunnflate og omkrets', () => {
  const mål = beregnedeMål({
    type: 'flate',
    koordinater: [[[291000, 6704000], [291100, 6704000], [291100, 6704200], [291000, 6704200], [291000, 6704000]]],
  })

  expect(mål).toEqual({ grunnflate: expect.closeTo(19994.5996, 2), omkrets: expect.closeTo(599.919, 3) })
})

test('grunnflaten er positiv uansett hvilken vei flaten er tegnet', () => {
  const ring = [[291000, 6704000], [291000, 6704200], [291100, 6704200], [291100, 6704000], [291000, 6704000]]

  expect(beregnedeMål({ type: 'flate', koordinater: [ring] })).toMatchObject({
    grunnflate: expect.closeTo(19994.5996, 2),
  })
})

test('et punkt har ingen mål', () => {
  expect(beregnedeMål({ type: 'punkt', koordinater: [291000, 6704000] })).toBeNull()
})
