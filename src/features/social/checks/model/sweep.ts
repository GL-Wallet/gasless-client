// Claim / reclaim: move all USDT from the check address to `to` through the
// gasless relay (POST /transfer). The check address holds no USDT for fees:
// the sender pre-paid the relay fee in TRX when funding the check.
import { api } from '@/kernel/api'
import { FULL_NODE, USDT_CONTRACT_ADDRESS } from '@/kernel/tron/config'
import { isAxiosError } from 'axios'
import { TronWeb } from 'tronweb'
import { getCheckChainState } from './chain'
import { addressFromKey } from './check-key'

/** TRX kept for bandwidth on top of the relay fee (2 txs, ~700 bytes). */
export const BANDWIDTH_RESERVE_TRX = 0.7

export type SweepOutcome =
  | { status: 'success', txid: string, amount: number }
  | { status: 'empty' }
  | { status: 'underfunded', needTrx: number, haveTrx: number }
  | { status: 'rejected', error: unknown }
  | { status: 'indeterminate', error: unknown }

function tronWebFor(privateKey: string) {
  return new TronWeb({
    fullHost: FULL_NODE,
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

export async function sweepCheck(opts: {
  checkKey: string
  to: string
  userId: string
}): Promise<SweepOutcome> {
  const checkAddress = addressFromKey(opts.checkKey)
  let submitted = false
  try {
    const state = await getCheckChainState(checkAddress)
    if (state.usdtUnits === '0' || !state.exists)
      return { status: 'empty' }

    const info = await api.transferInfo(opts.to)
    const needTrx = info.fee + BANDWIDTH_RESERVE_TRX
    if (state.trx < needTrx)
      return { status: 'underfunded', needTrx, haveTrx: state.trx }

    const signedUsdtTransaction = await signUsdtUnits(opts.to, state.usdtUnits, opts.checkKey)
    const signedTrxTransaction = await signTrxSun(info.address, Math.round(info.fee * 1e6), opts.checkKey)

    submitted = true
    const { txid } = await api.transfer(opts.userId, { signedTrxTransaction, signedUsdtTransaction })
    return { status: 'success', txid, amount: state.usdt }
  }
  catch (error) {
    if (!submitted)
      return { status: 'rejected', error }
    // Same rule as the Send flow: only a 4xx (not 409) proves nothing was broadcast.
    const code = isAxiosError(error) ? error.response?.status : undefined
    return code !== undefined && code >= 400 && code < 500 && code !== 409
      ? { status: 'rejected', error }
      : { status: 'indeterminate', error }
  }
}
