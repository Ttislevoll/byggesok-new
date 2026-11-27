import { useId } from 'react'
import { geometrinavn, type Geometri } from './api'
import { hjørnerI, punkterI } from './geometry'
import { beregnedeMål, formaterAreal, formaterLengde, sidelengder } from './measure'

/** Målene utledet fra tegningen, som ren tekst så de ikke forveksles med de oppgitte. */
export function ComputedMeasures({ geometri }: { geometri: Geometri }) {
  const id = useId()
  const mål = beregnedeMål(geometri)
  if (!mål) return null
  const rader =
    'lengde' in mål
      ? [['Lengde', formaterLengde(mål.lengde)]]
      : [
          ['Grunnflate', formaterAreal(mål.grunnflate)],
          ['Omkrets', formaterLengde(mål.omkrets)],
        ]

  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="font-semibold">
        Beregnet fra tegningen
      </h3>
      <p className="text-xs text-muted-foreground">ikke oppmålt</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3">
        {rader.map(([navn, verdi]) => (
          <div key={navn} className="contents">
            <dt>{navn}</dt>
            <dd className="tabular-nums">{verdi}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const koordinat = new Intl.NumberFormat('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Sammenslått og skrivebeskyttet visning av punktene og sidene. */
export function GeometryDetails({ geometri }: { geometri: Geometri }) {
  const id = useId()
  const punkter = hjørnerI(geometri)
  const sider = geometri.type === 'punkt' ? [] : sidelengder(punkterI(geometri))

  return (
    <details>
      <summary className="cursor-pointer font-semibold">Geometri</summary>
      <div className="mt-1 flex flex-col gap-2 tabular-nums">
        <p>
          {geometrinavn[geometri.type]}
          <span className="block text-xs text-muted-foreground">EUREF89 UTM 32 (EPSG:25832), ikke oppmålt</span>
        </p>
        <table className="text-right text-xs">
          <thead>
            <tr>
              <th className="text-left">Punkt</th>
              <th>Nord</th>
              <th>Øst</th>
            </tr>
          </thead>
          <tbody>
            {punkter.map(([øst, nord], i) => (
              <tr key={i}>
                <td className="text-left">{i + 1}</td>
                <td>{koordinat.format(nord)}</td>
                <td>{koordinat.format(øst)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {sider.length > 0 && (
          <div>
            <h4 id={id} className="font-medium">
              Sidelengder
            </h4>
            <ul aria-labelledby={id} className="text-xs">
              {sider.map((lengde, i) => (
                <li key={i}>
                  {i + 1}–{((i + 1) % punkter.length) + 1}: {formaterLengde(lengde)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  )
}
