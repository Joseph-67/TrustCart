/**
 * Soroban smart-contract invocation helpers (stellar-sdk v13).
 *
 * Fund flow — four sequential signed transactions:
 *   1. uploadContractWasm   — upload the escrow wasm to the network
 *   2. createCustomContract — deploy a fresh instance using the wasm hash
 *   3. initialize           — set buyer/seller/resolver/token/amount
 *   4. fund                 — transfer XLM from buyer's account to the contract
 *
 * Each tx is built, simulated, assembled, signed via the Wallets Kit,
 * and submitted through the backend /api/stellar/submit endpoint.
 * Returns { contractId, txHash } so the caller can persist both.
 */
import {
  Account,
  Contract,
  Networks,
  rpc,
  TransactionBuilder,
  BASE_FEE,
  xdr,
  Address,
  nativeToScVal,
  Operation,
} from '@stellar/stellar-sdk'
import { StellarWalletsKit } from '@creit.tech/stellar-wallets-kit'
import api from './api'

const RPC_URL            = import.meta.env.VITE_SOROBAN_RPC_URL ?? 'https://soroban-testnet.stellar.org'
const NETWORK_PASSPHRASE = Networks.TESTNET

// Native XLM Stellar Asset Contract address on Testnet
const NATIVE_XLM_SAC = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC'

let _server: rpc.Server | null = null
function getServer(): rpc.Server {
  if (!_server) _server = new rpc.Server(RPC_URL, { allowHttp: false })
  return _server
}

// ── Sign a base64 XDR string with the connected wallet ─────────────────────
async function signXdr(txXdr: string): Promise<string> {
  const result = await StellarWalletsKit.signTransaction(txXdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
  })
  return result.signedTxXdr
}

// ── Submit signed XDR through the backend ─────────────────────────────────
async function submitSigned(signedXdr: string): Promise<{ hash: string; resultXdr: string }> {
  const { data } = await api.post<{ hash: string; resultXdr: string; envelopeXdr: string }>('/stellar/submit', {
    signedXdr,
  })
  return data
}

// ── Load an Account object (needed for TransactionBuilder) ─────────────────
async function loadAccount(publicKey: string): Promise<Account> {
  return getServer().getAccount(publicKey)
}

// ── Build → simulate → assemble → return assembled XDR string ─────────────
async function buildSimulateAssemble(
  callerPublicKey: string,
  buildTx: (account: Account) => ReturnType<TransactionBuilder['build']>,
): Promise<string> {
  const account = await loadAccount(callerPublicKey)
  const tx = buildTx(account)
  const sim = await getServer().simulateTransaction(tx)
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(
      `Simulation failed: ${(sim as rpc.Api.SimulateTransactionErrorResponse).error}`,
    )
  }
  const assembled = rpc.assembleTransaction(tx, sim).build()
  return assembled.toXDR()
}

// ── Generic sign + submit for a Soroban tx ─────────────────────────────────
async function signSubmit(txXdr: string): Promise<{ hash: string; resultXdr: string }> {
  const signed = await signXdr(txXdr)
  return submitSigned(signed)
}

// ── Invoke a contract method (sign + submit, return hash) ──────────────────
async function invokeContract(params: {
  contractId: string
  method: string
  args: xdr.ScVal[]
  callerPublicKey: string
}): Promise<string> {
  const { contractId, method, args, callerPublicKey } = params
  const txXdr = await buildSimulateAssemble(callerPublicKey, (account) =>
    new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
      .addOperation(new Contract(contractId).call(method, ...args))
      .setTimeout(300)
      .build(),
  )
  const { hash } = await signSubmit(txXdr)
  return hash
}

// ── Upload the escrow wasm bytes ───────────────────────────────────────────
async function uploadWasm(wasm: Uint8Array, callerPublicKey: string): Promise<Uint8Array> {
  const txXdr = await buildSimulateAssemble(callerPublicKey, (account) =>
    new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
      .addOperation(Operation.uploadContractWasm({ wasm }))
      .setTimeout(300)
      .build(),
  )
  await signSubmit(txXdr)
  // Return SHA-256 of the raw wasm bytes — this is the wasmHash stored on-chain
  const hashBuffer = await crypto.subtle.digest('SHA-256', wasm.buffer as ArrayBuffer)
  return new Uint8Array(hashBuffer)
}

// ── Deploy a fresh contract instance, return its contract ID ───────────────
async function deployContract(
  wasmHash: Uint8Array,
  callerPublicKey: string,
  salt: Uint8Array,
): Promise<string> {
  const txXdr = await buildSimulateAssemble(callerPublicKey, (account) =>
    new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
      .addOperation(
        Operation.createCustomContract({
          address: new Address(callerPublicKey),
          wasmHash: Buffer.from(wasmHash),
          salt: Buffer.from(salt),
        }),
      )
      .setTimeout(300)
      .build(),
  )

  const signed = await signXdr(txXdr)
  const { resultXdr } = await submitSigned(signed)

  // Extract the new contract address from the transaction result
  const txResult = xdr.TransactionResult.fromXDR(resultXdr, 'base64')
  const opResults = txResult.result().results()
  if (!opResults.length) throw new Error('No operation results in deploy tx')

  const tr = opResults[0].tr()
  const invokeResult = tr.invokeHostFunctionResult()
  if (!invokeResult) throw new Error('Expected invokeHostFunction result from createCustomContract')

  const success = invokeResult.success()
  if (!success) throw new Error('createCustomContract returned a failure result')

  // success() is an ScVal — parse the contract address from it
  const contractAddr = Address.fromScVal(success as unknown as xdr.ScVal)
  return contractAddr.toString()
}

// ── Full fund flow: upload → deploy → initialize → fund ───────────────────

export interface FundResult {
  contractId: string
  txHash: string
}

export async function fundEscrow(params: {
  escrowDbId: string        // DB UUID used as deployment salt
  buyerPublicKey: string
  sellerPublicKey: string
  resolverPublicKey: string
  amount: string            // XLM decimal string e.g. "5"
}): Promise<FundResult> {
  const { escrowDbId, buyerPublicKey, sellerPublicKey, resolverPublicKey, amount } = params

  // Convert XLM amount to stroops (i128 on-chain)
  const stroops = BigInt(Math.round(parseFloat(amount) * 10_000_000))

  // 1. Fetch the wasm from our backend
  const wasmRes = await api.get<ArrayBuffer>('/stellar/wasm', { responseType: 'arraybuffer' })
  const wasm = new Uint8Array(wasmRes.data)

  // 2. Upload the wasm (network deduplicates by hash — safe to call every time)
  let wasmHash: Uint8Array
  try {
    wasmHash = await uploadWasm(wasm, buyerPublicKey)
  } catch {
    // If upload fails it likely means the wasm hash is already on-chain
    const hashBuffer = await crypto.subtle.digest('SHA-256', wasm.buffer as ArrayBuffer)
    wasmHash = new Uint8Array(hashBuffer)
  }

  // 3. Use the escrow DB UUID (stripped of hyphens) as the 32-byte salt
  const saltStr = escrowDbId.replace(/-/g, '')
  const salt = new Uint8Array(32)
  const encoded = new TextEncoder().encode(saltStr)
  salt.set(encoded.slice(0, 32))

  // 4. Deploy fresh contract instance
  const contractId = await deployContract(wasmHash, buyerPublicKey, salt)

  // 5. Initialize: set parties + amount (requires buyer's auth signature)
  await invokeContract({
    contractId,
    method: 'initialize',
    args: [
      new Address(buyerPublicKey).toScVal(),
      new Address(sellerPublicKey).toScVal(),
      new Address(resolverPublicKey).toScVal(),
      new Address(NATIVE_XLM_SAC).toScVal(),
      xdr.ScVal.scvI128(
        new xdr.Int128Parts({
          hi: xdr.Int64.fromString('0'),
          lo: xdr.Uint64.fromString(stroops.toString()),
        }),
      ),
      nativeToScVal('TrustCart Escrow', { type: 'string' }),
    ],
    callerPublicKey: buyerPublicKey,
  })

  // 6. Fund: buyer transfers XLM to the contract
  const txHash = await invokeContract({
    contractId,
    method: 'fund',
    args: [new Address(buyerPublicKey).toScVal()],
    callerPublicKey: buyerPublicKey,
  })

  return { contractId, txHash }
}

// ── Individual actions (contract already initialized) ─────────────────────

export async function releaseEscrow(p: { contractId: string; buyerPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'release', args: [new Address(p.buyerPublicKey).toScVal()], callerPublicKey: p.buyerPublicKey })
}

export async function disputeEscrow(p: { contractId: string; buyerPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'dispute', args: [new Address(p.buyerPublicKey).toScVal()], callerPublicKey: p.buyerPublicKey })
}

export async function cancelEscrow(p: { contractId: string; buyerPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'cancel', args: [new Address(p.buyerPublicKey).toScVal()], callerPublicKey: p.buyerPublicKey })
}

export async function resolveRelease(p: { contractId: string; resolverPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'resolve_release', args: [new Address(p.resolverPublicKey).toScVal()], callerPublicKey: p.resolverPublicKey })
}

export async function resolveRefund(p: { contractId: string; resolverPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'resolve_refund', args: [new Address(p.resolverPublicKey).toScVal()], callerPublicKey: p.resolverPublicKey })
}
