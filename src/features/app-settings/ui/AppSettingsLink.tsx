import type { PropsWithClassname } from '@/shared/types/react'
import { Settings } from 'lucide-react'
import { Link } from 'wouter'
import { ROUTES } from '@/shared/constants/routes'

export function AppSettingsLink(props: PropsWithClassname) {
  return (
    <Link href={ROUTES.APP_SETTINGS} className={props.className}>
      <Settings className="size-6 text-muted-foreground" />
    </Link>
  )
}
