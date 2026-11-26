import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ServerStatus } from './ServerStatus'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function vis(svar: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(svar))
  const klient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={klient}>
      <ServerStatus />
    </QueryClientProvider>,
  )
}

test('viser PostGIS-versjonen når alt virker', async () => {
  vis(async () => Response.json({ database: true, postgisVersjon: '3.4.2' }))

  expect(await screen.findByText('Database med PostGIS 3.4.2')).toBeTruthy()
})

test('sier fra når databasen ikke svarer', async () => {
  vis(async () => Response.json({ database: false, postgisVersjon: null }))

  expect(await screen.findByText('Backend får ikke kontakt med databasen')).toBeTruthy()
})

test('sier fra når PostGIS mangler', async () => {
  vis(async () => Response.json({ database: true, postgisVersjon: null }))

  expect(await screen.findByText('Databasen mangler PostGIS')).toBeTruthy()
})

test('sier fra når backend ikke svarer', async () => {
  vis(async () => new Response(null, { status: 502 }))

  expect(await screen.findByText('Får ikke kontakt med backend')).toBeTruthy()
})
