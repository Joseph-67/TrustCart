import { Wallet, ExternalLink } from 'lucide-react'
import { useStellar } from '@/contexts/StellarContext'
import { friendbotUrl } from '@/lib/stellar'
import WalletConnectButton from '@/components/stellar/WalletConnectButton'

export default function WalletPage() {
  const { isConnected, publicKey } = useStellar()

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Stellar Wallet</h1>
        <p className="mt-1 text-sm text-gray-500">Connect and manage your Stellar wallet.</p>
      </div>

      <div className="card">
        {isConnected && publicKey ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-100 dark:bg-violet-900/30">
                <Wallet className="h-5 w-5 text-violet-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-100">Wallet Connected</p>
                <p className="text-xs text-gray-500 font-mono">{publicKey}</p>
              </div>
              <span className="ml-auto flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" /> Live
              </span>
            </div>

            <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-700/40">
              <p className="text-xs text-gray-500 dark:text-gray-400">Public Key</p>
              <p className="mt-1 break-all font-mono text-xs text-gray-800 dark:text-gray-100">{publicKey}</p>
            </div>

            <div className="flex gap-2">
              <a
                href={`https://stellar.expert/explorer/testnet/account/${publicKey}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300 text-xs"
              >
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> View on Explorer
              </a>
              <a
                href={friendbotUrl(publicKey)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-900/20 dark:text-violet-400 text-xs"
              >
                Fund with Testnet XLM
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center py-10 text-center">
            <Wallet className="mb-3 h-12 w-12 text-gray-300 dark:text-gray-600" />
            <p className="font-medium text-gray-500">No wallet connected</p>
            <p className="mt-1 text-sm text-gray-400">Connect a Stellar wallet to use TrustCart escrow.</p>
            <div className="mt-4">
              <WalletConnectButton />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
