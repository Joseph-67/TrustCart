import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, ShieldCheck, Search, SlidersHorizontal, ChevronRight } from 'lucide-react'
import { useEscrows } from '@/hooks/useEscrows'
import { cn, formatRelativeTime, getStatusClass, formatXLM } from '@/lib/utils'
import type { Escrow, EscrowCategory, EscrowStatus } from '@/types/escrow'

const STATUS_FILTERS: { label: string; value: EscrowStatus | '' }[] = [
  { label: 'All',        value: '' },
  { label: 'Pending',    value: 'PENDING' },
  { label: 'Funded',     value: 'FUNDED' },
  { label: 'Disputed',   value: 'DISPUTED' },
  { label: 'Released',   value: 'RELEASED' },
  { label: 'Cancelled',  value: 'CANCELLED' },
]

const CATEGORY_FILTERS: { label: string; value: EscrowCategory | '' }[] = [
  { label: 'All',         value: '' },
  { label: 'Marketplace', value: 'MARKETPLACE' },
  { label: 'Freelance',   value: 'FREELANCE' },
  { label: 'Service',     value: 'SERVICE' },
]

export default function EscrowListPage() {
  const [statusFilter, setStatusFilter]     = useState<EscrowStatus | ''>('')
  const [categoryFilter, setCategoryFilter] = useState<EscrowCategory | ''>('')
  const [search, setSearch]                 = useState('')

  const { data: escrows = [], isLoading } = useEscrows({
    status:   statusFilter   || undefined,
    category: categoryFilter || undefined,
  })

  const filtered = search.trim()
    ? escrows.filter((e: Escrow) =>
        e.title.toLowerCase().includes(search.toLowerCase()) ||
        e.initiator.fullName.toLowerCase().includes(search.toLowerCase()) ||
        e.counterparty.fullName.toLowerCase().includes(search.toLowerCase()),
      )
    : escrows

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Escrow Contracts</h1>
          <p className="mt-1 text-sm text-gray-500">
            {isLoading ? 'Loading…' : `${filtered.length} contract${filtered.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <Link to="/escrow/new" className="btn bg-violet-500 text-white hover:bg-violet-600">
          <Plus className="mr-2 h-4 w-4" /> New Escrow
        </Link>
      </div>

      {/* Filters row */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search escrows…"
            className="form-input pl-9"
          />
        </div>

        {/* Status filter */}
        <div className="flex items-center gap-1 overflow-x-auto">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-gray-400" />
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value as EscrowStatus | '')}
              className={cn(
                'whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors',
                statusFilter === f.value
                  ? 'bg-violet-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-400 dark:hover:bg-gray-600',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Category filter */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {CATEGORY_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setCategoryFilter(f.value as EscrowCategory | '')}
              className={cn(
                'whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors',
                categoryFilter === f.value
                  ? 'bg-gray-800 text-white dark:bg-gray-100 dark:text-gray-900'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-400 dark:hover:bg-gray-600',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table / cards */}
      {isLoading ? (
        <SkeletonList />
      ) : filtered.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="card overflow-hidden p-0">
          {/* Desktop table header */}
          <div className="hidden grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 border-b border-gray-100 px-5 py-3 text-xs font-medium uppercase tracking-wide text-gray-400 dark:border-gray-700 sm:grid">
            <span>Title</span>
            <span>Status</span>
            <span>Amount</span>
            <span>Created</span>
            <span />
          </div>

          {filtered.map((escrow, i) => (
            <EscrowRow
              key={escrow.id}
              escrow={escrow}
              last={i === filtered.length - 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Row component ─────────────────────────────────────────────────────────────
function EscrowRow({ escrow, last }: { escrow: Escrow; last: boolean }) {
  return (
    <Link
      to={`/escrow/${escrow.id}`}
      className={cn(
        'flex flex-col gap-2 px-5 py-4 transition hover:bg-gray-50 dark:hover:bg-gray-700/40 sm:grid sm:grid-cols-[2fr_1fr_1fr_1fr_auto] sm:items-center sm:gap-4',
        !last && 'border-b border-gray-100 dark:border-gray-700',
      )}
    >
      {/* Title + category */}
      <div>
        <p className="font-medium text-gray-800 dark:text-gray-100">{escrow.title}</p>
        <p className="mt-0.5 text-xs text-gray-400">{escrow.category}</p>
      </div>

      {/* Status badge */}
      <span className={getStatusClass(escrow.status)}>{escrow.status}</span>

      {/* Amount */}
      <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
        {formatXLM(escrow.amount)}
      </span>

      {/* Date */}
      <span className="text-xs text-gray-400">{formatRelativeTime(escrow.createdAt)}</span>

      {/* Arrow */}
      <ChevronRight className="hidden h-4 w-4 text-gray-400 sm:block" />
    </Link>
  )
}

function EmptyState() {
  return (
    <div className="card flex flex-col items-center justify-center py-16 text-center">
      <ShieldCheck className="mb-3 h-14 w-14 text-gray-300 dark:text-gray-600" />
      <p className="font-medium text-gray-500 dark:text-gray-400">No escrows found</p>
      <p className="mt-1 text-sm text-gray-400">Create your first contract to protect a transaction.</p>
      <Link to="/escrow/new" className="btn mt-4 bg-violet-500 text-white hover:bg-violet-600">
        <Plus className="mr-2 h-4 w-4" /> Create First Escrow
      </Link>
    </div>
  )
}

function SkeletonList() {
  return (
    <div className="card overflow-hidden p-0">
      {[1, 2, 3].map((i) => (
        <div key={i} className="grid grid-cols-[2fr_1fr_1fr_1fr] gap-4 border-b border-gray-100 px-5 py-4 last:border-0 dark:border-gray-700">
          {[80, 60, 50, 40].map((w, j) => (
            <div key={j} className="h-4 animate-pulse rounded bg-gray-100 dark:bg-gray-700" style={{ width: `${w}%` }} />
          ))}
        </div>
      ))}
    </div>
  )
}
