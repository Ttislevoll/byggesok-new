import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { MeasureResult } from './MeasureResult'

afterEach(cleanup)

const a = [291000, 6704000]
const b = [291100, 6704000]
const c = [291100, 6704200]
const tekst = () => screen.getByRole('status').textContent!.replace(/\s/g, ' ')

test('en avstand viser totalen over alle sidene', () => {
  render(<MeasureResult type="avstand" geometri={{ type: 'linje', koordinater: [a, b, c] }} />)

  expect(tekst()).toBe('Totalt: 300,0 mikke oppmålt')
})

test('et areal viser areal og omkrets', () => {
  const d = [291000, 6704200]
  render(<MeasureResult type="areal" geometri={{ type: 'flate', koordinater: [[a, b, c, d, a]] }} />)

  expect(tekst()).toBe('Areal: 19 995 m²Omkrets: 599,9 mikke oppmålt')
})

test('uten tre punkter finnes ikke noe areal ennå', () => {
  render(<MeasureResult type="areal" geometri={{ type: 'flate', koordinater: [[a, b]] }} />)

  expect(screen.queryByRole('status')).toBeNull()
})

test('kryssende kanter gir ikke noe areal', () => {
  const ring = [[0, 0], [10, 10], [10, 0], [0, 10], [0, 0]].map(([x, y]) => [291000 + x, 6704000 + y])
  render(<MeasureResult type="areal" geometri={{ type: 'flate', koordinater: [ring] }} />)

  expect(tekst()).toContain('Kantene krysser hverandre')
  expect(tekst()).not.toContain('Areal:')
})
