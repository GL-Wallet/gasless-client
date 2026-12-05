import type { MockInstance } from 'vitest'
/**
 * Offline TRON fixtures: throwaway keys, a fake node (only `wallet/getblock`
 * and the node-built contract call are answered) and honest / dishonest fake
 * wallets. Nothing here touches the network.
 */
import type { Transaction } from '../types'
import { providers, TransactionBuilder, utils } from 'tronweb'
import { vi } from 'vitest'

export function newAccount() {
  const account = utils.accounts.generateAccount()
  return { privateKey: account.privateKey, address: account.address.base58 }
}

export const RECIPIENT = newAccount().address
export const DEPOSIT = newAccount().address

/** Named return type so declaration emit never has to spell axios internals. */
export interface NodeMocks {
  request: MockInstance<typeof providers.HttpProvider.prototype.request>
  trigger: MockInstance<typeof TransactionBuilder.prototype.triggerSmartContract>
}

/** Answers the only node call local building needs. Returns the spy. */
export function mockNode(): NodeMocks {
  const request = vi.spyOn(providers.HttpProvider.prototype, 'request').mockImplementation(async (url: string) => {
    if (url === 'wallet/getblock') {
      return {
        blockID: '00000000034a1b2c8a5f0e1d2c3b4a59687766554433221100ffeeddccbbaa99',
        block_header: { raw_data: { number: 55_200_556, timestamp: Date.now() } },
      }
    }
    throw new Error(`offline test: unexpected node call ${url}`)
  })
  // The in-app wallet asks the node to build the contract call; build it locally instead.
  const original = TransactionBuilder.prototype.triggerSmartContract
  const trigger = vi.spyOn(TransactionBuilder.prototype, 'triggerSmartContract').mockImplementation(function (this: TransactionBuilder, ...args: any[]) {
    const options = typeof args[2] === 'object' ? { ...args[2], txLocal: true } : args[2]
    return (original as any).call(this, args[0], args[1], options, ...args.slice(3))
  })
  return { request, trigger }
}

/** Signs exactly what it is given (what an honest wallet does). */
export function honestSign(privateKey: string) {
  return async (tx: Transaction) => utils.crypto.signTransaction(privateKey, structuredClone(tx))
}

export function decodeUsdtCall(tx: Transaction) {
  const value = tx.raw_data.contract[0].parameter.value as { data: string, owner_address: string }
  const data = value.data
  return {
    selector: data.slice(0, 8),
    to: utils.address.fromHex(`41${data.slice(8 + 24, 8 + 64)}`),
    amount: BigInt(`0x${data.slice(8 + 64, 8 + 128)}`),
    owner: utils.address.fromHex(value.owner_address),
  }
}
