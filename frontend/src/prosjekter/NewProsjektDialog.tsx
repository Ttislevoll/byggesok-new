import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Modal } from '@/components/ui/modal'
import { opprettProsjekt } from './api'
import { ProsjektForm } from './ProsjektForm'

export function NewProsjektDialog({ onLukk }: { onLukk: () => void }) {
  const klient = useQueryClient()
  const naviger = useNavigate()
  const opprettelse = useMutation({
    mutationFn: opprettProsjekt,
    onSuccess: () => klient.invalidateQueries({ queryKey: ['prosjekter'] }),
  })

  return (
    <Modal tittel="Nytt prosjekt" onLukk={onLukk}>
      <ProsjektForm
        knapp="Opprett prosjekt"
        lagrer={opprettelse.isPending}
        feil={opprettelse.error}
        // Til mutate, ikke useMutation: har brukeren avbrutt, skal de ikke flyttes
        onLagre={(skjema) =>
          opprettelse.mutate(skjema, { onSuccess: (prosjekt) => naviger(`/prosjekter/${prosjekt.id}`) })
        }
        onAvbryt={onLukk}
      />
    </Modal>
  )
}
