import type { z } from 'zod'
import { getWallet, useWalletStore } from '@/entities/wallet'
import { tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { zodResolver } from '@hookform/resolvers/zod'
import { initQRScanner } from '@telegram-apps/sdk-react'
import { useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { importWalletFormSchema } from './schema'
import { useWalletSetupStatus } from './setupStatus'
import { useImportWallet } from './useImportWallet'

const SeedPhraseLength = 12

export function useWalletImportForm() {
  const { isLoading, importWallet } = useImportWallet()
  const qrScanner = initQRScanner()
  const markImported = useWalletSetupStatus(s => s.markImported)
  const { t } = useTranslation()

  const form = useForm<z.infer<typeof importWalletFormSchema>>({
    resolver: zodResolver(importWalletFormSchema),
    defaultValues: {
      seedPhrase: '',
    },
  })

  const handleSubmit = useCallback(
    async (values: z.infer<typeof importWalletFormSchema>) => {
      const { seedPhrase } = values

      const invalid = t('wallet.setup.import.error.invalid')
      const words = seedPhrase.trim().split(/\s+/)

      if (words.length !== SeedPhraseLength) {
        form.setError('seedPhrase', { message: invalid })
        return
      }

      try {
        const before = useWalletStore.getState().addresses.length
        await importWallet(words.join(' '))
        const wallet = getWallet()
        // importWallet resolves on failure too (it toasts and goes home).
        if (useWalletStore.getState().addresses.length <= before || !wallet)
          return

        markImported(wallet.address)
        track('wallet_imported')
        navigate(`${ROUTES.WALLET_CREATION_SUCCESS}?source=post_import`)
      }
      catch {
        form.setError('seedPhrase', { message: invalid })
      }
    },
    [form, importWallet, markImported, t],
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
      const valueFromQRCode = await qrScanner.open()
      if (valueFromQRCode) {
        handleQRCodeScanned(valueFromQRCode)
      }
    }
    catch (error) {
      console.error('Error scanning QR code:', error)
    }
    finally {
      qrScanner.close()
    }
  }, [qrScanner, handleQRCodeScanned])

  return {
    isLoading,
    form,
    onSubmit: form.handleSubmit(handleSubmit),
    handleOpenQRScanner,
  }
}
