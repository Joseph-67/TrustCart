/**
 * Soroban contract deployment helper.
 * Deploys a fresh escrow contract instance for each escrow created.
 * Uses the Stellar CLI (stellar contract deploy) via child_process.
 */
import { execSync } from 'child_process'
import path from 'path'

const WASM_PATH = path.resolve(
  __dirname,
  '../../../contracts/target/wasm32-unknown-unknown/release/trustcart_escrow.wasm',
)
const STELLAR_BIN = process.env.STELLAR_CLI_PATH ?? 'stellar'
const NETWORK = process.env.STELLAR_NETWORK ?? 'testnet'
const DEPLOYER_IDENTITY = process.env.DEPLOYER_IDENTITY ?? 'deployer'

/**
 * Deploy a new escrow contract instance and return the contract ID.
 * Falls back to the shared contract ID if deployment fails (dev mode).
 */
export async function deployEscrowContract(): Promise<string> {
  // If stellar CLI not available or wasm not built, fall back to shared contract
  const fallback = process.env.ESCROW_CONTRACT_ID ?? ''

  try {
    const result = execSync(
      `${STELLAR_BIN} contract deploy --source ${DEPLOYER_IDENTITY} --network ${NETWORK} --wasm "${WASM_PATH}" 2>&1`,
      { encoding: 'utf-8', timeout: 60000 },
    )
    // Output is the contract ID on the last non-empty line
    const contractId = result.trim().split('\n').filter(Boolean).pop() ?? ''
    // Validate it looks like a Stellar contract ID (starts with C, 56 chars)
    if (/^C[A-Z2-7]{55}$/.test(contractId)) {
      return contractId
    }
    console.warn('[soroban] deploy output unexpected:', result.slice(0, 200))
    return fallback
  } catch (err) {
    console.warn('[soroban] contract deploy failed, using shared contract:', (err as Error).message?.slice(0, 100))
    return fallback
  }
}
