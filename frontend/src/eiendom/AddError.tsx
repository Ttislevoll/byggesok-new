/** Et tillegg av en eiendom sviktet, med forklaringen når det finnes en. */
export function AddError({ forklaring }: { forklaring: string | null }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      Eiendommen ble ikke lagt til{forklaring && `. ${forklaring}`}
    </p>
  )
}
