import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { matrikkeltekst, type NyEiendom, type Oppslag } from '@/eiendom/api'
import { EiendomPanel, type TillagtEiendom } from '@/eiendom/EiendomPanel'
import { oppslagsvalg, tilleggsnøkkel } from '@/eiendom/queries'
import { opprettProsjekt } from './api'
import { ProsjektForm } from './ProsjektForm'

type Valgt = TillagtEiendom & Oppslag & NyEiendom

export function NewProsjektPage() {
  const klient = useQueryClient()
  const naviger = useNavigate()
  const [valgte, setValgte] = useState<Valgt[]>([])
  const leggerTil = useIsMutating({ mutationKey: tilleggsnøkkel }) > 0

  const opprettelse = useMutation({
    mutationFn: opprettProsjekt,
    onSuccess: () => klient.invalidateQueries({ queryKey: ['prosjekter'] }),
  })

  // Ingenting lagres før prosjektet opprettes. Oppslaget gir teigene til kartet.
  async function leggTil(ny: NyEiendom) {
    const oppslag = await klient.fetchQuery(oppslagsvalg(ny))
    const id = matrikkeltekst(ny)
    opprettelse.reset()
    setValgte((forrige) => (forrige.some((e) => e.id === id) ? forrige : [...forrige, { ...oppslag, ...ny, id }]))
    return oppslag
  }

  return (
    <>
      <section>
        <h2 className="mb-2 font-semibold">Nytt prosjekt</h2>
        <ProsjektForm
          knapp="Opprett prosjekt"
          lagrer={opprettelse.isPending || leggerTil}
          feil={opprettelse.error}
          // Til mutate, ikke useMutation: har brukeren gått videre, skal de ikke flyttes
          onLagre={(skjema) =>
            opprettelse.mutate(
              {
                ...skjema,
                eiendommer: valgte.map(({ kommunenummer, gnr, bnr, festenr, kilde }) => ({
                  kommunenummer,
                  gnr,
                  bnr,
                  festenr,
                  kilde,
                })),
              },
              { onSuccess: (prosjekt) => naviger(`/prosjekter/${prosjekt.id}`) },
            )
          }
        />
      </section>
      <EiendomPanel
        eiendommer={valgte}
        lastet
        kommunenummer={valgte[0]?.kommunenummer ?? null}
        kommunenavn={valgte[0]?.kommunenavn ?? null}
        leggTil={leggTil}
        radhandling={(eiendom) => (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Fjern ${eiendom.id}`}
            onClick={() => {
              opprettelse.reset()
              setValgte((forrige) => forrige.filter((e) => e.id !== eiendom.id))
            }}
          >
            Fjern
          </Button>
        )}
      />
    </>
  )
}
