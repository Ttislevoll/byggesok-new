import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet } from 'react-router'
import { ServerStatus } from '@/status/ServerStatus'
import { ingenting, MapContentContext, MapSearchContext, RightColumnContext } from './mapContent'
import { MapView } from './MapView'

/** Tre kolonner med kartet i midten. Kartet beholdes når man går mellom sidene som deler det. */
export function MapLayout() {
  const [innhold, setInnhold] = useState(ingenting)
  const [høyre, setHøyre] = useState<HTMLElement | null>(null)
  const [søkeplass, setSøkeplass] = useState<HTMLElement | null>(null)

  return (
    <div className="grid h-full grid-cols-[20rem_minmax(0,1fr)_22rem] grid-rows-[minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 overflow-y-auto border-r bg-neutral-200 p-4 [--muted-foreground:var(--color-neutral-600)] [&_input]:bg-background [&_textarea]:bg-background">
        <Link to="/" className="flex items-center gap-1 self-start text-sm underline underline-offset-4">
          <ArrowLeft aria-hidden className="size-4" />
          Alle prosjekter
        </Link>
        <MapContentContext value={setInnhold}>
          <RightColumnContext value={høyre}>
            <MapSearchContext value={søkeplass}>
              <Outlet />
            </MapSearchContext>
          </RightColumnContext>
        </MapContentContext>
        <footer className="mt-auto text-xs text-muted-foreground">
          <ServerStatus />
        </footer>
      </aside>
      <main className="relative min-h-0">
        <MapView {...innhold} />
        {/* Til høyre for zoomknappene. Bare innholdet tar imot musa. */}
        <div
          ref={setSøkeplass}
          className="pointer-events-none absolute top-2 bottom-20 left-12 flex w-80 flex-col items-stretch *:pointer-events-auto"
        />
      </main>
      <aside
        ref={setHøyre}
        className="overflow-y-auto border-l bg-neutral-200 p-4 [--muted-foreground:var(--color-neutral-600)] [&_input]:bg-background [&_textarea]:bg-background"
      />
    </div>
  )
}
