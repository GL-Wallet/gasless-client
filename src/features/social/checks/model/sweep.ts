import { TronWeb } from 'tronweb'
import { classifyDispatchedError } from '@/features/wallet-actions/transfer/model/useUsdtTransfer'
// Claim / reclaim: move all USDT from the check address to `to` through the
// gasless relay (POST /transfer). The check address holds no USDT for fees:
// the sender pre-paid the relay fee in TRX when funding the check.
import { api } from '@/kernel/api'
import { EVENT_SERVER, FULL_NODE, SOLIDITY_NODE, USDT_CONTRACT_ADDRESS } from '@/kernel/tron/config'
import { tronProvider } from '@/kernel/tron/http'
import { OutcomePendingError } from '@/shared/lib/api-error'
import { getCheckChainState } from './chain'
import { addressFromKey } from './check-key'
import { sweepNeedSun, trxToSun } from './cost'

/** Left behind by a TRX-only sweep so its own bandwidth can be paid if needed. */
const TRX_SWEEP_KEEP_SUN = 300_000

export type SweepOutcome
  = | { status: 'success', txid: string, amount: number }
    | { status: 'success-trx', txid: string, trx: number }
    | { status: 'empty' }
    | { status: 'underfunded', needTrx: number, haveTrx: number }
    | { status: 'rejected', error: unknown }
    | { status: 'indeterminate', error: unknown }
  /** A sweep of this check is already running on this device: nothing was started. */
    | { status: 'busy' }

// Module-scoped, keyed by check address: claim and reclaim, a double tap or a
// MainButton double fire, and a remount can never start two sweeps of one check.
const sweeping = new Set<string>()

/** One sweep per check address at a time (see `sweeping`). */
export async function sweepCheck(opts: Parameters<typeof sweepOnce>[0]): Promise<SweepOutcome> {
  const address = addressFromKey(opts.checkKey)
  if (sweeping.has(address))
    return { status: 'busy' }
  sweeping.add(address)
  try {
    return await sweepOnce(opts)
  }
  finally {
    sweeping.delete(address)
  }
}

function tronWebFor(privateKey: string) {
  // Explicit provider timeouts: no sweep call may hang the claim screen.
  return new TronWeb({
    fullNode: tronProvider(FULL_NODE),
    solidityNode: tronProvider(SOLIDITY_NODE),
    eventServer: tronProvider(EVENT_SERVER),
    privateKey,
    headers: { 'TRON-PRO-API-KEY': import.meta.env.VITE_TRONGRID_API_KEY },
  })
}

/** Integer base units: avoids amount * 1e6 float drift on a full-balance sweep. */
async function signUsdtUnits(to: string, units: string, privateKey: string) {
  const tronWeb = tronWebFor(privateKey)
  const from = addressFromKey(privateKey)
  const { transaction } = await tronWeb.transactionBuilder.triggerSmartContract(
    USDT_CONTRACT_ADDRESS,
    'transfer(address,uint256)',
    { feeLimit: 100_000_000, callValue: 0 },
    [{ type: 'address', value: to }, { type: 'uint256', value: units }],
    tronWeb.address.toHex(from),
  )
  return tronWeb.trx.sign(transaction, privateKey)
}

async function signTrxSun(to: string, sun: number, privateKey: string) {
  const tronWeb = tronWebFor(privateKey)
  const tx = await tronWeb.transactionBuilder.sendTrx(to, sun, addressFromKey(privateKey))
  return tronWeb.trx.sign(tx, privateKey)
}

async function sweepOnce(opts: {
  checkKey: string
  to: string
  userId: string
  /** Sender reclaim: also recover TRX from a check that holds no USDT. */
  allowTrxOnly?: boolean
}): Promise<SweepOutcome> {
  const checkAddress = addressFromKey(opts.checkKey)
  let submitted = false
  try {
    const state = await getCheckChainState(checkAddress)
    if (!state.exists)
      return { status: 'empty' }

    if (state.usdtUnits === '0') {
      const sun = state.trxSun - TRX_SWEEP_KEEP_SUN
      if (!opts.allowTrxOnly || sun <= 0)
        return { status: 'empty' }
      // Direct TRX transfer: uses the account's free daily bandwidth.
      submitted = true
      const signed = await signTrxSun(opts.to, sun, opts.checkKey)
      const result = await tronWebFor(opts.checkKey).trx.sendRawTransaction(signed)
      if (!result?.result)
        return { status: 'rejected', error: new Error('TRX sweep broadcast refused') }
      return { status: 'success-trx', txid: signed.txID, trx: sun / 1e6 }
    }

    const info = await api.transferInfo(opts.to)
    const needSun = sweepNeedSun(info.fee)
    if (state.trxSun < needSun)
      return { status: 'underfunded', needTrx: needSun / 1e6, haveTrx: state.trx }

    const signedUsdtTransaction = await signUsdtUnits(opts.to, state.usdtUnits, opts.checkKey)
    const signedTrxTransaction = await signTrxSun(info.address, trxToSun(info.fee), opts.checkKey)

    submitted = true
    const response = await api.transfer(opts.userId, { signedTrxTransaction, signedUsdtTransaction, ...(info.quoteId && { quoteId: info.quoteId }) })
    // 202 PENDING: being confirmed, not a success yet (spec 009 §3).
    if (response?.status === 'PENDING' || response?.code === 'OUTCOME_UNKNOWN' || !response?.txid)
      return { status: 'indeterminate', error: new OutcomePendingError(response?.operationId, response?.usdtTxHash ?? signedUsdtTransaction.txID) }
    return { status: 'success', txid: response.txid, amount: state.usdt }
  }
  catch (error) {
    if (!submitted)
      return { status: 'rejected', error }
    // Same rules as Send (spec 009): the envelope's verdict, else only a
    // 4xx other than 409 proves nothing was broadcast. ALREADY_BROADCAST
    // cannot happen here (the relay is the only broadcaster of a check key).
    const outcome = classifyDispatchedError(error)
    return outcome.status === 'rejected'
      ? { status: 'rejected', error }
      : { status: 'indeterminate', error }
  }
}
