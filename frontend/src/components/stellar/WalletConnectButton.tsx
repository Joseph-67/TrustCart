import { Wallet, Loader2, Unlink } from 'lucide-react'
import { useStellar } from '@/contexts/StellarContext'
import { shortenAddress } from '@/lib/stellar'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

export default function WalletConnectButton() {
  const { isConnected, isConnecting, publicKey, connectWallet, disconnectWallet } =
    useStellar()

  const handleConnect = async () => {
    try {
      const address = await connectWallet()
      toast.success('Wallet connected', {
        description: shortenAddress(address),
      })
    } catch (err) {
      toast.error('Failed to connect wallet', {
        description: err instanceof Error ? err.message : 'Unknown error',
      })
    }
  }

  if (isConnected && publicKey) {
    return (
      <div className="flex items-center gap-2">
        <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-700 dark:border-violet-800 dark:bg-violet-900/20 dark:text-violet-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          {shortenAddress(publicKey)}
        </div>
        <button
          onClick={disconnectWallet}
          className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700 dark:hover:text-gray-200"
          aria-label="Disconnect wallet"
          title="Disconnect wallet"
        >
          <Unlink className="h-4 w-4" />
        </button>
      </div>
    )
  }

  return (
    <button
      onClick={handleConnect}
      disabled={isConnecting}
      className={cn(
        'btn flex items-center gap-2 bg-violet-500 text-white hover:bg-violet-600 dark:bg-violet-600 dark:hover:bg-violet-700',
        isConnecting && 'opacity-70 cursor-not-allowed',
      )}
    >
      {isConnecting ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Wallet className="h-4 w-4" />
      )}
      <span className="hidden sm:inline">
        {isConnecting ? 'Connecting…' : 'Connect Wallet'}
      </span>
    </button>
  )
}
