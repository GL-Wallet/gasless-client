import type { ComponentType } from 'react'
import { isExternalWallet, useWallet, withWallet, withWalletAuth } from '@/entities/wallet'
import { withOnboarding } from '@/features/app-settings'

import { ActivityPage } from '@/pages/(app)/(activity)/ActivityPage'
import { OnboardingPage } from '@/pages/(app)/(onboarding)/OnboardingPage'
import { PasscodeRequestPage } from '@/pages/(app)/(passcode)/PasscodeRequestPage'
import { PasscodeSetupPage } from '@/pages/(app)/(passcode)/PasscodeSetupPage'
import { PasscodeStartupPage } from '@/pages/(app)/(passcode)/PasscodeStartupPage'
import { PasscodeUpdatePage } from '@/pages/(app)/(passcode)/PasscodeUpdatePage'
import { ReferralFriendsPage } from '@/pages/(app)/(referral)/ReferralFriendsPage'
import { ReferralPage } from '@/pages/(app)/(referral)/ReferralPage'
import { AddToHomePage } from '@/pages/(app)/(settings)/AddToHomePage'
import { AppSettingsPage } from '@/pages/(app)/(settings)/AppSettingsPage'
import { CurrencyPage, LanguagePage, NotificationsPage, SecurityPage, WalletDetailPage, WalletSettingsPage } from '@/pages/(app)/(settings)/SettingsSubPages'
import { HomePage } from '@/pages/(app)/HomePage'
import { ChecksPage } from '@/pages/(social)/ChecksPage'
import { ClaimCheckPage } from '@/pages/(social)/ClaimCheckPage'
import { CreateCheckPage } from '@/pages/(social)/CreateCheckPage'
import { FindByUsernamePage } from '@/pages/(social)/FindByUsernamePage'
import { PaymentRequestPage } from '@/pages/(social)/PaymentRequestPage'
import { PayRequestPage } from '@/pages/(social)/PayRequestPage'
import { BackupMnemonic } from '@/pages/(wallet)/(backup)/BackupMnemonic'
import { BackupPrivateKey } from '@/pages/(wallet)/(backup)/BackupPrivateKey'
import { TransactionInProgress } from '@/pages/(wallet)/(transaction)/TransactionInProgress'
import { TransactionListPage } from '@/pages/(wallet)/(transaction)/TransactionListPage'
import { TransactionResultPage } from '@/pages/(wallet)/(transaction)/TransactionResultPage'
import { WalletExchangePage } from '@/pages/(wallet)/actions/WalletExchangePage'
import { WalletTransferPage } from '@/pages/(wallet)/actions/WalletTransferPage'
import { ReceiveSkeleton } from '@/pages/(wallet)/receive/ReceiveSkeleton'
import { SeedPhraseConfirmationPage } from '@/pages/(wallet)/setup/(wallet-creation)/SeedPhraseConfirmationPage'
import { SeedPhrasePage } from '@/pages/(wallet)/setup/(wallet-creation)/SeedPhrasePage'
import { WalletCreationSuccessPage } from '@/pages/(wallet)/setup/(wallet-creation)/WalletCreationSuccessPage'
import { WalletCustomizationPage } from '@/pages/(wallet)/setup/(wallet-creation)/WalletCustomizationPage'
import { WalletImportPage } from '@/pages/(wallet)/setup/(wallet-import)/WalletImportPage'
import { SetupChecklistPage } from '@/pages/(wallet)/setup/SetupChecklistPage'
import { WalletSetupPage } from '@/pages/(wallet)/setup/WalletSetupPage'
import { WalletUpdatePage } from '@/pages/(wallet)/update/WalletUpdatePage'
import { BatchBySlugPage } from '@/pages/Batch/BatchBySlugPage'
import { BatchPage } from '@/pages/Batch/BatchPage'
import { CreateBatchPage } from '@/pages/Batch/CreateBatchPage'
import { PrepareBatchPage } from '@/pages/Batch/PrepareBatchPage'
import { FLAGS } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { lazyWithReload } from '@/shared/lib/chunks'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { PageLoader } from '@/shared/ui/page-loader'
import { lazy, Suspense } from 'react'
import { Redirect, Route, Switch } from 'wouter'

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

// Dev only: this page decrypts and shows mnemonics. The DEV check is a build-time constant,
// so in production the route and the dynamic import are removed from the bundle.
const CloudStorageDebugPage = import.meta.env.DEV
  ? lazy(() => import('@/pages/(app)/(settings)/CloudStorageDebugPage').then(m => ({ default: m.CloudStorageDebugPage })))
  : null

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

export function Routes() {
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
        <Route
          path={ROUTES.APP_SETTINGS}
          component={withWallet(AppSettingsPage, ROUTES.WALLET_SETUP)}
        />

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
        <Route
          path={ROUTES.WALLET_TRANSFER}
          component={() => <WalletTransferPage />}
        />
        <Route
          path={ROUTES.WALLET_TRANSFER_PARAMS}
          component={({ params: { token } }) => (
            <WalletTransferPage token={token} />
          )}
        />
        <Route path={ROUTES.WALLET_EXCHANGE} component={WalletExchangePage} />

        {/* Receive */}
        <Route path={RECEIVE_PATH} component={ReceiveRoute} />

        {/* Transactions */}
        <Route
          path={ROUTES.TRANSACTION_RESULT_PARAMS}
          component={({ params: { txid } }) => (
            <TransactionResultPage txid={txid} />
          )}
        />
        <Route
          path={ROUTES.TRANSACTIONS_PARAMS}
          component={({ params: { token } }) => (
            <TransactionListPage token={token} />
          )}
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

        {/* Debug (dev builds only) */}
        {CloudStorageDebugPage && (
          <Route
            path={ROUTES.CLOUD_STORAGE_DEBUG}
            component={CloudStorageDebugPage}
          />
        )}

        <Route path={ROUTES.BATCH} component={InAppBatchPage} />
        <Route path={ROUTES.BATCH_PARAMS} component={InAppBatchBySlugPage} />
        <Route path={ROUTES.PREPARE_BATCH} component={InAppPrepareBatchPage} />
        <Route path={ROUTES.CREATE_BATCH} component={InAppCreateBatchPage} />
        <Route path={ROUTES.UPDATE_BATCH_PARAMS} component={InAppCreateBatchPage} />

        {/* Social payments prototype (feature flags, docs/specs/003) */}
        {FLAGS.paymentRequests && (
          <Route
            path={ROUTES.PAYMENT_REQUEST}
            component={withWallet(PaymentRequestPage, ROUTES.WALLET_SETUP)}
          />
        )}
        {FLAGS.paymentRequests && (
          <Route
            path={ROUTES.PAY_REQUEST_PARAMS}
            component={withWallet(PayRequestPage, ROUTES.WALLET_SETUP)}
          />
        )}
        {FLAGS.checks && (
          <Route
            path={ROUTES.CHECKS}
            component={InAppChecksPage}
          />
        )}
        {FLAGS.checks && (
          <Route
            path={ROUTES.CHECKS_NEW}
            component={InAppCreateCheckPage}
          />
        )}
        {FLAGS.sendToUsername && (
          <Route
            path={ROUTES.FIND_BY_USERNAME}
            component={withWallet(FindByUsernamePage, ROUTES.WALLET_SETUP)}
          />
        )}
        {FLAGS.checks && (
          <Route
            path={ROUTES.CLAIM_CHECK}
            component={withWallet(ClaimCheckPage, ROUTES.WALLET_SETUP)}
          />
        )}
      </Suspense>
    </Switch>
  )
}
