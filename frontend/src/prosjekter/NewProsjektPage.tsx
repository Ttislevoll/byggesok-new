import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { matrikkeltekst, type Matrikkel } from '@/eiendom/api'
import { EiendomInfo } from '@/eiendom/EiendomInfo'
import { EiendomSearch } from '@/eiendom/EiendomSearch'
import { OppslagStatus } from '@/eiendom/OppslagStatus'
import { useOppslag } from '@/eiendom/queries'
import { useMapContent } from '@/map/mapContent'
import { opprettProsjekt } from './api'
import { ProsjektForm } from './ProsjektForm'

const ingenTeiger: never[] = []

export function NewProsjektPage() {
  const klient = useQueryClient()
  const naviger = useNavigate()
  const [valgt, setValgt] = useState<Matrikkel | null>(null)
  const oppslag = useOppslag(valgt)
  const funnet = valgt ? oppslag.data : undefined

  // Ny liste for hvert valg, så kartet flytter seg også når samme treff velges igjen
  const teiger = funnet?.teiger
  const utsnitt = useMemo(() => (valgt && teiger ? [...teiger] : null), [valgt, teiger])
  useMapContent(ingenTeiger, teiger ?? ingenTeiger, utsnitt)

  const opprettelse = useMutation({
    mutationFn: opprettProsjekt,
    onSuccess: () => klient.invalidateQueries({ queryKey: ['prosjekter'] }),
  })

  return (
    <>
      <section>
        <h2 className="mb-2 font-semibold">Nytt prosjekt</h2>
        <ProsjektForm
          knapp="Opprett prosjekt"
          lagrer={opprettelse.isPending || oppslag.isFetching}
          feil={opprettelse.error}
          // Til mutate, ikke useMutation: har brukeren gått videre, skal de ikke flyttes
          onLagre={(skjema) =>
            opprettelse.mutate(
              { ...skjema, eiendom: funnet ? valgt! : undefined },
              { onSuccess: (prosjekt) => naviger(`/prosjekter/${prosjekt.id}`) },
            )
          }
        >
          {funnet && (
            <p className="flex items-center justify-between gap-2">
              <span>Legges til: {matrikkeltekst(funnet)}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  opprettelse.reset()
                  setValgt(null)
                }}
              >
                Fjern valget
              </Button>
            </p>
          )}
        </ProsjektForm>
      </section>
      <EiendomSearch
        kommunenummer={null}
        onVelg={(matrikkel) => {
          opprettelse.reset()
          setValgt(matrikkel)
        }}
      />
      <OppslagStatus henter={oppslag.isFetching} feil={oppslag.error} />
      {funnet && <EiendomInfo eiendom={funnet} kommunenavn={funnet.kommunenavn} />}
    </>
  )
}
