import type { PropsWithClassname } from '@/shared/types/react'
import type { MouseEvent } from 'react'
import { scanQrCode } from '@/shared/lib/telegram'
import { ScanLine } from 'lucide-react'
import { Button } from './button'

interface Props {
  setValue: (value: string) => void
  size?: number
}

export function QrScannerButton({
  setValue,
  size = 5,
  className,
}: PropsWithClassname<Props>) {
  const handleScan = async (e: MouseEvent) => {
    e.preventDefault()

    try {
      const valueFromQRCode = await scanQrCode()
      if (typeof valueFromQRCode === 'string') {
        setValue(valueFromQRCode)
      }
    }
    catch (error) {
      console.error('Error scanning QR code:', error)
    }
  }

  return (
    <Button
      onClick={handleScan}
      variant="ghost"
      size="icon"
      className={className}
    >
      <ScanLine className={`size-${size}`} />
    </Button>
  )
}
