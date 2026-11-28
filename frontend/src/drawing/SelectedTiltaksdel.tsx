import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { forklaring } from '@/lib/request'
import { geometrinavn, tiltakstyper, type Redigering, type Tiltaksdel } from './api'
import { FieldInput } from './FieldInput'
import { hovedfelter, oppgittfelterFor, type Felt, type Felttekster } from './fields'
import { ComputedMeasures, GeometryDetails } from './Measures'

type Props = {
  tiltaksdel: Tiltaksdel
  redigering: Redigering | null
  /** Mens man tegner noe nytt, kan geometrien ikke endres */
  låst: boolean
  tekster: Felttekster
  /** Feltene som ikke er lagret */
  ulagrede: Set<Felt>
  onSkriv: (felt: Felt, tekst: string) => void
  onRediger: (redigering: Redigering | null) => void
  onLagre: () => Promise<unknown>
  onSlett: () => Promise<unknown>
}

const redigeringsvalg: Record<Redigering, { navn: string; hjelp: string }> = {
  punkter: {
    navn: 'Endre punkter',
    hjelp: 'Dra et punkt for å flytte det, eller dra på en kant for å sette inn et nytt. Klikk på et punkt og trykk Delete for å fjerne det. En linje må ha minst to punkter, en flate tre.',
  },
  flytt: { navn: 'Flytt', hjelp: 'Dra i tiltaksdelen for å flytte den.' },
}

/** Innholdet i høyre kolonne for den valgte tiltaksdelen. */
export function SelectedTiltaksdel(props: Props) {
  const { tiltaksdel, redigering, låst, tekster, ulagrede, onSkriv, onRediger, onLagre, onSlett } = props
  const endring = useMutation({ mutationFn: onLagre })
  const sletting = useMutation({ mutationFn: onSlett })
  // Et punkt har ingen punkter å sette inn eller fjerne
  const valg: Redigering[] = tiltaksdel.geometri.type === 'punkt' ? ['flytt'] : ['punkter', 'flytt']

  const felter = (liste: typeof hovedfelter) =>
    liste.map((v) => (
      <FieldInput
        key={v.felt}
        {...v}
        tekst={tekster[v.felt]}
        ulagret={ulagrede.has(v.felt)}
        onSkriv={(tekst) => onSkriv(v.felt, tekst)}
      />
    ))

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">
        {tiltakstyper[tiltaksdel.tiltakstype]} · {geometrinavn[tiltaksdel.geometri.type]}
      </p>
      {tiltaksdel.utenforEiendommene && (
        <p className="text-destructive">
          Hele eller deler av tiltaksdelen ligger utenfor prosjektets eiendommer. Matrikkelgrensene kan være upresise.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {valg.map((v) => (
          <Button
            key={v}
            variant={redigering === v ? 'default' : 'outline'}
            aria-pressed={redigering === v}
            disabled={låst}
            onClick={() => onRediger(v)}
          >
            {redigeringsvalg[v].navn}
          </Button>
        ))}
        {redigering && (
          <Button variant="outline" onClick={() => onRediger(null)}>
            Ferdig
          </Button>
        )}
      </div>
      {redigering && <p className="text-xs">{redigeringsvalg[redigering].hjelp} Esc avslutter.</p>}
      <ComputedMeasures geometri={tiltaksdel.geometri} />
      <GeometryDetails geometri={tiltaksdel.geometri} />
      <form
        className="flex flex-col gap-2"
        onSubmit={(hendelse) => {
          hendelse.preventDefault()
          endring.mutate()
        }}
      >
        {felter(hovedfelter)}
        <h3 className="mt-2 font-semibold">Oppgitt av deg</h3>
        {felter(oppgittfelterFor(tiltaksdel.geometri.type))}
        {endring.isError && (
          <p role="alert" className="text-destructive">
            Endringen ble ikke lagret{forklaring(endring.error) && `. ${forklaring(endring.error)}`}
          </p>
        )}
        <Button type="submit" className="self-start" disabled={endring.isPending}>
          Lagre
        </Button>
      </form>
      {sletting.isError && (
        <p role="alert" className="text-destructive">
          Tiltaksdelen ble ikke slettet
        </p>
      )}
      <Button variant="outline" className="self-start" disabled={sletting.isPending} onClick={() => sletting.mutate()}>
        Slett tiltaksdelen
      </Button>
    </div>
  )
}
