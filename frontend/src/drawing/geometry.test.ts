import type { Geometri } from './api'
import { expect, test } from 'vitest'
import { harKryssendeKanter, foreslåttNavn , utenPunkt } from './geometry'

test.each([
  ['et kvadrat', [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], false],
  ['en L-form', [[0, 0], [10, 0], [10, 5], [5, 5], [5, 10], [0, 10], [0, 0]], false],
  ['et dobbeltklikket hjørne', [[0, 0], [10, 0], [10, 0], [10, 10], [0, 0]], false],
  ['en sløyfe', [[0, 0], [10, 10], [10, 0], [0, 10], [0, 0]], true],
  ['et hjørne som berører en annen kant', [[0, 0], [10, 0], [10, 10], [5, 0], [0, 10], [0, 0]], true],
  ['en kant som går tilbake langs seg selv', [[0, 0], [10, 0], [5, 0], [5, 5], [0, 0]], true],
  ['punkter på rett linje', [[0, 0], [5, 0], [10, 0], [0, 0]], true],
])('%s', (_, ring, forventet) => {
  // Koordinater av samme størrelsesorden som i UTM 32
  expect(harKryssendeKanter(ring.map(([x, y]) => [290000 + x, 6700000 + y]))).toBe(forventet)
})

test('foreslår neste ledige murnummer', () => {
  expect(foreslåttNavn([])).toBe('Mur 1')
  expect(foreslåttNavn(['Mur 1', 'Nordmuren', 'Mur 3'])).toBe('Mur 4')
})

test('et punkt kan fjernes fra en linje så lenge to står igjen', () => {
  const linje: Geometri = { type: 'linje', koordinater: [[0, 0], [1, 1], [2, 0]] }
  expect(utenPunkt(linje, 1)).toEqual({ type: 'linje', koordinater: [[0, 0], [2, 0]] })
  expect(utenPunkt({ type: 'linje', koordinater: [[0, 0], [1, 1]] }, 0)).toBeNull()
})

test('fjernes første hjørne i en flate, lukkes ringen i det neste', () => {
  const flate: Geometri = { type: 'flate', koordinater: [[[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]]] }
  expect(utenPunkt(flate, 0)).toEqual({ type: 'flate', koordinater: [[[4, 0], [4, 4], [0, 4], [4, 0]]] })
  expect(utenPunkt({ type: 'flate', koordinater: [[[0, 0], [4, 0], [4, 4], [0, 0]]] }, 1)).toBeNull()
})
