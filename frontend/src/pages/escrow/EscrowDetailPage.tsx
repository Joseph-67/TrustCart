import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft, Loader2, ShieldCheck, ExternalLink, AlertTriangle,
  CheckCircle2, Clock, XCircle, Zap, Flag,
} from 'lucide-react'
import { toast } from 'sonner'
import { useEscrow, useUpdateEscrowStatus } from '@/hooks/useEscrows'
import { useStellar } from '@/contexts/StellarContext'
import { useAuth } from '@/contexts/AuthContext'
import { fundEscrow, releaseEscrow, cancelEscrow } from '@/lib/soroban'
import { cn, formatRelativeTime, getStatusClass, shortenAddress, formatXLM } from '@/lib/utils'
import api from '@/lib/api'
import DisputeModal from '@/components/escrow/DisputeModal'
import { EscrowEvent, Milestone } from '@/types/escrow'
import MilestoneActions from '@/components/escrow/MilestoneActions'

// ── Status timeline config ──────────────────────────────────────────────────
const TIMELINE = [
  { status: 'PENDING',    label: 'Created',   icon: Clock },
  { status: 'FUNDED',     label: 'Funded',    icon: Zap },
  { status: 'IN_PROGRESS', label: 'In Progress', icon: ShieldCheck },
  { status: 'RELEASED',   label: 'Released',  icon: CheckCircle2 },
]
const STATUS_ORDER = ['PENDING', 'FUNDED', 'IN_PROGRESS', 'RELEASED', 'COMPLETED']

export default function EscrowDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: escrow, isLoading, error } = useEscrow(id)
  const { mutateAsync: updateStatus } = useUpdateEscrowStatus(id ?? '')
  const { publicKey } = useStellar()
  const { user } = useAuth()
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [disputeOpen, setDisputeOpen] = useState(false)

  if (isLoading) return <PageLoader />
  if (error || !escrow) return <PageError message={(error as Error)?.message} />

  const isInitiator    = escrow.initiator.userId === user?.id
  const isCounterparty = escrow.counterparty.userId === user?.id
  // The "payer" role — whoever initiated the escrow — can Release/Dispute/Cancel.
  // This covers BUYER (Marketplace), CLIENT (Freelance/Service) equally.
  const isBuyer        = isInitiator
  const myKey          = publicKey ?? ''
  const statusIdx      = STATUS_ORDER.indexOf(escrow.status)
  const isFinal        = ['RELEASED', 'CANCELLED', 'REFUNDED', 'COMPLETED'].includes(escrow.status)

  // ── Action handlers ────────────────────────────────────────────────────────
  const handle = async (
    action: string,
    fn: () => Promise<string>,
    nextStatus: string,
  ) => {
    if (!myKey) {
      toast.error('Connect your Stellar wallet first')
      return
    }
    if (!escrow.contractId && action !== 'CANCEL') {
      toast.error('Fund the escrow first to initialize the contract')
      return
    }
    setActionLoading(action)
    try {
      const txHash = await fn()
      await updateStatus({ status: nextStatus, txHash })
      toast.success(`Escrow ${nextStatus.toLowerCase()}`, {
        description: `Tx: ${txHash.slice(0, 12)}…`,
      })
    } catch (err) {
      toast.error(`Action failed`, {
        description: err instanceof Error ? err.message : 'Unknown error',
      })
    } finally {
      setActionLoading(null)
    }
  }

  const RESOLVER_KEY = import.meta.env.VITE_RESOLVER_PUBLIC_KEY ?? 'GCWXPCK7JPAIPBQQHDYLSYSF27UIJQNJCNC6W2CEN4PUNUAK7JBZ7W3R'

  const onFund = () => {
    const sellerKey = escrow.counterparty.stellarPublicKey
    if (!sellerKey || !/^G[A-Z2-7]{55}$/.test(sellerKey)) {
      toast.error('Counterparty has no Stellar wallet linked', {
        description: `Ask ${escrow.counterparty.fullName} to connect their wallet in Settings → Wallet first.`,
      })
      return
    }
    if (!myKey) { toast.error('Connect your Stellar wallet first'); return }

    setActionLoading('FUND')
    fundEscrow({
      escrowDbId: escrow.id,
      buyerPublicKey: myKey,
      sellerPublicKey: sellerKey,
      resolverPublicKey: RESOLVER_KEY,
      amount: escrow.amount,
    })
      .then(async ({ contractId, txHash }) => {
        // 1. Stamp the new contract ID on the DB record
        await api.patch(`/escrow/${escrow.id}/contract`, { contractId })
        // 2. Mark status as FUNDED with the tx hash
        await updateStatus({ status: 'FUNDED', txHash })
        toast.success('Escrow funded', { description: `Contract: ${contractId.slice(0, 12)}…` })
      })
      .catch((err: Error) => {
        toast.error('Fund failed', { description: err.message })
      })
      .finally(() => setActionLoading(null))
  }

  const onRelease = () =>
    handle('RELEASE', () => releaseEscrow({ contractId: escrow.contractId!, buyerPublicKey: myKey }), 'RELEASED')

  const onCancel = () =>
    handle('CANCEL', () => cancelEscrow({ contractId: escrow.contractId!, buyerPublicKey: myKey }), 'CANCELLED')

  return (
    <div className="mx-auto max-w-3xl">
      {/* Back + header */}
      <Link to="/escrow" className="mb-6 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
        <ArrowLeft className="h-4 w-4" /> Back to Escrows
      </Link>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">{escrow.title}</h1>
            <span className={getStatusClass(escrow.status)}>{escrow.status}</span>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            {escrow.category} · Created {formatRelativeTime(escrow.createdAt)}
          </p>
        </div>
        {/* Horizon link */}
        {escrow.txHash && (
          <a
            href={`https://stellar.expert/explorer/testnet/tx/${escrow.txHash}`}
            target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-700"
          >
            <ExternalLink className="h-3.5 w-3.5" /> View on Explorer
          </a>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Left col — main info */}
        <div className="space-y-5 lg:col-span-2">
          {/* Status timeline */}
          {!['CANCELLED', 'DISPUTED', 'REFUNDED'].includes(escrow.status) && (
            <div className="card">
              <h2 className="mb-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Progress</h2>
              <div className="flex items-center gap-0">
                {TIMELINE.map((step, i) => {
                  const done    = statusIdx > STATUS_ORDER.indexOf(step.status)
                  const current = escrow.status === step.status
                  return (
                    <div key={step.status} className="flex flex-1 items-center last:flex-none">
                      <div className="flex flex-col items-center gap-1">
                        <div className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                          done || current ? 'bg-violet-500 text-white' : 'bg-gray-100 text-gray-400 dark:bg-gray-700',
                        )}>
                          <step.icon className="h-4 w-4" />
                        </div>
                        <span className={cn('text-xs', current ? 'font-semibold text-violet-600 dark:text-violet-400' : 'text-gray-400')}>{step.label}</span>
                      </div>
                      {i < TIMELINE.length - 1 && (
                        <div className={cn('mb-5 h-0.5 flex-1 mx-1', done ? 'bg-violet-500' : 'bg-gray-200 dark:bg-gray-700')} />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Parties */}
          <div className="card">
            <h2 className="mb-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Parties</h2>
            <div className="space-y-3">
              <PartyRow label={escrow.initiator.role} party={escrow.initiator} isYou={isInitiator} />
              <PartyRow label={escrow.counterparty.role} party={escrow.counterparty} isYou={isCounterparty} />
            </div>
          </div>

          {/* Description */}
          {escrow.description && (
            <div className="card">
              <h2 className="mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">Description</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{escrow.description}</p>
            </div>
          )}

          {/* Milestones */}
          {escrow.milestones && escrow.milestones.length > 0 && (
            <div className="card">
              <h2 className="mb-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Milestones</h2>
              <div className="space-y-2">
                {escrow.milestones.map((m: Milestone) => (
                  <div key={m.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 dark:border-gray-700">
                    <div>
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{m.title}</p>
                      {m.description && <p className="text-xs text-gray-500 mt-0.5">{m.description}</p>}
                      <p className="mt-0.5 text-xs font-semibold text-gray-600 dark:text-gray-400">{m.amount} XLM</p>
                    </div>
                    <MilestoneActions
                      escrowId={escrow.id}
                      milestone={m}
                      isInitiator={isInitiator}
                      isCounterparty={isCounterparty}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Event log */}
          {escrow.events && escrow.events.length > 0 && (
            <div className="card">
              <h2 className="mb-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Activity</h2>
              <ol className="space-y-3">
                {escrow.events.map((ev: EscrowEvent) => (
                  <li key={ev.id} className="flex items-start gap-3 text-xs">
                    <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-violet-400" />
                    <span className="text-gray-500">{formatRelativeTime(ev.createdAt)}</span>
                    <span className="text-gray-700 dark:text-gray-300">{ev.type.replace(/_/g, ' ')}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {/* Right col — amounts + actions */}
        <div className="space-y-5">
          <div className="card">
            <h2 className="mb-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Amount</h2>
            <p className="text-3xl font-bold text-gray-800 dark:text-gray-100">
              {formatXLM(escrow.amount)}
            </p>
            <p className="mt-1 text-xs text-gray-400">Stellar Testnet XLM</p>
            {escrow.contractId && (
              <div className="mt-3 rounded-lg bg-gray-50 p-2 dark:bg-gray-700/40">
                <p className="text-xs text-gray-500">Contract ID</p>
                <p className="mt-0.5 break-all font-mono text-xs text-gray-700 dark:text-gray-300">
                  {escrow.contractId}
                </p>
              </div>
            )}
          </div>

          {/* Actions */}
          {!isFinal && (
            <div className="card space-y-2">
              <h2 className="mb-3 text-sm font-semibold text-gray-700 dark:text-gray-300">Actions</h2>

              {/* Fund — initiator (buyer), status = PENDING */}
              {isInitiator && escrow.status === 'PENDING' && (
                <ActionBtn
                  label="Fund Escrow"
                  description="Lock XLM into the smart contract"
                  icon={Zap}
                  color="bg-violet-500 hover:bg-violet-600 text-white"
                  loading={actionLoading === 'FUND'}
                  onClick={onFund}
                />
              )}

              {/* Release — buyer, status = FUNDED or IN_PROGRESS */}
              {isBuyer && ['FUNDED', 'IN_PROGRESS'].includes(escrow.status) && (
                <ActionBtn
                  label="Release Funds"
                  description="Confirm delivery and release to counterparty"
                  icon={CheckCircle2}
                  color="bg-emerald-500 hover:bg-emerald-600 text-white"
                  loading={actionLoading === 'RELEASE'}
                  onClick={onRelease}
                />
              )}

              {/* Dispute */}
              {isBuyer && ['FUNDED', 'IN_PROGRESS'].includes(escrow.status) && (
                <ActionBtn
                  label="Open Dispute"
                  description="Escalate to a TrustCart resolver"
                  icon={Flag}
                  color="border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400"
                  loading={actionLoading === 'DISPUTE'}
                  onClick={() => setDisputeOpen(true)}
                />
              )}

              {/* Cancel */}
              {isInitiator && escrow.status === 'PENDING' && (
                <ActionBtn
                  label="Cancel Escrow"
                  description="Cancel before funding"
                  icon={XCircle}
                  color="border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400"
                  loading={actionLoading === 'CANCEL'}
                  onClick={onCancel}
                />
              )}
            </div>
          )}

          {/* Final state card */}
          {isFinal && (
            <div className={cn(
              'card border-2',
              escrow.status === 'RELEASED' || escrow.status === 'COMPLETED'
                ? 'border-emerald-200 dark:border-emerald-800'
                : 'border-gray-200 dark:border-gray-700',
            )}>
              <div className="flex items-center gap-2">
                {escrow.status === 'RELEASED' || escrow.status === 'COMPLETED'
                  ? <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  : <XCircle className="h-5 w-5 text-gray-400" />}
                <p className="font-semibold text-gray-800 dark:text-gray-100">
                  Escrow {escrow.status.toLowerCase()}
                </p>
              </div>
              <p className="mt-1 text-xs text-gray-500">No further actions available.</p>
            </div>
          )}
        </div>
      </div>

      {/* Dispute modal */}
      <DisputeModal
        open={disputeOpen}
        onClose={() => setDisputeOpen(false)}
        escrow={escrow}
        callerPublicKey={myKey}
        onDisputed={(txHash) => updateStatus({ status: 'DISPUTED', txHash })}
      />
    </div>
  )
}

// ── Sub-components ───────────────────────────────────────────────────────────
function PartyRow({ label, party, isYou }: {
  label: string
  party: { fullName: string; email: string; stellarPublicKey?: string }
  isYou: boolean
}) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-gray-50 p-3 dark:bg-gray-700/40">
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-sm font-medium text-gray-800 dark:text-gray-100">
          {party.fullName} {isYou && <span className="ml-1 text-xs text-violet-500">(you)</span>}
        </p>
        <p className="text-xs text-gray-400">{party.email}</p>
        {party.stellarPublicKey && (
          <p className="font-mono text-xs text-gray-400">
            {shortenAddress(party.stellarPublicKey, 6)}
          </p>
        )}
      </div>
    </div>
  )
}

function ActionBtn({ label, description, icon: Icon, color, loading, onClick }: {
  label: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  loading: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={cn('btn w-full justify-start gap-3 py-2.5 text-left disabled:opacity-60', color)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : <Icon className="h-4 w-4 shrink-0" />}
      <div>
        <p className="text-sm font-semibold leading-none">{label}</p>
        <p className="mt-0.5 text-xs opacity-80">{description}</p>
      </div>
    </button>
  )
}

function PageLoader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
    </div>
  )
}

function PageError({ message }: { message?: string }) {
  return (
    <div className="card flex flex-col items-center py-12 text-center">
      <AlertTriangle className="mb-3 h-12 w-12 text-red-400" />
      <p className="font-medium text-gray-700 dark:text-gray-300">Could not load escrow</p>
      <p className="mt-1 text-sm text-gray-400">{message ?? 'Unknown error'}</p>
      <Link to="/escrow" className="btn mt-4 bg-violet-500 text-white hover:bg-violet-600 text-sm">
        Back to Escrows
      </Link>
    </div>
  )
}
