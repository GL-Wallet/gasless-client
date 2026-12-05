import type { PropsWithClassname } from '@/shared/types/react'
import { Text } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { Link } from 'wouter'
import { useWallet } from '@/entities/wallet'

import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { Amount } from '@/shared/ui/amount'
import { Cell, Section } from '@/shared/ui/section'

const Icons: Record<AVAILABLE_TOKENS, string> = {
  TRX: '/icons/tron.png',
  USDT: '/icons/usdt.png',
}

const Names: Record<AVAILABLE_TOKENS, string> = {
  TRX: 'TRON',
  USDT: 'Tether USD · TRC-20',
}

/** Token list as an inset grouped Section. A row opens that token's history. */
export function WalletAssets({ className, loading }: PropsWithClassname<{ loading?: boolean }>) {
  const wallet = useWallet()
  const { t } = useTranslation()

  return (
    <Section header={t('wallet.assets.title')} className={className}>
      {(Object.keys(AVAILABLE_TOKENS) as AVAILABLE_TOKENS[]).map(token => (
        <Cell
          asChild
          key={token}
          before={<img src={Icons[token]} alt="" className="size-10 rounded-full" />}
          title={<Text weight="2" className="text-body">{token}</Text>}
          subtitle={Names[token]}
          after={(
            <Text weight="2" className="text-ds-text">
              <Amount
                value={loading ? undefined : wallet.balances[token]}
              />
            </Text>
          )}
        >
          <Link href={[ROUTES.TRANSACTIONS, token].join('/')} />
        </Cell>
      ))}
    </Section>
  )
}
