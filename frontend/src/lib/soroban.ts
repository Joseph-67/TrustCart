/**
 * Soroban smart-contract invocation helpers (stellar-sdk v13).
 *
 * Flow:
 *   1. Build the operation
 *   2. Simulate (rpc.Server.simulateTransaction)
 *   3. Assemble with resource fee (rpc.assembleTransaction)
 *   4. Sign with StellarWalletsKit (static v2 API)
 *   5. Submit via our backend /api/stellar/submit
 */
import {
  Contract,
  Networks,
  rpc,
  TransactionBuilder,
  BASE_FEE,
  xdr,
  Address,
  nativeToScVal,
} from '@stellar/stellar-sdk'
import { StellarWalletsKit } from '@creit.tech/stellar-wallets-kit'
import api from './api'

const RPC_URL =
  import.meta.env.VITE_SOROBAN_RPC_URL ?? 'https://soroban-testnet.stellar.org'
const NETWORK_PASSPHRASE = Networks.TESTNET

/** Lazily-created RPC server — shared across calls. */
let _server: rpc.Server | null = null
function server(): rpc.Server {
  if (!_server) _server = new rpc.Server(RPC_URL, { allowHttp: false })
  return _server
}

// ── Core invocation helper ──────────────────────────────────────────────────

async function invokeContract(params: {
  contractId: string
  method: string
  args: xdr.ScVal[]
  callerPublicKey: string
}): Promise<string> {
  const { contractId, method, args, callerPublicKey } = params

  // 1. Load account sequence
  const account = await server().getAccount(callerPublicKey)

  // 2. Build unsigned transaction
  const contract = new Contract(contractId)
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(300)
    .build()

  // 3. Simulate to get footprint + resource estimates
  const simResult = await server().simulateTransaction(tx)
  if (rpc.Api.isSimulationError(simResult)) {
    throw new Error(`Simulation failed: ${(simResult as rpc.Api.SimulateTransactionErrorResponse).error}`)
  }

  // 4. Assemble (adds soroban data, resource fee, auth entries)
  const assembled = rpc.assembleTransaction(tx, simResult).build()

  // 5. Sign with connected wallet
  const { signedTxXdr } = await StellarWalletsKit.signTransaction(
    assembled.toXDR(),
    { networkPassphrase: NETWORK_PASSPHRASE },
  )

  // 6. Submit via our backend (backend also records the tx in DB)
  const { data } = await api.post<{ hash: string }>('/stellar/submit', {
    signedXdr: signedTxXdr,
  })

  return data.hash
}

// ── Contract operations ─────────────────────────────────────────────────────

export async function fundEscrow(params: {
  contractId: string
  buyerPublicKey: string
  sellerPublicKey: string
  resolverPublicKey: string
  amount: string  // XLM as decimal string e.g. "5"
}): Promise<string> {
  const { contractId, buyerPublicKey, sellerPublicKey, resolverPublicKey, amount } = params

  // Convert XLM to stroops (1 XLM = 10,000,000 stroops)
  const stroops = BigInt(Math.round(parseFloat(amount) * 10_000_000))

  // Native XLM token contract on Testnet
  const NATIVE_TOKEN = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC'

  // Step 1: initialize the contract with this escrow's parties
  await invokeContract({
    contractId,
    method: 'initialize',
    args: [
      new Address(buyerPublicKey).toScVal(),
      new Address(sellerPublicKey).toScVal(),
      new Address(resolverPublicKey).toScVal(),
      new Address(NATIVE_TOKEN).toScVal(),
      xdr.ScVal.scvI128(new xdr.Int128Parts({ hi: xdr.Int64.fromString('0'), lo: xdr.Uint64.fromString(stroops.toString()) })),
      nativeToScVal('TrustCart Escrow', { type: 'string' }),
    ],
    callerPublicKey: buyerPublicKey,
  })

  // Step 2: fund (transfer XLM from buyer to contract)
  return invokeContract({
    contractId,
    method: 'fund',
    args: [new Address(buyerPublicKey).toScVal()],
    callerPublicKey: buyerPublicKey,
  })
}

export async function releaseEscrow(params: {
  contractId: string
  buyerPublicKey: string
}): Promise<string> {
  return invokeContract({
    contractId: params.contractId,
    method: 'release',
    args: [new Address(params.buyerPublicKey).toScVal()],
    callerPublicKey: params.buyerPublicKey,
  })
}

export async function disputeEscrow(params: {
  contractId: string
  buyerPublicKey: string
}): Promise<string> {
  return invokeContract({
    contractId: params.contractId,
    method: 'dispute',
    args: [new Address(params.buyerPublicKey).toScVal()],
    callerPublicKey: params.buyerPublicKey,
  })
}

export async function cancelEscrow(params: {
  contractId: string
  buyerPublicKey: string
}): Promise<string> {
  return invokeContract({
    contractId: params.contractId,
    method: 'cancel',
    args: [new Address(params.buyerPublicKey).toScVal()],
    callerPublicKey: params.buyerPublicKey,
  })
}

export async function resolveRelease(params: {
  contractId: string
  resolverPublicKey: string
}): Promise<string> {
  return invokeContract({
    contractId: params.contractId,
    method: 'resolve_release',
    args: [new Address(params.resolverPublicKey).toScVal()],
    callerPublicKey: params.resolverPublicKey,
  })
}

export async function resolveRefund(params: {
  contractId: string
  resolverPublicKey: string
}): Promise<string> {
  return invokeContract({
    contractId: params.contractId,
    method: 'resolve_refund',
    args: [new Address(params.resolverPublicKey).toScVal()],
    callerPublicKey: params.resolverPublicKey,
  })
}

/** Read-only: get escrow status from the contract's persistent ledger entry. */
export async function getContractStatus(contractId: string): Promise<string> {
  const result = await server().getContractData(
    contractId,
    nativeToScVal('State', { type: 'symbol' }),
    rpc.Durability.Persistent,
  )
  return result.val.value()?.toString() ?? 'UNKNOWN'
}
