/** Validate a Stellar public key (G... 56 chars). */
export function isValidPublicKey(key: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(key)
}

/** Convert stroops to XLM. */
export function stroopsToXlm(stroops: string | number): number {
  const s = typeof stroops === 'string' ? parseInt(stroops, 10) : stroops
  return s / 10_000_000
}

/** Convert XLM to stroops. */
export function xlmToStroops(xlm: number): string {
  return Math.round(xlm * 10_000_000).toString()
}
