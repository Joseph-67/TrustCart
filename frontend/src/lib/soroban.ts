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
async function deployContract(
  wasmHash: Uint8Array,
  callerPk: string,
  salt: Uint8Array,
): Promise<string> {
  const callerBytes     = StrKey.decodeEd25519PublicKey(callerPk)
  const addressPreimage = xdr.ScAddress.scAddressTypeAccount(
    xdr.PublicKey.publicKeyTypeEd25519(callerBytes),
  )

  const account = await loadAccount(callerPk)
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(
      new xdr.Operation({
        sourceAccount: null,
        body: xdr.OperationBody.invokeHostFunction(
          new xdr.InvokeHostFunctionOp({
            hostFunction: xdr.HostFunction.hostFunctionTypeCreateContractV2(
              new xdr.CreateContractArgsV2({
                contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
                  new xdr.ContractIdPreimageFromAddress({
                    address: addressPreimage,
                    // Pass raw 32 bytes directly — NOT fromXDR
                    salt: salt as unknown as ReturnType<typeof xdr.Uint256.fromXDR>,
                  }),
                ),
                executable: xdr.ContractExecutable.contractExecutableWasm(
                  // Pass raw 32 bytes directly — NOT fromXDR
                  wasmHash as unknown as ReturnType<typeof xdr.Hash.fromXDR>,
                ),
                constructorArgs: [],
              }),
            ),
            auth: [],
          }),
        ),
      }),
    )
    .setTimeout(300)
    .build()

  const sim = await getServer().simulateTransaction(tx)
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`Deploy simulation failed: ${(sim as rpc.Api.SimulateTransactionErrorResponse).error}`)
  }

  // ── Extract contract ID from the simulation return value ──────────────
  // The simulation returns the contract address as the retval — this is
  // more reliable than parsing the submit result XDR.
  const simSuccess = sim as rpc.Api.SimulateTransactionSuccessResponse
  if (simSuccess.result?.retval) {
    try {
      const retval  = simSuccess.result.retval as unknown as xdr.ScVal
      const scAddr  = retval.address?.()
      const cidBytes = scAddr?.contractId?.()
      if (cidBytes) {
        // Got it from simulation — now sign and submit the assembled tx
        const assembled = rpc.assembleTransaction(tx, sim).build()
        const signed    = await signXdr(assembled.toXDR())
        await submitSigned(signed) // fire and forget result — we have the ID
        return StrKey.encodeContract(cidBytes)
      }
    } catch { /* fall through to submit path */ }
  }

  // Fallback: assemble, sign, submit, parse result XDR
  const assembled  = rpc.assembleTransaction(tx, sim).build()
  const signed     = await signXdr(assembled.toXDR())
  const { resultXdr } = await submitSigned(signed)

  try {
    const txResult  = xdr.TransactionResult.fromXDR(resultXdr, 'base64')
    const opResults = txResult.result().results()
    if (opResults.length) {
      const ihf     = opResults[0].tr().invokeHostFunctionResult()
      const success = ihf?.success() as unknown as xdr.ScVal | undefined
      const cidBytes = success?.address?.()?.contractId?.()
      if (cidBytes) return StrKey.encodeContract(cidBytes)
    }
  } catch { /* ignore parse errors */ }

  throw new Error('Could not extract contract ID from deploy result. Check Stellar Testnet explorer.')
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
