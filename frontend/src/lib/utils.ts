import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Merge Tailwind classes safely (shadcn/ui convention). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Format XLM amount to a human-readable string. */
export function formatXLM(amount: string | number, decimals = 7): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount
  if (isNaN(num)) return '0 XLM'
  return `${num.toFixed(decimals).replace(/\.?0+$/, '')} XLM`
}

/** Format USD amount. */
export function formatUSD(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount)
}

/** Shorten a Stellar public key for display. */
export function shortenAddress(address: string, chars = 4): string {
  if (!address) return ''
  return `${address.slice(0, chars + 1)}...${address.slice(-chars)}`
}

/** Convert stroops (1/10,000,000 XLM) to XLM. */
export function stroopsToXLM(stroops: string | number): number {
  const s = typeof stroops === 'string' ? parseInt(stroops, 10) : stroops
  return s / 10_000_000
}

/** Convert XLM to stroops. */
export function xlmToStroops(xlm: number): string {
  return Math.round(xlm * 10_000_000).toString()
}

/** Get escrow status colour classes. */
export function getStatusClass(status: string): string {
  const map: Record<string, string> = {
    FUNDED: 'badge-funded',
    PENDING: 'badge-pending',
    DISPUTED: 'badge-disputed',
    RELEASED: 'badge-released',
    CANCELLED: 'badge-cancelled',
    COMPLETED: 'badge-released',
  }
  return map[status?.toUpperCase()] ?? 'badge-pending'
}

/** Format relative time (e.g. "2 days ago"). */
export function formatRelativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffSecs = Math.floor(diffMs / 1000)
  const diffMins = Math.floor(diffSecs / 60)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSecs < 60) return 'just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 30) return `${diffDays}d ago`
  return d.toLocaleDateString()
}

/** Capitalise first letter. */
export function capitalize(s: string): string {
  if (!s) return ''
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
}
