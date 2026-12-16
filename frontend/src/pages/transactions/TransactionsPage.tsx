import { useState } from 'react'
import { ExternalLink, ArrowLeftRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useTransactions, useStellarAccount } from '@/hooks/useTransactions'
import { useStellar } from '@/contexts/StellarContext'
import { cn, formatRelativeTime, shortenAddress } from '@/lib/utils'
import type { EscrowTransaction } from '@/types/transaction'

const TYPE_COLOR: Record<string, string> = {
  FUND:               'badge-funded',
  RELEASE:            'badge-released',
  REFUND:             'badge-pending',
  DISPUTE:            'badge-disputed',
  MILESTONE_RELEASE:  'badge-released',
}

export default function TransactionsPage() {
  const [page, setPage] = useState(1)
  const { publicKey } = useStellar()
  const { data, isLoading } = useTransactions(page)
  const { data: account } = useStellarAccount(publicKey)

  const txs       = data?.transactions ?? []
  const pagination = data?.pagination

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Transactions</h1>
          <p className="mt-1 text-sm text-gray-500">On-chain escrow transactions from the Stellar Testnet.</p>
        </div>

        {/* Wallet balance chip */}
        {account && (
          <div className="hidden sm:flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 dark:border-violet-800 dark:bg-violet-900/20">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <div>
              <p className="text-xs text-gray-500">Wallet Balance</p>
              <p className="text-sm font-bold text-violet-700 dark:text-violet-400">
                {parseFloat(account.xlmBalance).toFixed(2)} XLM
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <SkeletonTable />
      ) : txs.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="card overflow-hidden p-0">
          {/* Header */}
          <div className="hidden grid-cols-[1fr_1fr_1fr_1fr_auto] gap-4 border-b border-gray-100 px-5 py-3 text-xs font-medium uppercase tracking-wide text-gray-400 dark:border-gray-700 sm:grid">
            <span>Escrow</span>
            <span>Type</span>
            <span>Amount</span>
            <span>Date</span>
            <span>Tx</span>
          </div>

          {txs.map((tx: EscrowTransaction, i: number) => (
            <TxRow key={tx.id} tx={tx} last={i === txs.length - 1} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="btn border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={page === pagination.totalPages}
              className="btn border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function TxRow({ tx, last }: { tx: EscrowTransaction; last: boolean }) {
  return (
    <div className={cn(
      'flex flex-col gap-2 px-5 py-4 sm:grid sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-center sm:gap-4',
      !last && 'border-b border-gray-100 dark:border-gray-700',
    )}>
      {/* Escrow title */}
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-gray-100">
          {tx.escrow?.title ?? '—'}
        </p>
        <p className="text-xs text-gray-400">{tx.escrow?.category}</p>
      </div>

      {/* Type badge */}
      <span className={TYPE_COLOR[tx.type] ?? 'badge-pending'}>{tx.type.replace('_', ' ')}</span>

      {/* Amount */}
      <div>
        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
          {tx.amount} {tx.currency}
        </p>
        <p className="text-xs text-gray-400 font-mono">
          {shortenAddress(tx.fromAddress, 4)} → {shortenAddress(tx.toAddress, 4)}
        </p>
      </div>

      {/* Date */}
      <span className="text-xs text-gray-400">{formatRelativeTime(tx.createdAt)}</span>

      {/* Horizon link */}
      <a
        href={`https://stellar.expert/explorer/testnet/tx/${tx.txHash}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs text-violet-500 hover:text-violet-600"
        title={tx.txHash}
      >
        <ExternalLink className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{tx.txHash.slice(0, 8)}…</span>
      </a>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="card flex flex-col items-center py-16 text-center">
      <ArrowLeftRight className="mb-3 h-14 w-14 text-gray-300 dark:text-gray-600" />
      <p className="font-medium text-gray-500">No transactions yet</p>
      <p className="mt-1 text-sm text-gray-400">Fund an escrow to see on-chain transactions here.</p>
    </div>
  )
}

function SkeletonTable() {
  return (
    <div className="card overflow-hidden p-0">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_1fr_1fr] gap-4 border-b border-gray-100 px-5 py-4 last:border-0 dark:border-gray-700">
          {[70, 50, 60, 40].map((w, j) => (
            <div key={j} className="h-4 animate-pulse rounded bg-gray-100 dark:bg-gray-700" style={{ width: `${w}%` }} />
          ))}
        </div>
      ))}
    </div>
  )
}
