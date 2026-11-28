import type { ReactNode } from 'react'
import { matrikkeltekst, type Eiendom } from './api'

const dato = new Intl.DateTimeFormat('nb-NO', { dateStyle: 'long' })

type Props = {
  eiendom: Eiendom
  kommunenavn: string | null
  hentet?: string
  /** Står inne i en rad som allerede viser matrikkelnummeret */
  innfelt?: boolean
  children?: ReactNode
}

export function EiendomInfo({ eiendom, kommunenavn, hentet, innfelt, children }: Props) {
  const klasser = [...new Set(eiendom.teiger.map((t) => t.nøyaktighetsklasse ?? 'ikke oppgitt'))]
  const rader: [string, string | number][] = [
    ['Kommune', `${kommunenavn ?? ''} (${eiendom.kommunenummer})`.trim()],
    ['Gnr', eiendom.gnr],
    ['Bnr', eiendom.bnr],
    ...(eiendom.festenr ? [['Festenr', eiendom.festenr] as [string, number]] : []),
    ['Adresse', eiendom.adresser.join(', ') || 'Ingen adresse'],
    ['Teiger', eiendom.teiger.length],
    ['Nøyaktighetsklasse', klasser.join(', ')],
    ...(hentet ? [['Hentet', dato.format(new Date(hentet))] as [string, string]] : []),
  ]

  return (
    <section
      aria-label="Eiendomsinfo"
      className={`flex flex-col gap-2 p-3 text-sm ${innfelt ? 'border-t' : 'rounded-lg border bg-background'}`}
    >
      {!innfelt && <h3 className="font-semibold">{matrikkeltekst(eiendom)}</h3>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {rader.map(([navn, verdi]) => (
          <div key={navn} className="contents">
            <dt className="text-muted-foreground">{navn}</dt>
            <dd className="break-words">{verdi}</dd>
          </div>
        ))}
      </dl>
      {eiendom.teiger.some((t) => t.flereMatrikkelenheter) && (
        <p className="font-medium">Varsel: Kilden oppgir en teig med flere matrikkelenheter.</p>
      )}
      {eiendom.teiger.some((t) => t.uregistrertJordsameie) && (
        <p className="font-medium">Varsel: Kilden oppgir uregistrert jordsameie.</p>
      )}
      <p className="text-xs text-muted-foreground">
        Grensene kommer fra Kartverket, kan være upresise og er ikke juridisk dokumentert.
      </p>
      {children}
    </section>
  )
}
