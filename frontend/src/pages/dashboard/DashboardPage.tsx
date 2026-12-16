import { Link } from 'react-router-dom'
import { Plus, ShieldCheck, TrendingUp, Clock, ArrowLeftRight, ChevronRight } from 'lucide-react'
import { useEscrows } from '@/hooks/useEscrows'
import { useTransactions, useStellarAccount } from '@/hooks/useTransactions'
import { useStellar } from '@/contexts/StellarContext'
import { useAuth } from '@/contexts/AuthContext'
import { cn, formatRelativeTime, getStatusClass, formatXLM } from '@/lib/utils'
import WalletConnectButton from '@/components/stellar/WalletConnectButton'
import type { Escrow } from '@/types/escrow'

export default function DashboardPage() {
  const { user }     = useAuth()
  const { publicKey, isConnected } = useStellar()

  const { data: escrows = [], isLoading: escrowsLoading } = useEscrows()
  const { data: txData } = useTransactions(1, 5)
  const { data: account } = useStellarAccount(publicKey)

  const active    = escrows.filter((e: Escrow) => ['FUNDED', 'IN_PROGRESS', 'PENDING'].includes(e.status))
  const released  = escrows.filter((e: Escrow) => ['RELEASED', 'COMPLETED'].includes(e.status))
  const disputed  = escrows.filter((e: Escrow) => e.status === 'DISPUTED')
  const totalXLM  = escrows.reduce((sum: number, e: Escrow) => sum + parseFloat(e.amount || '0'), 0)

  const stats = [
    { label: 'Active Escrows',   value: String(active.length),          icon: ShieldCheck,    color: 'text-violet-500', bg: 'bg-violet-100 dark:bg-violet-900/30' },
    { label: 'Total Transacted', value: `${totalXLM.toFixed(2)} XLM`,   icon: TrendingUp,     color: 'text-emerald-500', bg: 'bg-emerald-100 dark:bg-emerald-900/30' },
    { label: 'Open Disputes',    value: String(disputed.length),         icon: Clock,          color: 'text-amber-500',  bg: 'bg-amber-100 dark:bg-amber-900/30' },
    { label: 'Completed',        value: String(released.length),         icon: ArrowLeftRight, color: 'text-blue-500',   bg: 'bg-blue-100 dark:bg-blue-900/30' },
  ]

  return (
    <div>
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
            Welcome back, {user?.fullName?.split(' ')[0]} 👋
          </h1>
          <p className="mt-1 text-sm text-gray-500">Here's what's happening with your escrows.</p>
        </div>
        <Link to="/escrow/new" className="btn bg-violet-500 text-white hover:bg-violet-600 self-start sm:self-auto">
          <Plus className="mr-2 h-4 w-4" /> New Escrow
        </Link>
      </div>

      {/* Wallet prompt */}
      {!isConnected && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 dark:border-violet-800 dark:bg-violet-900/20 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-violet-500" />
            <div>
              <p className="text-sm font-medium text-violet-800 dark:text-violet-300">Connect your Stellar wallet</p>
              <p className="mt-0.5 text-xs text-violet-600 dark:text-violet-400">
                Required to fund escrows and sign transactions.
              </p>
            </div>
          </div>
          <WalletConnectButton />
        </div>
      )}

      {/* Wallet balance bar */}
      {account && (
        <div className="mb-6 flex flex-wrap items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
          <div>
            <p className="text-xs text-gray-500">Wallet Balance</p>
            <p className="text-xl font-bold text-gray-800 dark:text-gray-100">
              {parseFloat(account.xlmBalance).toFixed(4)} XLM
            </p>
          </div>
          <div className="h-8 w-px bg-gray-200 dark:bg-gray-700" />
          <div>
            <p className="text-xs text-gray-500">Sequence</p>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{account.sequence}</p>
          </div>
          <div className="ml-auto">
            <a
              href={`https://stellar.expert/explorer/testnet/account/${publicKey}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-violet-500 hover:text-violet-600"
            >
              View on Explorer →
            </a>
          </div>
        </div>
      )}

      {/* Stats grid */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card flex items-center gap-4">
            <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', stat.bg)}>
              <stat.icon className={cn('h-6 w-6', stat.color)} />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-800 dark:text-gray-100">{stat.value}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent escrows */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">Recent Escrows</h2>
            <Link to="/escrow" className="text-sm text-violet-500 hover:text-violet-600">View all →</Link>
          </div>

          {escrowsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="h-10 w-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                    <div className="h-3 w-1/3 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                  </div>
                </div>
              ))}
            </div>
          ) : escrows.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <ShieldCheck className="mb-2 h-10 w-10 text-gray-300 dark:text-gray-600" />
              <p className="text-sm text-gray-400">No escrows yet</p>
              <Link to="/escrow/new" className="btn mt-3 bg-violet-500 text-xs text-white hover:bg-violet-600">
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Create Escrow
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {escrows.slice(0, 5).map((escrow) => (
                <Link
                  key={escrow.id}
                  to={`/escrow/${escrow.id}`}
                  className="flex items-center justify-between rounded-lg p-2.5 transition hover:bg-gray-50 dark:hover:bg-gray-700/40"
                >
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-medium text-gray-800 dark:text-gray-100">{escrow.title}</p>
                    <p className="text-xs text-gray-400">{formatRelativeTime(escrow.createdAt)}</p>
                  </div>
                  <div className="ml-3 flex shrink-0 items-center gap-2">
                    <span className={getStatusClass(escrow.status)}>{escrow.status}</span>
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{formatXLM(escrow.amount)}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent transactions */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">Recent Transactions</h2>
            <Link to="/transactions" className="text-sm text-violet-500 hover:text-violet-600">View all →</Link>
          </div>

          {!txData?.transactions?.length ? (
            <div className="flex flex-col items-center py-8 text-center">
              <ArrowLeftRight className="mb-2 h-10 w-10 text-gray-300 dark:text-gray-600" />
              <p className="text-sm text-gray-400">No transactions yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {txData.transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between rounded-lg p-2.5">
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-medium text-gray-800 dark:text-gray-100">
                      {tx.escrow?.title ?? tx.type}
                    </p>
                    <p className="text-xs text-gray-400">{formatRelativeTime(tx.createdAt)}</p>
                  </div>
                  <div className="ml-3 flex shrink-0 items-center gap-2">
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                      {tx.amount} XLM
                    </span>
                    <a
                      href={`https://stellar.expert/explorer/testnet/tx/${tx.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-violet-500 hover:text-violet-600"
                      title="View on explorer"
                    >
                      ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
