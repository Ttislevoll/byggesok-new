import { useState } from 'react'
import { Link, Outlet } from 'react-router'
import { ServerStatus } from '@/status/ServerStatus'
import { ingenting, MapContentContext } from './mapContent'
import { MapView } from './MapView'

/** Tre kolonner med kartet i midten. Kartet beholdes når man går mellom sidene som deler det. */
export function MapLayout() {
  const [innhold, setInnhold] = useState(ingenting)

  return (
    <div className="grid h-screen grid-cols-[20rem_minmax(0,1fr)_22rem] grid-rows-[minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 overflow-y-auto border-r p-4">
        <h1 className="text-xl font-semibold">Byggesøk</h1>
        <Link to="/" className="text-sm underline underline-offset-4">
          Alle prosjekter
        </Link>
        <MapContentContext value={setInnhold}>
          <Outlet />
        </MapContentContext>
        <footer className="mt-auto text-xs text-muted-foreground">
          <ServerStatus />
        </footer>
      </aside>
      <main className="min-h-0">
        <MapView {...innhold} />
      </main>
      <aside className="overflow-y-auto border-l p-4">
        <h2 className="mb-2 font-semibold">Valgt tiltaksdel</h2>
        <p className="text-sm text-muted-foreground">Ingen tiltaksdel er valgt.</p>
      </aside>
    </div>
  )
}
