/** I et felt eller en dialog gjelder tastene det man skriver, ikke kartet. */
export const iFeltEllerDialog = (hendelse: KeyboardEvent) =>
  Boolean((hendelse.target as HTMLElement).closest?.('input, textarea, select, [role=dialog]'))

/** Ctrl+bokstav, eller Cmd på Mac */
export const erKommando = (hendelse: KeyboardEvent, bokstav: string) =>
  (hendelse.ctrlKey || hendelse.metaKey) && hendelse.key.toLowerCase() === bokstav
