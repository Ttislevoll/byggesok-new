import { forklaring } from '@/lib/request'

export function OppslagStatus({ henter, feil }: { henter: boolean; feil: Error | null }) {
  if (henter) return <p className="text-sm">Henter eiendommen …</p>
  if (!feil) return null
  return (
    <p role="alert" className="text-sm text-destructive">
      {forklaring(feil) ?? 'Får ikke hentet eiendommen'}
    </p>
  )
}
