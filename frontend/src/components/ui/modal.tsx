import { Dialog } from 'radix-ui'
import type { ReactNode } from 'react'

type Props = {
  tittel: string
  /** Kalles ved Esc. Uten den kan dialogen bare lukkes med knappene i den. */
  onLukk?: () => void
  children: ReactNode
}

/** En dialog som vises så lenge den er montert. Klikk utenfor lukker den aldri. */
export function Modal({ tittel, onLukk, children }: Props) {
  return (
    <Dialog.Root open onOpenChange={(åpen) => !åpen && onLukk?.()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 flex w-full max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border bg-background p-4 text-sm shadow-lg"
          onInteractOutside={(hendelse) => hendelse.preventDefault()}
          onEscapeKeyDown={(hendelse) => !onLukk && hendelse.preventDefault()}
        >
          <Dialog.Title className="text-base font-semibold">{tittel}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
