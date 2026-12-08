import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from '@/App'

// OpenLayers trenger en ekte nettleser
vi.mock('@/map/MapView', () => ({ MapView: () => null }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const prosjekt = (id: string, navn: string) => ({
  id,
  navn,
  beskrivelse: null,
  kommunenummer: null,
  kommunenavn: null,
  eiendommer: [],
  endret: '2026-11-27T12:00:00Z',
})

function vis() {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === '/api/status') return Response.json({ database: true, postgisVersjon: '3.4.2' })
    if (url === '/api/prosjekter') return Response.json([prosjekt('1', 'Mur mot veien'), prosjekt('2', 'Garasjen')])
    return Response.json([])
  })
  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const ruter = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: ['/prosjekter/1'] })
  render(
    <QueryClientProvider client={klient}>
      <RouterProvider router={ruter} />
    </QueryClientProvider>,
  )
  return { ruter }
}

const melding = /Analyse er ikke tilgjengelig ennå\. Ingenting i prosjektet er kontrollert\./

test('«Analyser tiltak» sier at ingenting er kontrollert, også i et prosjekt uten tiltaksdeler', async () => {
  vis()
  await screen.findByText('Ingen tiltaksdeler ennå.')
  expect(screen.queryByText(melding)).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Analyser tiltak' }))

  expect(screen.getByText(melding)).toBeTruthy()
})

test('meldingen er borte når man har vært i et annet prosjekt', async () => {
  const { ruter } = vis()
  fireEvent.click(await screen.findByRole('button', { name: 'Analyser tiltak' }))

  await act(() => ruter.navigate('/prosjekter/2'))
  await act(() => ruter.navigate('/prosjekter/1'))

  await screen.findByRole('button', { name: 'Analyser tiltak' })
  expect(screen.queryByText(melding)).toBeNull()
})
