import { isExternalWallet, useWallet } from '@/entities/wallet'
import { PrepareBatch } from '@/features/Batch'
import { WalletTransferForm } from '@/features/wallet-actions/transfer'
import { WalletManagerDrawer } from '@/features/wallet-setup'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'

// Wrap WalletTransferForm with React.memo
const MemoizedWalletTransferForm = memo(WalletTransferForm)

export function WalletTransferPage(props: { token?: string }) {
  const { t } = useTranslation()

  const token = props.token ?? AVAILABLE_TOKENS.USDT
  // Recent-recipient chips in the Send hub open the form with the address filled in.
  const initialAddress = new URLSearchParams(useSearch()).get('to') ?? undefined
  // Batches sign N+1 txs with the in-app key; not offered for a connected
  // wallet yet (spec 007, follow-up).
  const external = isExternalWallet(useWallet())

  if (external) {
    return (
      <div className="relative flex-1 flex flex-col gap-6">
        <div className="flex justify-center">
          <WalletManagerDrawer />
        </div>
        <MemoizedWalletTransferForm token={token} initialAddress={initialAddress} />
      </div>
    )
  }

  return (
    <div className="relative flex-1 flex flex-col gap-6">
      <div className="flex justify-center">
        <WalletManagerDrawer />
      </div>
      <Tabs defaultValue="single" className="flex-1">
        <TabsList className="w-full">
          <TabsTrigger value="single" className="w-full text-sm px-2">
            {t('transfer.tabs.single')}
          </TabsTrigger>
          <TabsTrigger value="multiple" className="w-full text-sm px-2">
            {t('transfer.tabs.multiple')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="single" className="h-[90%]">
          <MemoizedWalletTransferForm token={token} initialAddress={initialAddress} />
        </TabsContent>

        <TabsContent value="multiple" className="h-[90%]">
          <PrepareBatch />
        </TabsContent>
      </Tabs>
    </div>
  )
}
