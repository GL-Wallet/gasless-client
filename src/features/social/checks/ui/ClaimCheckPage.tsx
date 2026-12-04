import { useUser } from '@/entities/user'
import { useWallet } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { PageHeader } from '@/shared/ui/page-header'
import { QrScannerButton } from '@/shared/ui/qr-scanner-button'
import { urlJoin } from '@/shared/utils/urlJoin'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { shortAddress } from '../../model/format'
import { getCheckChainState } from '../model/chain'
import { addressFromKey, parseCheckInput } from '../model/check-key'
import { sweepCheck } from '../model/sweep'

/** Claim a check into this wallet. The key is pasted or scanned; never in start_param. */
export function ClaimCheckPage() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const user = useUser()
  const [input, setInput] = useState('')
  const [claiming, setClaiming] = useState(false)

  const key = useMemo(() => parseCheckInput(input), [input])
  const checkAddress = useMemo(() => {
    if (!key)
      return null
    try {
      return addressFromKey(key)
    }
    catch {
      return null // e.g. all-zero key: not a valid secp256k1 private key
    }
  }, [key])

  const { data: state, isLoading, isError } = useQuery({
    queryKey: ['claim-check-state', checkAddress],
    queryFn: () => getCheckChainState(checkAddress!),
    enabled: !!checkAddress,
    retry: false,
  })

  const claim = async () => {
    if (!key || !user || claiming)
      return
    setClaiming(true)
    try {
      const outcome = await sweepCheck({ checkKey: key, to: wallet.address, userId: user.id })
      if (outcome.status === 'success') {
        setInput('')
        navigate(urlJoin(ROUTES.TRANSACTION_RESULT, outcome.txid))
        return
      }
      if (outcome.status === 'empty')
        toast.error(t('social.claim.empty', 'This check was already claimed'))
      else if (outcome.status === 'underfunded')
        toast.error(t('social.claim.underfunded', 'This check cannot pay its network fee. Ask the sender to reclaim it.'))
      else if (outcome.status === 'indeterminate')
        toast(t('social.checks.maybeSent', 'Processing. It may already be done; do not retry. Check again in a minute.'))
      else
        toast.error(t('social.claim.failed', 'Claim failed. Nothing was sent. Try again.'))
    }
    finally {
      setClaiming(false)
    }
  }

  return (
    <div className="flex-1 flex flex-col gap-5">
      <PageHeader
        title={t('social.claim.title', 'Claim a check')}
        description={t('social.claim.description', 'Paste the check link you received, or scan its QR code. The USDT goes to this wallet; you need no TRX.')}
      />
      <div className="relative">
        <Input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={t('social.claim.placeholder', 'Paste check link')}
          className="h-14 bg-transparent pr-12 text-[12px] dark:border-white/40"
          autoComplete="off"
          spellCheck={false}
        />
        <QrScannerButton
          setValue={setInput}
          className="absolute top-1/2 -translate-y-1/2 right-1"
          size={7}
        />
      </div>
      {input && !checkAddress && (
        <p className="text-sm text-destructive">{t('social.claim.invalid', 'This is not a Gasless check link')}</p>
      )}

      {checkAddress && (
        <div className="rounded-lg border p-4 text-sm space-y-2" data-testid="claim-preview">
          {isLoading && <Loader2 className="size-5 animate-spin" />}
          {isError && <p>{t('social.claim.loadError', 'Could not load the check. Try again.')}</p>}
          {state && (
            state.usdt > 0
              ? (
                  <>
                    <p className="text-2xl font-semibold text-center">
                      {state.usdt}
                      {' '}
                      USDT
                    </p>
                    <p className="text-xs text-muted-foreground text-center">
                      {t('social.claim.to', 'Goes to your wallet {{address}}', { address: shortAddress(wallet.address) })}
                    </p>
                  </>
                )
              : <p>{t('social.claim.empty', 'This check was already claimed')}</p>
          )}
          <a className="block text-xs text-blue-500" href={`https://tronscan.org/#/address/${checkAddress}`} target="_blank" rel="noreferrer">
            {t('social.claim.viewOnChain', 'View the check address on Tronscan')}
          </a>
        </div>
      )}

      <Button className="mt-auto w-full" disabled={!state || state.usdt <= 0 || claiming} onClick={claim}>
        {claiming
          ? t('social.claim.claiming', 'Claiming…')
          : t('social.claim.button', 'Claim to my wallet')}
      </Button>
    </div>
  )
}
