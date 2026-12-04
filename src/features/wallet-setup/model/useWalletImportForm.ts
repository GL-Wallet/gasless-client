import type { z } from 'zod'
import { tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { scanQrCode } from '@/shared/lib/telegram'
import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { navigate } from 'wouter/use-browser-location'
import { importWalletFormSchema } from './schema'
import { useImportWallet } from './useImportWallet'

const SeedPhraseLength = 12

export function useWalletImportForm() {
  const { isLoading, importWallet } = useImportWallet()

  const form = useForm<z.infer<typeof importWalletFormSchema>>({
    resolver: zodResolver(importWalletFormSchema),
    defaultValues: {
      seedPhrase: '',
    },
  })

  const handleSubmit = useCallback(
    async (values: z.infer<typeof importWalletFormSchema>) => {
      const { seedPhrase } = values

      if (seedPhrase.trim().split(' ').length !== SeedPhraseLength) {
        form.setError('seedPhrase', { message: 'Wrong seed phrase.' })
        return
      }

      try {
        await importWallet(seedPhrase.trim())
        navigate(ROUTES.HOME)
      }
      catch {
        form.setError('seedPhrase', { message: 'Wrong seed phrase.' })
      }
    },
    [form, importWallet],
  )

  const handleQRCodeScanned = useCallback(
    (valueFromQRCode: string) => {
      const wallet = tronService.restoreWallet(valueFromQRCode)
      const mnemonic = wallet?.mnemonic?.phrase

      if (mnemonic) {
        form.setValue('seedPhrase', mnemonic)
      }
    },
    [form],
  )

  const handleOpenQRScanner = useCallback(async () => {
    try {
      const valueFromQRCode = await scanQrCode()
      if (valueFromQRCode) {
        handleQRCodeScanned(valueFromQRCode)
      }
    }
    catch (error) {
      console.error('Error scanning QR code:', error)
    }
  }, [handleQRCodeScanned])

  return {
    isLoading,
    form,
    onSubmit: form.handleSubmit(handleSubmit),
    handleOpenQRScanner,
  }
}
