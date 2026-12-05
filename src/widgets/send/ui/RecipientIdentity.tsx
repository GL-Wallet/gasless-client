import { Tappable, Text } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { shortAddress } from '@/features/wallet-actions/transfer'
import { cn } from '@/shared/lib/utils'
import { IdentityAvatar } from '@/shared/ui/identity-avatar'

/**
 * Contact identity, the same everywhere: avatar, then the name, then
 * "to K2…12gR". Without a name the short address is the title.
 */
export function RecipientIdentity({ address, label, username, size = 40, className }: {
  address: string
  label?: string
  username?: string
  size?: 40 | 48
  className?: string
}) {
  const { t } = useTranslation()
  const name = label || (username ? `@${username}` : undefined)
  return (
    <span className={cn('flex min-w-0 items-center gap-3', className)}>
      <IdentityAvatar address={address} name={name} size={size} />
      <span className="flex min-w-0 flex-col text-left">
        <Text weight="2" className="truncate text-body text-ds-text">{name ?? shortAddress(address)}</Text>
        <span className="tabular truncate text-subhead text-ds-text-secondary">
          {name
            ? t('send.identity.to', { defaultValue: 'to {{address}}', address: shortAddress(address) })
            : t('send.identity.tron', 'TRON address')}
        </span>
      </span>
    </span>
  )
}

/** A recipient chip for horizontal rows (Send recipient step, Home "Quick send"). */
export function RecipientChip({ address, label, username, onClick, selected }: {
  address: string
  label?: string
  username?: string
  onClick: () => void
  selected?: boolean
}) {
  const { t } = useTranslation()
  const name = label || (username ? `@${username}` : undefined)
  return (
    <Tappable
      Component="button"
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={t('send.identity.sendTo', { defaultValue: 'Send to {{name}}', name: name ? `${name}, ${shortAddress(address)}` : address })}
      className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 rounded-card py-1 outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-70"
    >
      <IdentityAvatar address={address} name={name} size={48} />
      <span className="w-full truncate text-center text-footnote text-ds-text">{name ?? shortAddress(address, 3, 3)}</span>
    </Tappable>
  )
}

/**
 * A TRON address in the system font. Full (the review sheet, checked before
 * signing): groups of four, the first and last group in the text colour, the
 * middle secondary. `middle`: one line with a middle ellipsis (first and last 8),
 * the ends in the text colour.
 */
export function AddressText({ address, middle = false, className }: { address: string, middle?: boolean, className?: string }) {
  if (middle && address.length > 18) {
    return (
      <Text aria-label={address} className={cn('tabular inline-flex min-w-0 whitespace-nowrap text-subhead', className)}>
        <Text aria-hidden weight="2" className="text-subhead text-ds-text">{address.slice(0, 8)}</Text>
        <Text aria-hidden className="text-subhead text-ds-text-secondary">…</Text>
        <Text aria-hidden weight="2" className="text-subhead text-ds-text">{address.slice(-8)}</Text>
      </Text>
    )
  }
  const groups = address.match(/.{1,4}/g) ?? [address]
  return (
    <Text className={cn('tabular select-all break-words text-subhead', className)}>
      {groups.map((g, i) => {
        // The first and the last group carry the address (Walt): the middle ones recede.
        const edge = i === 0 || i === groups.length - 1
        return (
          // eslint-disable-next-line react/no-array-index-key -- position is the identity of a group
          <Text key={i} weight={edge ? '2' : '3'} className={cn('text-subhead', edge ? 'text-ds-text' : 'text-ds-text-secondary')}>
            {g}
            {i < groups.length - 1 ? ' ' : ''}
          </Text>
        )
      })}
    </Text>
  )
}
