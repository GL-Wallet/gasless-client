import type { z } from 'zod'
import { getWallet, useWalletStore } from '@/entities/wallet'
import { tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { scanQrCode } from '@/shared/lib/telegram'
import { zodResolver } from '@hookform/resolvers/zod'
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
        const result = await importWallet(words.join(' '))
        const wallet = getWallet()
        // Already in the app (restored if it was locked): just go home.
        if (result === 'existing' || result === 'restored') {
          navigate(ROUTES.HOME)
          return
        }
        // importWallet resolves on failure too (it toasts and goes home).
        if (result !== 'added' || useWalletStore.getState().addresses.length <= before || !wallet)
          return

        markImported(wallet.address)
        track('wallet_imported')
        navigate(`${ROUTES.SETUP_CHECKLIST}?source=post_import`)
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
