/**
 * Soroban contract deployment helper.
 * Deploys a fresh escrow contract instance for each escrow created.
 * Uses the Stellar CLI via child_process.
 */
import { spawnSync } from 'child_process'
import path from 'path'
import os from 'os'

// Resolve paths at module load time (not at deploy time) so __dirname is correct
const WASM_PATH = path.resolve(
  __dirname,
  '../../../contracts/target/wasm32-unknown-unknown/release/trustcart_escrow.wasm',
)

// Stellar CLI binary — try env var first, then common install paths
function resolveStellarBin(): string {
  if (process.env.STELLAR_CLI_PATH) {
    return process.env.STELLAR_CLI_PATH
  }
  // cargo installs to ~/.cargo/bin on all platforms
  const cargoBin = path.join(os.homedir(), '.cargo', 'bin', 'stellar' + (process.platform === 'win32' ? '.exe' : ''))
  return cargoBin
}

const STELLAR_BIN    = resolveStellarBin()
const NETWORK        = (process.env.STELLAR_NETWORK ?? 'testnet').toLowerCase()
const DEPLOYER       = process.env.DEPLOYER_IDENTITY ?? 'deployer'

export async function deployEscrowContract(): Promise<string> {
  const fallback = process.env.ESCROW_CONTRACT_ID ?? ''

  console.log('[soroban] deploying with:', STELLAR_BIN, '| network:', NETWORK, '| wasm exists:', require('fs').existsSync(WASM_PATH))

  try {
    const result = spawnSync(
      STELLAR_BIN,
      ['contract', 'deploy', '--source', DEPLOYER, '--network', NETWORK, '--wasm', WASM_PATH],
      { encoding: 'utf-8', timeout: 90000 },
    )

    console.log('[soroban] spawn status:', result.status, '| error:', result.error?.message ?? 'none')
    console.log('[soroban] stdout:', (result.stdout ?? '').slice(0, 200))
    console.log('[soroban] stderr:', (result.stderr ?? '').slice(0, 200))

    if (result.error) {
      throw result.error
    }

    // CLI writes progress + contract ID to stderr on Windows
    const output = ((result.stdout ?? '') + (result.stderr ?? '')).trim()

    // Extract last C... contract ID from anywhere in the output
    const matches = output.match(/C[A-Z2-7]{55}/g)
    const contractId = matches ? matches[matches.length - 1] : ''

    if (/^C[A-Z2-7]{55}$/.test(contractId)) {
      console.log('[soroban] deployed fresh contract:', contractId)
      return contractId
    }

    // If status is 0 or 1 but no contract ID found, log full output for debugging
    console.warn('[soroban] no contract ID found in output:\n', output.slice(0, 400))
    return fallback
  } catch (err) {
    console.error('[soroban] deploy error:', (err as Error).message?.slice(0, 200))
    return fallback
  }
}
