// @vitest-environment jsdom
import Snap from 'ol/interaction/Snap'
import Map from 'ol/Map'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { lagTiltaksdellag } from './drawingSetup'
import { startMåling } from './measureSetup'

// jsdom mangler ResizeObserver, som kartet bruker
beforeAll(() =>
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  ),
)
afterAll(() => vi.unstubAllGlobals())

const hendelser = { onMålt: () => {}, onAvsluttet: () => {} }

function mål(synlig: boolean) {
  const kart = new Map({ controls: [], interactions: [] })
  const lag = lagTiltaksdellag()
  lag.setVisible(synlig)
  const avslutt = startMåling(kart, lag, 'avstand', hendelser)
  const feste = kart
    .getInteractions()
    .getArray()
    .find((i) => i instanceof Snap)!
  return { lag, feste, avslutt }
}

test('målingen fester seg ikke til skjulte tiltaksdeler', () => {
  const { feste, avslutt } = mål(false)

  expect(feste.getActive()).toBe(false)
  avslutt()
})

test('festingen følger laget mens man måler', () => {
  const { lag, feste, avslutt } = mål(true)
  expect(feste.getActive()).toBe(true)

  lag.setVisible(false)
  expect(feste.getActive()).toBe(false)
  lag.setVisible(true)
  expect(feste.getActive()).toBe(true)
  avslutt()
})
