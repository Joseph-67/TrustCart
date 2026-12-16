/**
 * Stellar/Soroban integration helpers.
 * Uses @stellar/stellar-sdk and @creit.tech/stellar-wallets-kit v2.
 *
 * In v2, StellarWalletsKit uses STATIC methods — there is no instance to create.
 * Call StellarWalletsKit.init() once, then use static methods directly.
 */
import { StellarWalletsKit, Networks } from '@creit.tech/stellar-wallets-kit'
import { XBULL_ID, xBullModule } from '@creit.tech/stellar-wallets-kit/modules/xbull'

export { StellarWalletsKit, Networks, XBULL_ID, xBullModule }

export const STELLAR_NETWORK = import.meta.env.VITE_STELLAR_NETWORK ?? 'TESTNET'
export const HORIZON_URL =
  import.meta.env.VITE_HORIZON_URL ?? 'https://horizon-testnet.stellar.org'
export const SOROBAN_RPC_URL =
  import.meta.env.VITE_SOROBAN_RPC_URL ?? 'https://soroban-testnet.stellar.org'
export const ESCROW_CONTRACT_ID = import.meta.env.VITE_ESCROW_CONTRACT_ID ?? ''

/** Initialise the kit with available modules. Call once at app start. */
export function initWalletsKit(): void {
  StellarWalletsKit.init({
    network: STELLAR_NETWORK === 'MAINNET' ? Networks.PUBLIC : Networks.TESTNET,
    selectedWalletId: XBULL_ID,
    modules: [new xBullModule()],
  })
}

/** Validate a Stellar public key (G... 56 chars). */
export function isValidPublicKey(key: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(key)
}

/** Derive the Testnet Friendbot URL for account funding. */
export function friendbotUrl(publicKey: string): string {
  return `https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`
}

/** Shorten a Stellar public key for display. */
export function shortenAddress(address: string, chars = 4): string {
  if (!address) return ''
  return `${address.slice(0, chars + 1)}...${address.slice(-chars)}`
}
