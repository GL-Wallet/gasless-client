import type { SetStateAction } from 'react'
import type { Passcode } from '../model/types'
import { cn } from '@/shared/lib/utils'
import { Delete, Fingerprint } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { NUMBERS, PASSCODE_LENGTH } from '../constants'

interface Props {
  passcode?: Passcode
  isBiometryEnabled?: boolean
  setPasscode: (passcode: SetStateAction<Passcode>) => void
  handleBiometry?: () => void
}

export function PasscodePad({
  passcode,
  isBiometryEnabled,
  setPasscode,
  handleBiometry,
}: Props) {
  const [enteredDigits, setEnteredDigits] = useState<number[]>([])

  const handleNumberClick = (n: number) => {
    if (enteredDigits.length < PASSCODE_LENGTH) {
      setEnteredDigits(prev => [...prev, n])

      if (enteredDigits.length === PASSCODE_LENGTH - 1) {
        setPasscode([...enteredDigits, n].join(''))
      }
    }
  }

  const handleDeleteClick = useCallback(() => {
    setEnteredDigits(prev => prev.slice(0, -1))
  }, [])

  useEffect(() => {
    if (passcode) {
      setEnteredDigits(Array.from(passcode, Number))
    }
    else if (passcode === null) {
      setEnteredDigits([])
    }
  }, [passcode])

  const key = 'flex size-[76px] select-none items-center justify-center rounded-full text-[28px] font-normal tabular-nums text-ds-text outline-none [-webkit-tap-highlight-color:transparent] transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-ds-accent'

  return (
    <div className="flex w-full flex-col items-center space-y-10">
      {/* Passcode Display: outlined when empty, filled when entered (contrast >= 3:1 both ways) */}
      <div className="flex gap-4" role="img" aria-label={`${enteredDigits.length} / ${PASSCODE_LENGTH}`}>
        {Array.from({ length: PASSCODE_LENGTH }).map((_, idx) => (
          <div
            key={idx}
            className={cn('size-3.5 select-none rounded-full border-[1.5px] border-ds-text-secondary transition-colors duration-100', {
              'border-ds-text bg-ds-text': idx < enteredDigits.length,
            })}
          />
        ))}
      </div>

      {/* Number Pad */}
      <div className="grid grid-cols-3 gap-x-6 gap-y-4">
        {NUMBERS.map(number => (
          <button
            type="button"
            key={number}
            onClick={() => handleNumberClick(number)}
            className={cn(key, 'bg-ds-surface active:bg-ds-fill-strong', { 'col-start-2': number === 0 })}
          >
            {number}
          </button>
        ))}

        {isBiometryEnabled && (
          <button
            type="button"
            aria-label="Face ID / Touch ID"
            onClick={handleBiometry}
            className={cn(key, 'col-start-1 row-end-5 active:bg-ds-fill')}
          >
            <Fingerprint className="size-8" aria-hidden />
          </button>
        )}

        <button
          type="button"
          aria-label="Delete"
          onClick={handleDeleteClick}
          className={cn(key, 'col-start-3 row-end-5 active:bg-ds-fill')}
        >
          <Delete className="size-7" aria-hidden />
        </button>
      </div>
    </div>
  )
}
