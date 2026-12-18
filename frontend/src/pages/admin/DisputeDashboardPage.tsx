import { useState } from 'react'
import { Flag, Loader2, CheckCircle2, RotateCcw, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { useStellar } from '@/contexts/StellarContext'
import { useAuth } from '@/contexts/AuthContext'
import { resolveRelease, resolveRefund } from '@/lib/soroban'
import { cn, formatRelativeTime, formatXLM } from '@/lib/utils'
import type { Escrow } from '@/types/escrow'

export default function DisputeDashboardPage() {
  const { user }     = useAuth()
  const { publicKey } = useStellar()
  const qc           = useQueryClient()
  const [actionId, setActionId] = useState<string | null>(null)

  const isAdmin = user?.roles.includes('ADMIN')

  // The contract's stored resolver key — must match the wallet currently connected
  const EXPECTED_RESOLVER = import.meta.env.VITE_RESOLVER_PUBLIC_KEY ?? ''
  const resolverMismatch  = publicKey && EXPECTED_RESOLVER && publicKey !== EXPECTED_RESOLVER

  const { data: disputed = [], isLoading } = useQuery({
    queryKey: ['admin', 'disputes'],
    queryFn: async () => {
      const { data } = await api.get<{ escrows: Escrow[] }>('/escrow?status=DISPUTED')
      return data.escrows
    },    enabled: isAdmin,
    refetchInterval: 30_000,
  })

  const resolve = useMutation({
    mutationFn: async ({ escrowId, decision }: { escrowId: string; decision: 'RELEASE' | 'REFUND' }) => {
      if (!publicKey) throw new Error('Connect your Stellar wallet')
      const escrow = disputed.find((e: Escrow) => e.id === escrowId)
      if (!escrow?.contractId) throw new Error('Contract not deployed')

      const txHash = decision === 'RELEASE'
        ? await resolveRelease({ contractId: escrow.contractId, resolverPublicKey: publicKey })
        : await resolveRefund({ contractId: escrow.contractId, resolverPublicKey: publicKey })

      const nextStatus = decision === 'RELEASE' ? 'RELEASED' : 'REFUNDED'
      await api.patch(`/escrow/${escrowId}/status`, { status: nextStatus, txHash })
      return { escrowId, decision, txHash }
    },
    onSuccess: ({ escrowId, decision }: { escrowId: string; decision: string; txHash: string }) => {
      qc.invalidateQueries({ queryKey: ['admin', 'disputes'] })
      toast.success(
        decision === 'RELEASE' ? 'Funds released to seller' : 'Funds refunded to buyer',
        { description: `Escrow ${escrowId.slice(0, 8)}… resolved` },
      )
      setActionId(null)
    },
    onError: (err: Error) => {
      toast.error('Resolution failed', { description: err.message })
      setActionId(null)
    },
  })

  if (!isAdmin) {
    return (
      <div className="card flex flex-col items-center py-16 text-center">
        <AlertTriangle className="mb-3 h-12 w-12 text-red-400" />
        <p className="font-semibold text-gray-700 dark:text-gray-300">Access denied</p>
        <p className="mt-1 text-sm text-gray-400">Admin role required.</p>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Dispute Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            {isLoading ? 'Loading…' : `${disputed.length} open dispute${disputed.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
          <Flag className="h-5 w-5 text-red-500" />
        </div>
      </div>

      {!publicKey && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400">
          ⚠️ Connect your resolver wallet to sign resolution transactions.
        </div>
      )}

      {resolverMismatch && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          ⚠️ Wrong wallet connected. Resolution requires the designated resolver wallet
          <span className="ml-1 font-mono text-xs">({EXPECTED_RESOLVER.slice(0, 10)}…)</span>.
          Please switch to that wallet in the Wallets Kit.
        </div>
      )}

      {isLoading ? (
        <SkeletonCards />
      ) : disputed.length === 0 ? (
        <div className="card flex flex-col items-center py-16 text-center">
          <CheckCircle2 className="mb-3 h-14 w-14 text-emerald-400" />
          <p className="font-medium text-gray-500">No open disputes</p>
          <p className="mt-1 text-sm text-gray-400">All clear — no cases need resolution.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {disputed.map((escrow: Escrow) => (
            <DisputeCard
              key={escrow.id}
              escrow={escrow}
              isActioning={actionId === escrow.id}
              resolverBlocked={!publicKey || !!resolverMismatch}
              onResolve={(decision) => {
                setActionId(escrow.id)
                resolve.mutate({ escrowId: escrow.id, decision })
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── DisputeCard ───────────────────────────────────────────────────────────────
function DisputeCard({
  escrow,
  isActioning,
  resolverBlocked,
  onResolve,
}: {
  escrow: Escrow
  isActioning: boolean
  resolverBlocked: boolean
  onResolve: (d: 'RELEASE' | 'REFUND') => void
}) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="card border-l-4 border-red-500">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-red-500" />
            <p className="font-semibold text-gray-800 dark:text-gray-100">{escrow.title}</p>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {escrow.category} · {formatXLM(escrow.amount)} · Disputed {formatRelativeTime(escrow.updatedAt)}
          </p>
        </div>

        {/* Resolution buttons */}
        <div className="flex gap-2 sm:shrink-0">
          <button
            onClick={() => onResolve('RELEASE')}
            disabled={isActioning || resolverBlocked}
            className="btn bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-60 text-xs py-1.5 px-3"
          >
            {isActioning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            <span className="ml-1.5">Release to Seller</span>
          </button>
          <button
            onClick={() => onResolve('REFUND')}
            disabled={isActioning || resolverBlocked}
            className="btn bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-60 text-xs py-1.5 px-3"
          >
            {isActioning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
            <span className="ml-1.5">Refund Buyer</span>
          </button>
        </div>
      </div>

      {/* Parties */}
      <button
        className="mt-3 text-xs text-violet-500 hover:text-violet-600"
        onClick={() => setExpanded((e) => !e)}
      >
        {expanded ? 'Hide details ▲' : 'Show details ▼'}
      </button>

      {expanded && (
        <div className="mt-3 space-y-2 rounded-xl bg-gray-50 p-3 dark:bg-gray-700/40">
          <Detail label="Initiator" value={`${escrow.initiator.fullName} (${escrow.initiator.role})`} />
          <Detail label="Counterparty" value={`${escrow.counterparty.fullName} (${escrow.counterparty.role})`} />
          {escrow.description && <Detail label="Description" value={escrow.description} />}
          {escrow.contractId && <Detail label="Contract" value={escrow.contractId} mono />}
        </div>
      )}
    </div>
  )
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start gap-3 text-xs">
      <span className="w-24 shrink-0 text-gray-400">{label}</span>
      <span className={cn('text-gray-700 dark:text-gray-300 break-all', mono && 'font-mono')}>{value}</span>
    </div>
  )
}

function SkeletonCards() {
  return (
    <div className="space-y-4">
      {[1, 2].map((i) => (
        <div key={i} className="card">
          <div className="mb-2 h-5 w-1/2 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
        </div>
      ))}
    </div>
  )
}
