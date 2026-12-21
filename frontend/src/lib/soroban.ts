/**
 * Soroban smart-contract invocation helpers (stellar-sdk v13 browser bundle).
 *
 * Address class is intentionally NOT used here. The browser UMD bundle exports
 * Address but Vite's esbuild pre-bundler resolves circular CJS deps in a way
 * that leaves it undefined at runtime. We use nativeToScVal({type:'address'})
 * everywhere instead — it produces identical XDR and works across all bundles.
 */
import {
  Account,
  Contract,
  Networks,
  rpc,
  TransactionBuilder,
  BASE_FEE,
  xdr,
  nativeToScVal,
  Operation,
  StrKey,
} from '@stellar/stellar-sdk'
import { StellarWalletsKit } from '@creit.tech/stellar-wallets-kit'
import api from './api'

const RPC_URL            = import.meta.env.VITE_SOROBAN_RPC_URL ?? 'https://soroban-testnet.stellar.org'
const NETWORK_PASSPHRASE = Networks.TESTNET
const NATIVE_XLM_SAC     = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC'

let _server: rpc.Server | null = null
function getServer(): rpc.Server {
  if (!_server) _server = new rpc.Server(RPC_URL, { allowHttp: false })
  return _server
}

// ── Address ScVal — works in every bundle via nativeToScVal ───────────────
function addrVal(key: string): xdr.ScVal {
  return nativeToScVal(key, { type: 'address' })
}

// ── i128 ScVal ────────────────────────────────────────────────────────────
function i128Val(stroops: bigint): xdr.ScVal {
  return xdr.ScVal.scvI128(
    new xdr.Int128Parts({
      hi: xdr.Int64.fromString('0'),
      lo: xdr.Uint64.fromString(stroops.toString()),
    }),
  )
}

// ── Sign a base64 XDR string ──────────────────────────────────────────────
async function signXdr(txXdr: string): Promise<string> {
  const r = await StellarWalletsKit.signTransaction(txXdr, { networkPassphrase: NETWORK_PASSPHRASE })
  return r.signedTxXdr
}

// ── Submit signed XDR through the backend ────────────────────────────────
async function submitSigned(signedXdr: string): Promise<{ hash: string; resultXdr: string }> {
  const { data } = await api.post<{ hash: string; resultXdr: string; envelopeXdr: string }>(
    '/stellar/submit', { signedXdr },
  )
  return data
}

// ── Load account sequence ─────────────────────────────────────────────────
async function loadAccount(pk: string): Promise<Account> {
  return getServer().getAccount(pk)
}

// ── Build → simulate → assemble → XDR string ─────────────────────────────
async function buildSimAssemble(
  callerPk: string,
  buildFn: (account: Account) => ReturnType<TransactionBuilder['build']>,
): Promise<string> {
  const account = await loadAccount(callerPk)
  const tx      = buildFn(account)
  const sim     = await getServer().simulateTransaction(tx)
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`Simulation failed: ${(sim as rpc.Api.SimulateTransactionErrorResponse).error}`)
  }
  return rpc.assembleTransaction(tx, sim).build().toXDR()
}

// ── Invoke a contract method ──────────────────────────────────────────────
// Uses Contract.call() — this works because Contract just builds an XDR op,
// it doesn't require Address to be instantiated at the call site.
async function invokeContract(params: {
  contractId: string
  method: string
  args: xdr.ScVal[]
  callerPublicKey: string
}): Promise<string> {
  const { contractId, method, args, callerPublicKey } = params
  const txXdr = await buildSimAssemble(callerPublicKey, (account) =>
    new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
      .addOperation(new Contract(contractId).call(method, ...args))
      .setTimeout(300)
      .build(),
  )
  const { hash } = await submitSigned(await signXdr(txXdr))
  return hash
}

// ── Upload wasm ───────────────────────────────────────────────────────────
async function uploadWasm(wasm: Uint8Array, callerPk: string): Promise<void> {
  const txXdr = await buildSimAssemble(callerPk, (account) =>
    new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
      .addOperation(Operation.uploadContractWasm({ wasm }))
      .setTimeout(300)
      .build(),
  )
  await submitSigned(await signXdr(txXdr))
}

// ── Deploy a fresh contract instance ─────────────────────────────────────
// createCustomContract requires an `address:` field typed as `Address`.
// We build the operation via xdr directly to avoid new Address() entirely.
async function deployContract(
  wasmHash: Uint8Array,
  callerPk: string,
  salt: Uint8Array,
): Promise<string> {
  // Build the createCustomContract op via Operation helper.
  // Operation.createCustomContract accepts a plain Address object.
  // We construct it from the StrKey bytes to avoid the Address constructor:
  const callerBytes = StrKey.decodeEd25519PublicKey(callerPk)

  // Build the XDR preimage manually — avoids Address constructor entirely
  const addressPreimage = xdr.ScAddress.scAddressTypeAccount(
    xdr.PublicKey.publicKeyTypeEd25519(callerBytes),
  )

  const createOp = new xdr.Operation({
    sourceAccount: null,
    body: xdr.OperationBody.invokeHostFunction(
      new xdr.InvokeHostFunctionOp({
        hostFunction: xdr.HostFunction.hostFunctionTypeCreateContractV2(
          new xdr.CreateContractArgsV2({
            contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
              new xdr.ContractIdPreimageFromAddress({
                address: addressPreimage,
                salt: xdr.Uint256.fromXDR(Buffer.from(salt)),
              }),
            ),
            executable: xdr.ContractExecutable.contractExecutableWasm(
              xdr.Hash.fromXDR(Buffer.from(wasmHash)),
            ),
            constructorArgs: [],
          }),
        ),
        auth: [],
      }),
    ),
  })

  const txXdr = await buildSimAssemble(callerPk, (account) =>
    new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
      .addOperation(createOp)
      .setTimeout(300)
      .build(),
  )

  const signed = await signXdr(txXdr)
  const { resultXdr } = await submitSigned(signed)

  // Extract contract ID from result XDR
  const txResult  = xdr.TransactionResult.fromXDR(resultXdr, 'base64')
  const opResults = txResult.result().results()
  if (!opResults.length) throw new Error('No operation results in deploy tx')

  const invoke = opResults[0].tr().invokeHostFunctionResult()
  if (!invoke) throw new Error('Expected invokeHostFunction result')
  const success = invoke.success()
  if (!success) throw new Error('createCustomContract failed on-chain')

  // The success retval is an ScVal containing the new contract address
  // Extract via raw XDR — avoids Address.fromScVal
  const retval  = success as unknown as xdr.ScVal
  const sc      = retval.address()
  const cid     = sc?.contractId?.()
  if (!cid) throw new Error('Could not extract contract address from deploy result')

  return StrKey.encodeContract(cid)
}

// ── Public API ─────────────────────────────────────────────────────────────

export interface FundResult {
  contractId: string
  txHash: string
}

export async function fundEscrow(params: {
  escrowDbId: string
  buyerPublicKey: string
  sellerPublicKey: string
  resolverPublicKey: string
  amount: string
}): Promise<FundResult> {
  const { buyerPublicKey, sellerPublicKey, resolverPublicKey, amount } = params

  const stroops = BigInt(Math.round(parseFloat(amount) * 10_000_000))

  // 1. Fetch wasm from backend
  const wasmRes = await api.get<ArrayBuffer>('/stellar/wasm', { responseType: 'arraybuffer' })
  const wasm    = new Uint8Array(wasmRes.data)

  // 2. Compute wasm SHA-256 hash (browser WebCrypto API)
  const wasmHash = new Uint8Array(await crypto.subtle.digest('SHA-256', wasm.buffer as ArrayBuffer))

  // 3. Upload wasm — idempotent, safe to retry
  try { await uploadWasm(wasm, buyerPublicKey) } catch { /* already on-chain */ }

  // 4. Random salt — fresh contract address on every attempt, no ExistingValue
  const salt = crypto.getRandomValues(new Uint8Array(32))

  // 5. Deploy
  const contractId = await deployContract(wasmHash, buyerPublicKey, salt)

  // 6. Initialize — addrVal() uses nativeToScVal, no Address constructor
  await invokeContract({
    contractId,
    method: 'initialize',
    args: [
      addrVal(buyerPublicKey),
      addrVal(sellerPublicKey),
      addrVal(resolverPublicKey),
      addrVal(NATIVE_XLM_SAC),
      i128Val(stroops),
      nativeToScVal('TrustCart Escrow', { type: 'string' }),
    ],
    callerPublicKey: buyerPublicKey,
  })

  // 7. Fund
  const txHash = await invokeContract({
    contractId,
    method: 'fund',
    args: [addrVal(buyerPublicKey)],
    callerPublicKey: buyerPublicKey,
  })

  return { contractId, txHash }
}

export async function releaseEscrow(p: { contractId: string; buyerPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'release', args: [addrVal(p.buyerPublicKey)], callerPublicKey: p.buyerPublicKey })
}

export async function disputeEscrow(p: { contractId: string; buyerPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'dispute', args: [addrVal(p.buyerPublicKey)], callerPublicKey: p.buyerPublicKey })
}

export async function cancelEscrow(p: { contractId: string; buyerPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'cancel', args: [addrVal(p.buyerPublicKey)], callerPublicKey: p.buyerPublicKey })
}

export async function resolveRelease(p: { contractId: string; resolverPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'resolve_release', args: [addrVal(p.resolverPublicKey)], callerPublicKey: p.resolverPublicKey })
}

export async function resolveRefund(p: { contractId: string; resolverPublicKey: string }): Promise<string> {
  return invokeContract({ contractId: p.contractId, method: 'resolve_refund', args: [addrVal(p.resolverPublicKey)], callerPublicKey: p.resolverPublicKey })
}
