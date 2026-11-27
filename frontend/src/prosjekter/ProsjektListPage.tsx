import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ServerStatus } from '@/status/ServerStatus'
import { hentProsjekter, type Prosjekt } from './api'
import { NewProsjektDialog } from './NewProsjektDialog'

const dato = new Intl.DateTimeFormat('nb-NO', { dateStyle: 'long' })

const maksPåKortet = 3

function ProsjektCardEiendommer({ eiendommer }: { eiendommer: Prosjekt['eiendommer'] }) {
  if (eiendommer.length === 0) return null
  return (
    <ul aria-label="Eiendommer">
      {eiendommer.slice(0, maksPåKortet).map((e) => (
        <li key={e.id} className="break-words">
          {e.adresser[0] ?? `${e.gnr}/${e.bnr}${e.festenr ? `/${e.festenr}` : ''}`}
        </li>
      ))}
      {eiendommer.length > maksPåKortet && <li>og {eiendommer.length - maksPåKortet} til</li>}
    </ul>
  )
}

export function ProsjektListPage() {
  const prosjekter = useQuery({ queryKey: ['prosjekter'], queryFn: hentProsjekter })
  const [nytt, setNytt] = useState(false)

  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col gap-6 p-8">
      <main className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">Prosjekter</h2>
          <Button onClick={() => setNytt(true)}>Nytt prosjekt</Button>
          {nytt && <NewProsjektDialog onLukk={() => setNytt(false)} />}
        </div>
        {prosjekter.isPending && <p>Henter prosjekter …</p>}
        {prosjekter.isError && <p role="alert">Får ikke hentet prosjektene</p>}
        {prosjekter.data?.length === 0 && <p className="text-muted-foreground">Ingen prosjekter ennå.</p>}
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-4">
          {prosjekter.data?.map((prosjekt) => (
            <li key={prosjekt.id}>
              <Link to={`/prosjekter/${prosjekt.id}`} className="block h-full rounded-xl">
                <Card className="h-full hover:bg-muted/50">
                  <CardHeader>
                    <CardTitle className="break-words">
                      <h3>{prosjekt.navn}</h3>
                    </CardTitle>
                    {prosjekt.kommunenummer && <CardDescription>{prosjekt.kommunenavn}</CardDescription>}
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-between gap-3">
                    <ProsjektCardEiendommer eiendommer={prosjekt.eiendommer} />
                    {prosjekt.beskrivelse && <p className="line-clamp-3 break-words">{prosjekt.beskrivelse}</p>}
                    <p className="mt-auto text-xs text-muted-foreground">
                      Sist endret {dato.format(new Date(prosjekt.endret))}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </main>

      <footer className="mt-auto text-xs text-muted-foreground">
        <ServerStatus />
      </footer>
    </div>
  )
}
