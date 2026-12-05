import type { ComponentType } from 'react'
import { lazy, Suspense, useEffect } from 'react'
import { Redirect, Route, Switch } from 'wouter'

import { isExternalWallet, useWallet, withWallet, withWalletAuth } from '@/entities/wallet'
import { withOnboarding } from '@/features/app-settings'
// Startup path (eager): the first screen must not wait on a chunk. Everything
// below them is a lazyWithReload chunk, so ~50 pages no longer sit in main-*.js.
import { OnboardingPage } from '@/pages/(app)/(onboarding)/OnboardingPage'
import { PasscodeRequestPage } from '@/pages/(app)/(passcode)/PasscodeRequestPage'
import { PasscodeStartupPage } from '@/pages/(app)/(passcode)/PasscodeStartupPage'
import { HomePage } from '@/pages/(app)/HomePage'
import { ReceiveSkeleton } from '@/pages/(wallet)/receive/ReceiveSkeleton'
import { SHIPPED } from '@/shared/config/features'
import { ROUTES } from '@/shared/constants/routes'
import { lazyWithReload, prefetchOnIdle } from '@/shared/lib/chunks'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { PageLoader } from '@/shared/ui/page-loader'

/*
 * Route-level code splitting: every screen not needed for the first paint is its
 * own chunk (lazyWithReload also survives a deploy that renames the hashed files).
 * Import cost is paid on first visit instead of on startup.
 */
// The three screens behind the tab bar (Home is eager): prefetched while idle, see Routes().
const loadActivityPage = () => import('@/pages/(app)/(activity)/ActivityPage')
const loadReferralPage = () => import('@/pages/(app)/(referral)/ReferralPage')
const loadAppSettingsPage = () => import('@/pages/(app)/(settings)/AppSettingsPage')
const ActivityPage = lazyWithReload(() => loadActivityPage().then(m => ({ default: m.ActivityPage })))
const PasscodeSetupPage = lazyWithReload(() => import('@/pages/(app)/(passcode)/PasscodeSetupPage').then(m => ({ default: m.PasscodeSetupPage })))
const PasscodeUpdatePage = lazyWithReload(() => import('@/pages/(app)/(passcode)/PasscodeUpdatePage').then(m => ({ default: m.PasscodeUpdatePage })))
const ReferralFriendsPage = lazyWithReload(() => import('@/pages/(app)/(referral)/ReferralFriendsPage').then(m => ({ default: m.ReferralFriendsPage })))
const ReferralPage = lazyWithReload(() => loadReferralPage().then(m => ({ default: m.ReferralPage })))
const AddToHomePage = lazyWithReload(() => import('@/pages/(app)/(settings)/AddToHomePage').then(m => ({ default: m.AddToHomePage })))
const AppSettingsPage = lazyWithReload(() => loadAppSettingsPage().then(m => ({ default: m.AppSettingsPage })))
// One module, six screens: they share a single chunk.
const loadSettingsSubPages = () => import('@/pages/(app)/(settings)/SettingsSubPages')
const CurrencyPage = lazyWithReload(() => loadSettingsSubPages().then(m => ({ default: m.CurrencyPage })))
const LanguagePage = lazyWithReload(() => loadSettingsSubPages().then(m => ({ default: m.LanguagePage })))
const NotificationsPage = lazyWithReload(() => loadSettingsSubPages().then(m => ({ default: m.NotificationsPage })))
const SecurityPage = lazyWithReload(() => loadSettingsSubPages().then(m => ({ default: m.SecurityPage })))
const WalletDetailPage = lazyWithReload(() => loadSettingsSubPages().then(m => ({ default: m.WalletDetailPage })))
const WalletSettingsPage = lazyWithReload(() => loadSettingsSubPages().then(m => ({ default: m.WalletSettingsPage })))
const WalletSetupPage = lazyWithReload(() => import('@/pages/(wallet)/setup/WalletSetupPage').then(m => ({ default: m.WalletSetupPage })))
const WalletImportPage = lazyWithReload(() => import('@/pages/(wallet)/setup/(wallet-import)/WalletImportPage').then(m => ({ default: m.WalletImportPage })))
const WalletCustomizationPage = lazyWithReload(() => import('@/pages/(wallet)/setup/(wallet-creation)/WalletCustomizationPage').then(m => ({ default: m.WalletCustomizationPage })))
const WalletCreationSuccessPage = lazyWithReload(() => import('@/pages/(wallet)/setup/(wallet-creation)/WalletCreationSuccessPage').then(m => ({ default: m.WalletCreationSuccessPage })))
const SetupChecklistPage = lazyWithReload(() => import('@/pages/(wallet)/setup/SetupChecklistPage').then(m => ({ default: m.SetupChecklistPage })))
const WalletUpdatePage = lazyWithReload(() => import('@/pages/(wallet)/update/WalletUpdatePage').then(m => ({ default: m.WalletUpdatePage })))
const SeedPhrasePage = lazyWithReload(() => import('@/pages/(wallet)/setup/(wallet-creation)/SeedPhrasePage').then(m => ({ default: m.SeedPhrasePage })))
const SeedPhraseConfirmationPage = lazyWithReload(() => import('@/pages/(wallet)/setup/(wallet-creation)/SeedPhraseConfirmationPage').then(m => ({ default: m.SeedPhraseConfirmationPage })))
const BackupMnemonic = lazyWithReload(() => import('@/pages/(wallet)/(backup)/BackupMnemonic').then(m => ({ default: m.BackupMnemonic })))
const BackupPrivateKey = lazyWithReload(() => import('@/pages/(wallet)/(backup)/BackupPrivateKey').then(m => ({ default: m.BackupPrivateKey })))
const WalletTransferPage = lazyWithReload(() => import('@/pages/(wallet)/actions/WalletTransferPage').then(m => ({ default: m.WalletTransferPage })))
const WalletExchangePage = lazyWithReload(() => import('@/pages/(wallet)/actions/WalletExchangePage').then(m => ({ default: m.WalletExchangePage })))
const TransactionResultPage = lazyWithReload(() => import('@/pages/(wallet)/(transaction)/TransactionResultPage').then(m => ({ default: m.TransactionResultPage })))
const TransactionListPage = lazyWithReload(() => import('@/pages/(wallet)/(transaction)/TransactionListPage').then(m => ({ default: m.TransactionListPage })))
const TransactionInProgress = lazyWithReload(() => import('@/pages/(wallet)/(transaction)/TransactionInProgress').then(m => ({ default: m.TransactionInProgress })))
const BatchPage = lazyWithReload(() => import('@/pages/Batch/BatchPage').then(m => ({ default: m.BatchPage })))
const BatchBySlugPage = lazyWithReload(() => import('@/pages/Batch/BatchBySlugPage').then(m => ({ default: m.BatchBySlugPage })))
const PrepareBatchPage = lazyWithReload(() => import('@/pages/Batch/PrepareBatchPage').then(m => ({ default: m.PrepareBatchPage })))
const CreateBatchPage = lazyWithReload(() => import('@/pages/Batch/CreateBatchPage').then(m => ({ default: m.CreateBatchPage })))
const PaymentRequestPage = lazyWithReload(() => import('@/pages/(social)/PaymentRequestPage').then(m => ({ default: m.PaymentRequestPage })))
const PayRequestPage = lazyWithReload(() => import('@/pages/(social)/PayRequestPage').then(m => ({ default: m.PayRequestPage })))
const ChecksPage = lazyWithReload(() => import('@/pages/(social)/ChecksPage').then(m => ({ default: m.ChecksPage })))
const CreateCheckPage = lazyWithReload(() => import('@/pages/(social)/CreateCheckPage').then(m => ({ default: m.CreateCheckPage })))
const FindByUsernamePage = lazyWithReload(() => import('@/pages/(social)/FindByUsernamePage').then(m => ({ default: m.FindByUsernamePage })))
const ClaimCheckPage = lazyWithReload(() => import('@/pages/(social)/ClaimCheckPage').then(m => ({ default: m.ClaimCheckPage })))

/**
 * Screens that create, import or protect a recovery phrase exist only inside
 * Telegram. On the plain web nothing may ask for a phrase (spec 007).
 */
function telegramOnly<P extends object>(Component: ComponentType<P>) {
  return function TelegramOnly(props: P) {
    if (!isTelegramRuntime())
      return <Redirect to={ROUTES.CONNECT_WALLET} replace />
    return <Component {...props} />
  }
}

// Dev only (spec 015): own-wallet screens in every state for the screenshot harness.
const OwnWalletGalleryPage = import.meta.env.DEV
  ? lazy(() => import('@/pages/(dev)/OwnWalletGalleryPage').then(m => ({ default: m.OwnWalletGalleryPage })))
  : null

// Receive screen (WS B). Lazy so it does not grow the startup bundle.
const RECEIVE_PATH = ROUTES.RECEIVE
/**
 * Batch transfers sign N+1 txs with the in-app key. A connected wallet goes
 * Home instead (spec 007; follow-up: batch through the signer).
 */
function inAppWalletOnly<P extends object>(Component: ComponentType<P>) {
  return function InAppWalletOnly(props: P) {
    const external = isExternalWallet(useWallet())
    if (external)
      return <Redirect to={ROUTES.HOME} replace />
    return <Component {...props} />
  }
}
const InAppBatchPage = inAppWalletOnly(BatchPage)
const InAppBatchBySlugPage = inAppWalletOnly(BatchBySlugPage)
const InAppPrepareBatchPage = inAppWalletOnly(PrepareBatchPage)
const InAppCreateBatchPage = inAppWalletOnly(CreateBatchPage)
// Checks fund a one-time key from the in-app key (follow-up: through the signer).
const InAppChecksPage = withWallet(inAppWalletOnly(ChecksPage), ROUTES.WALLET_SETUP)
const InAppCreateCheckPage = withWallet(inAppWalletOnly(CreateCheckPage), ROUTES.WALLET_SETUP)

// Module level: a new component per render would remount the screen.
const TgOnlyWalletImportPage = telegramOnly(WalletImportPage)
const TgOnlyPasscodeSetupPage = telegramOnly(PasscodeSetupPage)
const TgOnlyPasscodeUpdatePage = telegramOnly(PasscodeUpdatePage)
const TgOnlySeedPhrasePage = telegramOnly(SeedPhrasePage)
const TgOnlySeedPhraseConfirmationPage = telegramOnly(SeedPhraseConfirmationPage)
const TgOnlyBackupMnemonic = telegramOnly(BackupMnemonic)
const TgOnlyBackupPrivateKey = telegramOnly(BackupPrivateKey)

const ReceiveEntry = lazyWithReload(() => import('@/pages/(wallet)/receive/ReceiveEntry').then(m => ({ default: m.ReceiveEntry })))
const ReceiveWithWallet = withWallet(ReceiveEntry, ROUTES.WALLET_SETUP)
// Module-level (stable identity): an inline `component={() => ...}` is a new component
// on every render of Routes, which remounts the Receive screen and resets its state.
// Walt ref-14: while the chunk loads, a skeleton in the page's final shape.
function ReceiveRoute() {
  return <Suspense fallback={<ReceiveSkeleton />}><ReceiveWithWallet /></Suspense>
}

const ActivityWithWallet = withWallet(ActivityPage, ROUTES.WALLET_SETUP)
const SetupChecklistWithWallet = withWallet(SetupChecklistPage, ROUTES.WALLET_SETUP)
function ActivityRoute() {
  return <ActivityWithWallet />
}

// Connect an external wallet (spec 007). Lazy: the adapters load from here.
const ConnectWalletPage = lazyWithReload(() => import('@/pages/(wallet)/connect/ConnectWalletPage').then(m => ({ default: m.ConnectWalletPage })))

const SettingsNotificationsRoute = withWallet(NotificationsPage, ROUTES.WALLET_SETUP)
const SettingsSecurityRoute = withWallet(inAppWalletOnly(SecurityPage), ROUTES.WALLET_SETUP)
const SettingsWalletRoute = withWallet(WalletSettingsPage, ROUTES.WALLET_SETUP)
const SettingsWalletDetailRoute = withWallet(WalletDetailPage, ROUTES.WALLET_SETUP)
const SettingsAppRoute = withWallet(AppSettingsPage, ROUTES.WALLET_SETUP)

/*
 * Routes that receive URL params. wouter passes `params` to the route component, so
 * these are module-level: an inline arrow in `component={...}` is a new component on
 * every render of Routes, which remounts the (now lazy) screen and drops its state.
 */
function WalletTransferRoute() {
  return <WalletTransferPage />
}
function WalletTransferParamsRoute({ params }: { params: { token: string } }) {
  return <WalletTransferPage token={params.token} />
}
function TransactionResultParamsRoute({ params }: { params: { txid: string } }) {
  return <TransactionResultPage txid={params.txid} />
}
function TransactionListParamsRoute({ params }: { params: { token: string } }) {
  return <TransactionListPage token={params.token} />
}

// Social payments (feature flags, docs/specs/003), module level for the same reason.
const SocialPaymentRequestRoute = withWallet(PaymentRequestPage, ROUTES.WALLET_SETUP)
const SocialPayRequestRoute = withWallet(PayRequestPage, ROUTES.WALLET_SETUP)
const SocialFindByUsernameRoute = withWallet(FindByUsernamePage, ROUTES.WALLET_SETUP)
const SocialClaimCheckRoute = withWallet(ClaimCheckPage, ROUTES.WALLET_SETUP)

export function Routes() {
  // The tab bar is on screen from the first frame, so its other three tabs are one tap
  // away: warm those chunks once the screen is idle. A tapped cold chunk parses and
  // evaluates inside the tap, which showed up as 96-115 ms long tasks in the perf build.
  useEffect(() => prefetchOnIdle([loadActivityPage, loadReferralPage, loadAppSettingsPage]), [])

  return (
    <Switch>
      <Suspense fallback={<PageLoader />}>
        {/* Home page */}
        <Route
          path={ROUTES.HOME}
          component={withOnboarding(
            withWallet(
              // Passcode only when an in-app (mnemonic) wallet exists (spec 007).
              withWalletAuth(HomePage, { actionType: 'startup' }),
              ROUTES.WALLET_SETUP,
            ),
            <OnboardingPage />,
          )}
        />

        {/* App settings */}
        <Route path={ROUTES.APP_SETTINGS} component={SettingsAppRoute} />

        {/* More sub-pages (Walt pattern 2) */}
        <Route path={ROUTES.SETTINGS_LANGUAGE} component={LanguagePage} />
        <Route path={ROUTES.SETTINGS_NOTIFICATIONS} component={SettingsNotificationsRoute} />
        <Route path={ROUTES.SETTINGS_SECURITY} component={SettingsSecurityRoute} />
        <Route path={ROUTES.SETTINGS_CURRENCY} component={CurrencyPage} />
        <Route path={ROUTES.SETTINGS_WALLET} component={SettingsWalletRoute} />
        <Route path={ROUTES.SETTINGS_WALLET_DETAIL} component={SettingsWalletDetailRoute} />

        {/* Wallet setup flow routes */}
        <Route path={ROUTES.WALLET_SETUP} component={WalletSetupPage} />
        <Route path={ROUTES.WALLET_IMPORT} component={TgOnlyWalletImportPage} />
        <Route path={ROUTES.CONNECT_WALLET} component={ConnectWalletPage} />
        <Route
          path={ROUTES.WALLET_CUSTOMIZATION}
          component={WalletCustomizationPage}
        />
        <Route
          path={ROUTES.WALLET_CREATION_SUCCESS}
          component={WalletCreationSuccessPage}
        />

        <Route path={ROUTES.SETUP_CHECKLIST} component={SetupChecklistWithWallet} />
        <Route path={ROUTES.ADD_TO_HOME} component={AddToHomePage} />

        {/* Wallet update flow routes */}
        <Route path={ROUTES.WALLET_UPDATE} component={WalletUpdatePage} />

        {/* Seed phrase management routes */}
        <Route path={ROUTES.SEED_PHRASE} component={TgOnlySeedPhrasePage} />
        <Route
          path={ROUTES.SEED_PHRASE_CONFIRMATION}
          component={TgOnlySeedPhraseConfirmationPage}
        />

        {/* Seed phrase management routes */}
        <Route path={ROUTES.PASSCODE_STARTUP} component={PasscodeStartupPage} />
        <Route path={ROUTES.PASSCODE_REQUEST} component={PasscodeRequestPage} />
        <Route path={ROUTES.PASSCODE_SETUP} component={TgOnlyPasscodeSetupPage} />
        <Route path={ROUTES.PASSCODE_UPDATE} component={TgOnlyPasscodeUpdatePage} />

        {/* Token actions flow */}
        <Route path={ROUTES.WALLET_TRANSFER} component={WalletTransferRoute} />
        <Route
          path={ROUTES.WALLET_TRANSFER_PARAMS}
          component={WalletTransferParamsRoute}
        />
        <Route path={ROUTES.WALLET_EXCHANGE} component={WalletExchangePage} />

        {/* Receive */}
        <Route path={RECEIVE_PATH} component={ReceiveRoute} />

        {/* Transactions */}
        <Route
          path={ROUTES.TRANSACTION_RESULT_PARAMS}
          component={TransactionResultParamsRoute}
        />
        <Route
          path={ROUTES.TRANSACTIONS_PARAMS}
          component={TransactionListParamsRoute}
        />
        <Route
          path={ROUTES.TRANSACTION_IN_PROGRESS}
          component={TransactionInProgress}
        />

        {/* Activity tab */}
        <Route path={ROUTES.ACTIVITY} component={ActivityRoute} />

        {/* Referral */}
        <Route path={ROUTES.REFERRAL_FRIENDS} component={ReferralFriendsPage} />
        <Route path={ROUTES.REFERRAL} component={ReferralPage} />

        {/* Backup */}
        <Route path={ROUTES.BACKUP_MNEMONIC} component={TgOnlyBackupMnemonic} />
        <Route path={ROUTES.BACKUP_PRIVATE_KEY} component={TgOnlyBackupPrivateKey} />

        {OwnWalletGalleryPage && <Route path="/__own-wallet" component={OwnWalletGalleryPage} />}

        <Route path={ROUTES.BATCH} component={InAppBatchPage} />
        <Route path={ROUTES.BATCH_PARAMS} component={InAppBatchBySlugPage} />
        <Route path={ROUTES.PREPARE_BATCH} component={InAppPrepareBatchPage} />
        <Route path={ROUTES.CREATE_BATCH} component={InAppCreateBatchPage} />
        <Route path={ROUTES.UPDATE_BATCH_PARAMS} component={InAppCreateBatchPage} />

        {/* Social payments prototype (feature flags, docs/specs/003) */}
        {SHIPPED.paymentRequests && (
          <Route
            path={ROUTES.PAYMENT_REQUEST}
            component={SocialPaymentRequestRoute}
          />
        )}
        {SHIPPED.paymentRequests && (
          <Route
            path={ROUTES.PAY_REQUEST_PARAMS}
            component={SocialPayRequestRoute}
          />
        )}
        {SHIPPED.checks && (
          <Route
            path={ROUTES.CHECKS}
            component={InAppChecksPage}
          />
        )}
        {SHIPPED.checks && (
          <Route
            path={ROUTES.CHECKS_NEW}
            component={InAppCreateCheckPage}
          />
        )}
        {SHIPPED.sendToUsername && (
          <Route
            path={ROUTES.FIND_BY_USERNAME}
            component={SocialFindByUsernameRoute}
          />
        )}
        {SHIPPED.checks && (
          <Route
            path={ROUTES.CLAIM_CHECK}
            component={SocialClaimCheckRoute}
          />
        )}
      </Suspense>
    </Switch>
  )
}
