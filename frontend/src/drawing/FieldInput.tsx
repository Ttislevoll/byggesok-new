import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { tallmønster, type hovedfelter } from './fields'
import { TiltakstypeSelect } from './TiltakstypeSelect'

type Props = (typeof hovedfelter)[number] & {
  tekst: string
  ulagret: boolean
  onSkriv: (tekst: string) => void
}

/** Ett felt i skjemaet for den valgte tiltaksdelen, med merkene «Ikke lagret» og «Mangler». */
export function FieldInput({ felt, navn, art, ventet, tekst, ulagret, onSkriv }: Props) {
  const id = useId()
  const merker = [ventet && !tekst.trim() && 'Mangler', ulagret && 'Ikke lagret'].filter(Boolean).join(' · ')
  const felles = {
    id,
    value: tekst,
    'aria-describedby': merker ? `${id}merker` : undefined,
    onChange: (e: { target: { value: string } }) => onSkriv(e.target.value),
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between gap-2">
        <label htmlFor={id}>{navn}</label>
        {merker && (
          <span id={`${id}merker`} className="text-xs text-amber-800">
            {merker}
          </span>
        )}
      </div>
      {art === 'tiltakstype' ? (
        <TiltakstypeSelect {...felles} />
      ) : art === 'lang' ? (
        <Textarea {...felles} />
      ) : art === 'tall' ? (
        <Input {...felles} inputMode="decimal" pattern={tallmønster} title="Et tall større enn null, med maks to desimaler" />
      ) : (
        <Input {...felles} maxLength={200} {...(felt === 'navn' && { required: true, pattern: String.raw`.*\S.*` })} />
      )}
    </div>
  )
}
