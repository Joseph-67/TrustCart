/**
 * Stellar/Soroban integration helpers.
 * Uses @stellar/stellar-sdk and @creit.tech/stellar-wallets-kit v2.
 *
 * StellarWalletsKit v2 uses ALL STATIC METHODS — never instantiate it.
 * Call initWalletsKit() once at app start (StellarProvider useEffect),
 * then call StellarWalletsKit.authModal() etc. directly.
 */
import { StellarWalletsKit, Networks } from '@creit.tech/stellar-wallets-kit'
import { XBULL_ID, xBullModule }   from '@creit.tech/stellar-wallets-kit/modules/xbull'
import { FreighterModule }          from '@creit.tech/stellar-wallets-kit/modules/varial'
import { LobstrModule }             from '@creit.tech/stellar-wallets-kit/modules/lobstr'
import { RabetModule }              from '@creit.tech/stellar-wallets-kit/modules/rabet'

export { StellarWalletsKit, Networks, XBULL_ID }

export const STELLAR_NETWORK   = import.meta.env.VITE_STELLAR_NETWORK   ?? 'TESTNET'
export const HORIZON_URL       = import.meta.env.VITE_HORIZON_URL       ?? 'https://horizon-testnet.stellar.org'
export const SOROBAN_RPC_URL   = import.meta.env.VITE_SOROBAN_RPC_URL   ?? 'https://soroban-testnet.stellar.org'
export const ESCROW_CONTRACT_ID = import.meta.env.VITE_ESCROW_CONTRACT_ID ?? ''

/**
 * Initialise the kit with all supported browser-wallet modules.
 * Freighter and LOBSTR are the most widely installed Stellar wallets.
 * xBull and Rabet are also included for broader coverage.
 *
 * The authModal UI will show only wallets whose browser extension is
 * actually installed — uninstalled ones are listed as "Install".
 */
export function initWalletsKit(): void {
  // Restore whichever wallet the user last connected with (persisted by the kit)
  const savedWalletId =
    localStorage.getItem('@StellarWalletsKit/selectedModuleId') ?? XBULL_ID

  StellarWalletsKit.init({
    network: STELLAR_NETWORK === 'MAINNET' ? Networks.PUBLIC : Networks.TESTNET,
    selectedWalletId: savedWalletId,
    modules: [
      new FreighterModule(), // Varial/Freighter — most common
      new LobstrModule(),    // LOBSTR extension
      new xBullModule(),     // xBull
      new RabetModule(),     // Rabet
    ],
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
