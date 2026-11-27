import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'

type Props = {
  /** En tegning som ikke er lagret */
  tegning: boolean
  /** Felter som ikke er lagret */
  felter: boolean
}

/** Varsler før man forlater siden med noe som ikke er lagret. */
export function LeaveWarning({ tegning, felter }: Props) {
  // Ruteren tåler bare én sperre, så begge deler deler den
  const ulagret = tegning || felter
  // Er prosjektet slettet, er det ingenting å bli værende for
  const sperre = useBlocker(({ nextLocation }) => ulagret && !nextLocation.state?.slettet)

  // Ble tegningen lagret mens varselet sto, fullføres navigeringen
  useEffect(() => {
    if (!ulagret && sperre.state === 'blocked') sperre.proceed()
  }, [ulagret, sperre])

  // Lukking og omlasting av fanen. Da viser nettleseren sin egen tekst.
  useEffect(() => {
    if (!ulagret) return
    const varsle = (hendelse: BeforeUnloadEvent) => hendelse.preventDefault()
    window.addEventListener('beforeunload', varsle)
    return () => window.removeEventListener('beforeunload', varsle)
  }, [ulagret])

  if (sperre.state !== 'blocked') return null
  return (
    <Modal tittel={tegning ? 'Tegningen er ikke lagret' : 'Forkast endringene?'} onLukk={() => sperre.reset()}>
      <p>
        {!tegning
          ? 'Det du har skrevet, er ikke lagret.'
          : felter
            ? 'Forlater du siden, går tegningen og det du har skrevet, tapt.'
            : 'Forlater du siden, går tegningen tapt.'}
      </p>
      <div className="flex gap-2">
        <Button variant="destructive" onClick={() => sperre.proceed()}>
          {tegning ? 'Forlat siden' : 'Forkast'}
        </Button>
        <Button variant="outline" onClick={() => sperre.reset()}>
          Bli her
        </Button>
      </div>
    </Modal>
  )
}
