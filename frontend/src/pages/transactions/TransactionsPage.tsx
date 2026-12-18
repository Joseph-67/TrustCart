import { useState } from 'react'
import { ExternalLink, ArrowLeftRight, ChevronLeft, ChevronRight, Wallet } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useTransactions, useStellarAccount } from '@/hooks/useTransactions'
import { useStellar } from '@/contexts/StellarContext'
import { cn, formatRelativeTime, shortenAddress } from '@/lib/utils'
import api from '@/lib/api'
import type { EscrowTransaction } from '@/types/transaction'

const TYPE_COLOR: Record<string, string> = {
  FUND:              'badge-funded',
  RELEASE:           'badge-released',
  REFUND:            'badge-pending',
  DISPUTE:           'badge-disputed',
  MILESTONE_RELEASE: 'badge-released',
}

type Tab = 'escrow' | 'horizon'

export default function TransactionsPage() {
  const [page, setPage] = useState(1)
  const [tab, setTab]   = useState<Tab>('escrow')
  const { publicKey }   = useStellar()

  const { data, isLoading }   = useTransactions(page)
  const { data: account }     = useStellarAccount(publicKey)

  // Live Stellar transactions for the connected wallet
  const { data: horizonTxs = [], isLoading: horizonLoading } = useQuery({
    queryKey: ['horizon', 'txs', publicKey],
    queryFn: async () => {
      const { data } = await api.get<{ transactions: any[] }>(
        `/stellar/transactions/${publicKey}?limit=20`,
      )
      return data.transactions
    },
    enabled: !!publicKey && tab === 'horizon',
    staleTime: 30_000,
    retry: false,
  })

  const txs        = data?.transactions ?? []
  const pagination = data?.pagination

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Transactions</h1>
          <p className="mt-1 text-sm text-gray-500">
            On-chain escrow activity from the Stellar Testnet.
          </p>
        </div>

        {/* Wallet balance chip */}
        {account && (
          <div className="hidden items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 sm:flex dark:border-violet-800 dark:bg-violet-900/20">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <div>
              <p className="text-xs text-gray-500">Wallet Balance</p>
              <p className="text-sm font-bold text-violet-700 dark:text-violet-400">
                {parseFloat(account.xlmBalance).toFixed(2)} XLM
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="mb-5 flex gap-1 rounded-lg bg-gray-100 p-1 dark:bg-gray-700 w-fit">
        <TabBtn label="Escrow Transactions" active={tab === 'escrow'} onClick={() => setTab('escrow')} />
        <TabBtn
          label="Wallet History"
          active={tab === 'horizon'}
          onClick={() => setTab('horizon')}
          disabled={!publicKey}
          title={!publicKey ? 'Connect your wallet to view history' : undefined}
        />
      </div>

      {/* ── Escrow Transactions tab ── */}
      {tab === 'escrow' && (
        <>
          {isLoading ? (
            <SkeletonTable />
          ) : txs.length === 0 ? (
            <EmptyState
              message="No escrow transactions yet"
              sub="Fund an escrow to see on-chain activity here."
            />
          ) : (
            <div className="card overflow-hidden p-0">
              <div className="hidden grid-cols-[1fr_1fr_1fr_1fr_auto] gap-4 border-b border-gray-100 px-5 py-3 text-xs font-medium uppercase tracking-wide text-gray-400 dark:border-gray-700 sm:grid">
                <span>Escrow</span><span>Type</span><span>Amount</span><span>Date</span><span>Tx</span>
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
                <PagBtn onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} icon={<ChevronLeft className="h-4 w-4" />} />
                <PagBtn onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))} disabled={page === pagination.totalPages} icon={<ChevronRight className="h-4 w-4" />} />
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Wallet History tab (live Horizon) ── */}
      {tab === 'horizon' && (
        <>
          {!publicKey ? (
            <div className="card flex flex-col items-center py-12 text-center">
              <Wallet className="mb-3 h-12 w-12 text-gray-300 dark:text-gray-600" />
              <p className="font-medium text-gray-500">No wallet connected</p>
              <p className="mt-1 text-sm text-gray-400">Connect your Stellar wallet to view live transaction history.</p>
            </div>
          ) : horizonLoading ? (
            <SkeletonTable />
          ) : horizonTxs.length === 0 ? (
            <EmptyState message="No transactions found" sub="Your Testnet wallet has no history yet." />
          ) : (
            <div className="card overflow-hidden p-0">
              <div className="hidden grid-cols-[2fr_1fr_1fr_auto] gap-4 border-b border-gray-100 px-5 py-3 text-xs font-medium uppercase tracking-wide text-gray-400 dark:border-gray-700 sm:grid">
                <span>Transaction Hash</span><span>Operations</span><span>Date</span><span>Explorer</span>
              </div>
              {horizonTxs.map((tx: any, i: number) => (
                <HorizonRow key={tx.id} tx={tx} last={i === horizonTxs.length - 1} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Escrow transaction row ────────────────────────────────────────────────────
function TxRow({ tx, last }: { tx: EscrowTransaction; last: boolean }) {
  return (
    <div className={cn(
      'flex flex-col gap-2 px-5 py-4 sm:grid sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-center sm:gap-4',
      !last && 'border-b border-gray-100 dark:border-gray-700',
    )}>
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{tx.escrow?.title ?? '—'}</p>
        <p className="text-xs text-gray-400">{tx.escrow?.category}</p>
      </div>
      <span className={cn(TYPE_COLOR[tx.type] ?? 'badge-pending')}>
        {tx.type.replace('_', ' ')}
      </span>
      <div>
        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
          {tx.amount} {tx.currency}
        </p>
        <p className="font-mono text-xs text-gray-400">
          {shortenAddress(tx.fromAddress, 4)} → {shortenAddress(tx.toAddress, 4)}
        </p>
      </div>
      <span className="text-xs text-gray-400">{formatRelativeTime(tx.createdAt)}</span>
      <a
        href={`https://stellar.expert/explorer/testnet/tx/${tx.txHash}`}
        target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs text-violet-500 hover:text-violet-600"
        title={tx.txHash}
      >
        <ExternalLink className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{tx.txHash.slice(0, 8)}…</span>
      </a>
    </div>
  )
}

// ── Horizon raw transaction row ───────────────────────────────────────────────
function HorizonRow({ tx, last }: { tx: any; last: boolean }) {
  const date = tx.created_at ? formatRelativeTime(new Date(tx.created_at)) : '—'
  const hash = (tx.hash ?? tx.id ?? '').toString()
  const opsCount = tx.operation_count ?? '?'
  const successful = tx.successful !== false

  return (
    <div className={cn(
      'flex flex-col gap-2 px-5 py-4 sm:grid sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-center sm:gap-4',
      !last && 'border-b border-gray-100 dark:border-gray-700',
    )}>
      {/* Hash */}
      <div className="flex items-center gap-2">
        <span className={cn(
          'h-2 w-2 shrink-0 rounded-full',
          successful ? 'bg-emerald-500' : 'bg-red-500',
        )} title={successful ? 'Success' : 'Failed'} />
        <span className="font-mono text-xs text-gray-700 dark:text-gray-300 truncate">
          {hash.slice(0, 24)}…
        </span>
      </div>
      {/* Ops count */}
      <span className="text-sm text-gray-600 dark:text-gray-400">{opsCount} op{opsCount !== 1 ? 's' : ''}</span>
      {/* Date */}
      <span className="text-xs text-gray-400">{date}</span>
      {/* Explorer link */}
      <a
        href={`https://stellar.expert/explorer/testnet/tx/${hash}`}
        target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs text-violet-500 hover:text-violet-600"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">View</span>
      </a>
    </div>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function TabBtn({ label, active, onClick, disabled, title }: {
  label: string; active: boolean; onClick: () => void; disabled?: boolean; title?: string
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(
        'rounded-md px-4 py-1.5 text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed',
        active
          ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-600 dark:text-gray-100'
          : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200',
      )}
    >
      {label}
    </button>
  )
}

function PagBtn({ onClick, disabled, icon }: { onClick: () => void; disabled: boolean; icon: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="btn border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
    >
      {icon}
    </button>
  )
}

function EmptyState({ message, sub }: { message: string; sub: string }) {
  return (
    <div className="card flex flex-col items-center py-16 text-center">
      <ArrowLeftRight className="mb-3 h-14 w-14 text-gray-300 dark:text-gray-600" />
      <p className="font-medium text-gray-500">{message}</p>
      <p className="mt-1 text-sm text-gray-400">{sub}</p>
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
