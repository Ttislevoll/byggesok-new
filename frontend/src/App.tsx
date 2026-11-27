import { useQuery } from '@tanstack/react-query'
import { hentKommune } from '@/kommune'
import { MapView } from '@/map/MapView'
import { ProsjektPanel } from '@/prosjekter/ProsjektPanel'
import { ServerStatus } from '@/status/ServerStatus'

export default function App() {
  const kommune = useQuery({ queryKey: ['kommune'], queryFn: hentKommune, staleTime: Infinity })

  return (
    <div className="grid h-screen grid-cols-[20rem_minmax(0,1fr)_22rem] grid-rows-[minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 overflow-y-auto border-r p-4">
        <h1 className="text-xl font-semibold">Byggesøk</h1>
        <ProsjektPanel />
        <footer className="mt-auto text-xs text-muted-foreground">
          <ServerStatus />
        </footer>
      </aside>
      <main className="min-h-0">
        {kommune.data ? (
          <MapView kommune={kommune.data} />
        ) : (
          <p className="p-4 text-sm">{kommune.isError ? 'Får ikke hentet kommunen' : 'Henter kartet …'}</p>
        )}
      </main>
      <aside className="overflow-y-auto border-l p-4">
        <h2 className="mb-2 font-semibold">Valgt tiltaksdel</h2>
        <p className="text-sm text-muted-foreground">Ingen tiltaksdel er valgt.</p>
      </aside>
    </div>
  )
}
