import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { opprettProsjekt } from './api'
import { ProsjektForm } from './ProsjektForm'

export function NewProsjektPage() {
  const klient = useQueryClient()
  const naviger = useNavigate()
  const opprettelse = useMutation({
    mutationFn: opprettProsjekt,
    onSuccess: () => klient.invalidateQueries({ queryKey: ['prosjekter'] }),
  })

  return (
    <section>
      <h2 className="mb-2 font-semibold">Nytt prosjekt</h2>
      <ProsjektForm
        knapp="Opprett prosjekt"
        lagrer={opprettelse.isPending}
        feilet={opprettelse.isError}
        // Til mutate, ikke useMutation: har brukeren gått videre, skal de ikke flyttes
        onLagre={(skjema) =>
          opprettelse.mutate(skjema, { onSuccess: (prosjekt) => naviger(`/prosjekter/${prosjekt.id}`) })
        }
      />
    </section>
  )
}
