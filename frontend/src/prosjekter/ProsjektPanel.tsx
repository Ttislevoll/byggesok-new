import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { hentProsjekter, opprettProsjekt } from './api'
import { ProsjektDetails } from './ProsjektDetails'
import { ProsjektForm } from './ProsjektForm'

export function ProsjektPanel() {
  const klient = useQueryClient()
  const [åpentId, setÅpentId] = useState<string | null>(null)
  const prosjekter = useQuery({ queryKey: ['prosjekter'], queryFn: hentProsjekter })
  const opprettelse = useMutation({
    mutationFn: opprettProsjekt,
    onSuccess: async (prosjekt) => {
      await klient.invalidateQueries({ queryKey: ['prosjekter'] })
      setÅpentId(prosjekt.id)
    },
  })

  const åpent = prosjekter.data?.find((p) => p.id === åpentId)
  if (åpent) {
    // key: ny tilstand for hvert prosjekt
    return <ProsjektDetails key={åpent.id} prosjekt={åpent} onLukk={() => setÅpentId(null)} />
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="mb-2 font-semibold">Nytt prosjekt</h2>
        <ProsjektForm
          knapp="Opprett prosjekt"
          lagrer={opprettelse.isPending}
          feilet={opprettelse.isError}
          onLagre={opprettelse.mutate}
        />
      </section>

      <section className="text-sm">
        <h2 className="mb-2 text-base font-semibold">Prosjekter</h2>
        {prosjekter.isPending && <p>Henter prosjekter …</p>}
        {prosjekter.isError && <p role="alert">Får ikke hentet prosjektene</p>}
        {prosjekter.data?.length === 0 && <p className="text-muted-foreground">Ingen prosjekter ennå.</p>}
        <ul className="flex flex-col">
          {prosjekter.data?.map((prosjekt) => (
            <li key={prosjekt.id}>
              <Button variant="ghost" className="w-full justify-start" onClick={() => {
                  opprettelse.reset()
                  setÅpentId(prosjekt.id)
                }}>
                <span className="truncate">{prosjekt.navn}</span>
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
