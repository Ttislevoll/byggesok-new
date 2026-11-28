import type { ComponentProps } from 'react'
import { tiltakstyper } from './api'

/** Nedtrekkslisten med tiltakstypene. */
export function TiltakstypeSelect(props: Omit<ComponentProps<'select'>, 'className' | 'children'>) {
  return (
    <select {...props} className="h-8 rounded-lg border border-input bg-background px-2">
      {Object.entries(tiltakstyper).map(([verdi, tekst]) => (
        <option key={verdi} value={verdi}>
          {tekst}
        </option>
      ))}
    </select>
  )
}
