import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import type { Geometri } from './api'
import { ComputedMeasures, GeometryDetails } from './Measures'

afterEach(cleanup)

const linje: Geometri = { type: 'linje', koordinater: [[291000, 6704000], [292000, 6704000], [292000, 6704500]] }
const flate: Geometri = {
  type: 'flate',
  koordinater: [[[291000, 6704000], [291100, 6704000], [291100, 6704200], [291000, 6704200], [291000, 6704000]]],
}
const punkt: Geometri = { type: 'punkt', koordinater: [291074.4212345678, 6704324.16] }

/** Vanlige mellomrom, så testene slipper å kjenne tallformatets */
const tekst = (element: HTMLElement) => element.textContent!.replace(/\s/g, ' ')

test('en linje viser lengde med én desimal, merket som ikke oppmålt', () => {
  render(<ComputedMeasures geometri={linje} />)
  const mål = screen.getByRole('region', { name: 'Beregnet fra tegningen' })

  expect(tekst(mål)).toContain('ikke oppmålt')
  expect(tekst(mål)).toContain('Lengde1 499,8 m')
  expect(tekst(mål)).not.toContain('Grunnflate')
  expect(within(mål).queryByRole('textbox')).toBeNull()
})

test('en flate viser grunnflate i hele m² og omkrets', () => {
  render(<ComputedMeasures geometri={flate} />)

  expect(tekst(document.body)).toContain('Grunnflate19 995 m²')
  expect(tekst(document.body)).toContain('Omkrets599,9 m')
})

test('et punkt viser ingen mål', () => {
  const { container } = render(<ComputedMeasures geometri={punkt} />)

  expect(container.textContent).toBe('')
})

test('geometrivisningen er sammenslått og viser type, punkter og sidelengder', () => {
  render(<GeometryDetails geometri={flate} />)
  const visning = screen.getByRole('group') as HTMLDetailsElement

  expect(visning.open).toBe(false)
  expect(tekst(visning)).toContain('Flate')
  expect(tekst(visning)).toContain('EPSG:25832')
  expect(tekst(visning)).toContain('ikke oppmålt')
  // Det lukkende punktet gjentas ikke
  const rader = within(visning).getAllByRole('row', { hidden: true }).map(tekst)
  expect(rader).toHaveLength(5)
  expect(rader[2]).toBe('26 704 000,00291 100,00')
  const sider = within(within(visning).getByRole('list', { hidden: true, name: 'Sidelengder' })).getAllByRole(
    'listitem',
    { hidden: true },
  )
  expect(sider.map(tekst)).toEqual(['1–2: 100,0 m', '2–3: 200,0 m', '3–4: 100,0 m', '4–1: 200,0 m'])
  expect(within(visning).queryByRole('textbox', { hidden: true })).toBeNull()
})

test('et punkt viser koordinatene med to desimaler, nord først, uten sidelengder', () => {
  render(<GeometryDetails geometri={punkt} />)

  expect(tekst(screen.getByRole('group'))).toContain('6 704 324,16291 074,42')
  expect(screen.queryByText('Sidelengder')).toBeNull()
})
