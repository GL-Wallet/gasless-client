import type { TransactionItem } from '@/entities/transaction'
import type { ReactNode } from 'react'
import { useWallet } from '@/entities/wallet'
import { TRONSCAN_BASE_URL, USDT_CONTRACT_ADDRESS } from '@/kernel/tron/config'
import { receivePath, ROUTES } from '@/shared/constants/routes'
/**
 * Asset detail, Walt ref-32/33 (WALT-SYSTEM pattern 5): a left-aligned head (the
 * 56 pt coin that morphs from the Home row, M1; the name plus a network chip),
 * then what you hold: the token amount 34 bold rolling in, its dollar value under
 * it. Then the latest 5 transfers of this asset ("See all" opens Activity on this
 * asset), the "About" card (price ≈ $, network ▸ Tronscan, contract or fee role,
 * one honest sentence), and the sticky bottom bar of two 48 pt pills (Receive,
 * Send) plus a round Exchange button. No price chart: USDT is pegged and we have
 * no TRX price history.
 */
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { ActionPill, ActionRound, InsetSection } from '@/shared/ui/walt'
import { Button, Cell, Link, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { ArrowLeftRight, ExternalLink } from 'lucide-react'
import { m } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ASSET_HISTORY_ROWS, formatUnitPrice, formatUsd, HOME_NAME, useExchangeAddress, useRecentHistory, useUsdPrices } from '../model'
import { CoinIcon } from './CoinIcon'
import { FlowAmount, HistoryEmpty, HistoryRow, HistorySkeleton, HistoryStagger, TxDetailSheet } from './shared'
import { CopyCell, InfoCell } from './TxDetail'

const MINI_ROWS = ASSET_HISTORY_ROWS
const EASE = [0.22, 1, 0.36, 1] as const

/** The head's parts rise in one after another while the coin morphs in (M1 + enter stagger). */
function Rise({ i, children, className }: { i: number, children: ReactNode, className?: string }) {
  return (
    // Opacity only (owner bug "the header jumps for a second"): the page already slides
    // in with the stack push and the coin morphs; an extra 8 pt rise read as a jump.
    <m.div className={className} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.32, ease: EASE, delay: 0.06 + i * 0.05 }}>
      {children}
    </m.div>
  )
}

function MiniHistory({ token }: { token: AVAILABLE_TOKENS }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  const recent = useRecentHistory(wallet.address, token, MINI_ROWS)
  const exchangeAddress = useExchangeAddress()
  const [open, setOpen] = useState<TransactionItem | null>(null)
  const items = recent.data

  let body: ReactNode
  if (recent.isLoading) {
    // As many skeleton rows as the list shows (no shift when it fills; Home prefetches it).
    body = <HistorySkeleton rows={MINI_ROWS} />
  }
  else if (recent.isError && !items?.length) {
    body = (
      <Cell
        multiline
        subtitle={t('activity.loadMoreErrorText', 'Your funds are safe. Check your connection.')}
        after={<Button mode="bezeled" size="s" className="!rounded-pill" onClick={() => void recent.refetch()}>{t('shared.error.retry', 'Try again')}</Button>}
      >
        {t('wallet.history.errorTitle', 'History is unavailable')}
      </Cell>
    )
  }
  else if (!items?.length) {
    body = (
      <HistoryEmpty
        title={t('wallet.asset.emptyTitle', { defaultValue: 'No {{token}} transfers yet', token })}
        text={t('wallet.history.emptyText', { defaultValue: 'Receive {{token}} to get started.', token })}
      />
    )
  }
  else {
    body = (
      <HistoryStagger>
        {items.map(tx => <HistoryRow key={`${tx.txid}:${tx.from}:${tx.to}:${tx.amount}`} live tx={tx} address={wallet.address} exchangeAddress={exchangeAddress} onOpen={setOpen} />)}
      </HistoryStagger>
    )
  }
  return (
    <>
      <InsetSection
        header={t('wallet.asset.history', 'History')}
        className="[&_hr]:ml-[72px]"
        data-testid="asset-history"
        action={items?.length
          ? (
              <Link
                href={`${ROUTES.ACTIVITY}?token=${token}`}
                onClick={(e) => {
                  e.preventDefault()
                  hapticImpact('light')
                  navigateForward(`${ROUTES.ACTIVITY}?token=${token}`)
                }}
              >
                {t('wallet.asset.seeAll', 'See all')}
              </Link>
            )
          : undefined}
      >
        {body}
      </InsetSection>
      <TxDetailSheet tx={open} onClose={() => setOpen(null)} walletAddress={wallet.address} exchangeAddress={exchangeAddress} />
    </>
  )
}

/** "About": price ≈ $, the network (opens Tronscan), the contract or the fee role, one honest sentence. */
function AboutCard({ token, name, price }: { token: AVAILABLE_TOKENS, name: string, price: number | undefined }) {
  const { t, i18n } = useTranslation()
  const usdt = token === AVAILABLE_TOKENS.USDT
  const tokenPage = usdt ? `${TRONSCAN_BASE_URL}/#/token20/${USDT_CONTRACT_ADDRESS}` : `${TRONSCAN_BASE_URL}/#/token/0`
  return (
    <InsetSection
      header={t('wallet.asset.about', { defaultValue: 'About {{name}}', name })}
      footer={usdt
        ? t('wallet.asset.aboutUsdt', 'Tether (USDT) is a dollar stablecoin: 1 USDT aims to stay worth $1. Here it lives on TRON as a TRC-20 token.')
        : t('wallet.asset.aboutTrx', 'TRX is TRON\'s own coin. Network fees on TRON are paid in TRX, including the fee for sending USDT.')}
      data-testid="asset-about"
    >
      <InfoCell label={t('wallet.asset.price', 'Price')}>
        {price !== undefined ? `1 ${token} ≈ ${formatUnitPrice(price, i18n.language)}` : '—'}
      </InfoCell>
      <InfoCell
        Component="button"
        type="button"
        label={t('activity.detail.network', 'Network')}
        onClick={() => openExternalLink(tokenPage)}
      >
        <span className="text-ds-link">{usdt ? 'TRON (TRC-20)' : 'TRON'}</span>
        <ExternalLink className="size-[18px] text-ds-link" aria-hidden />
      </InfoCell>
      {usdt
        ? <CopyCell label={t('wallet.asset.contract', 'Contract')} value={USDT_CONTRACT_ADDRESS} display={`${USDT_CONTRACT_ADDRESS.slice(0, 6)}…${USDT_CONTRACT_ADDRESS.slice(-6)}`} />
        : <InfoCell label={t('wallet.asset.role', 'Used for')}>{t('wallet.asset.roleFees', 'Network fees')}</InfoCell>}
    </InsetSection>
  )
}

/** `token` must be a known token: the page redirects other values before rendering this. */
export function AssetDetail({ token }: { token: AVAILABLE_TOKENS }) {
  const wallet = useWallet()
  const { t, i18n } = useTranslation()
  const prices = useUsdPrices()
  const balance = wallet.balances[token]
  const price = prices[token]
  const name = t(`home.asset.${token}`, HOME_NAME[token])

  return (
    <div className="flex min-h-full w-full flex-col gap-6 [&_section]:!m-0">
      <div className="flex flex-col items-start px-1 pt-2" data-testid="asset-hero">
        <CoinIcon token={token} size={56} />
        <Rise i={0} className="mt-3 flex items-center gap-2">
          <Title level="3" weight="2" Component="h1" className="text-ds-text">{name}</Title>
          <Subheadline level="1" weight="2" className="rounded-pill bg-ds-fill px-2 py-0.5 text-ds-text-secondary">
            {token === AVAILABLE_TOKENS.USDT ? t('wallet.asset.chip', { defaultValue: '{{token}} · TRC-20', token }) : t('wallet.asset.chipNative', { defaultValue: '{{token}} · TRON', token })}
          </Subheadline>
        </Rise>
        <Rise i={1}>
          <HiddenAmount className="rounded-input">
            <span className="walt-amount walt-amount--m tabular inline-flex items-baseline gap-2">
              <FlowAmount value={balance} />
              <span className="walt-amount__unit">{token}</span>
            </span>
          </HiddenAmount>
        </Rise>
        <Rise i={2}>
          <Subheadline level="1" className="tabular text-ds-text-secondary">
            {price !== undefined
              ? <HiddenAmount>{`≈ ${formatUsd(balance * price, i18n.language)}`}</HiddenAmount>
              : t('wallet.asset.yourBalance', 'Your balance')}
          </Subheadline>
        </Rise>
      </div>

      <MiniHistory token={token} />

      <AboutCard token={token} name={name} price={price} />

      <div className="walt-bottom-bar -mx-4 mt-auto flex items-center gap-2">
        <ActionPill onClick={() => navigateForward(receivePath('asset', { token: token as 'USDT' | 'TRX' }))}>
          {t('wallet.button.receive', 'Receive')}
        </ActionPill>
        <ActionPill onClick={() => navigateForward(`${ROUTES.WALLET_TRANSFER}/${token}`)}>
          {t('wallet.button.send', 'Send')}
        </ActionPill>
        {/* One Exchange action for every asset: TRX is an asset, not something we push. */}
        <ActionRound
          label={t('wallet.button.exchange', 'Exchange')}
          onClick={() => {
            hapticImpact('light')
            navigateForward(ROUTES.WALLET_EXCHANGE)
          }}
        >
          <ArrowLeftRight className="size-6" aria-hidden />
        </ActionRound>
      </div>
    </div>
  )
}
