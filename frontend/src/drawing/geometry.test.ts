import { expect, test } from 'vitest'
import { harKryssendeKanter, foreslåttNavn } from './geometry'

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
