import { useState } from 'react'
import { Flag, Loader2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { disputeEscrow } from '@/lib/soroban'
import type { Escrow } from '@/types/escrow'

interface Props {
  open: boolean
  onClose: () => void
  escrow: Escrow
  callerPublicKey: string
  onDisputed: (txHash: string) => Promise<unknown>
}

export default function DisputeModal({ open, onClose, escrow, callerPublicKey, onDisputed }: Props) {
  const [loading, setLoading] = useState(false)
  const [reason, setReason] = useState('')

  if (!open) return null

  const handleDispute = async () => {
    if (!callerPublicKey) {
      toast.error('Connect your Stellar wallet first')
      return
    }
    if (!escrow.contractId) {
      toast.error('Contract not yet deployed on-chain')
      return
    }
    setLoading(true)
    try {
      const txHash = await disputeEscrow({
        contractId: escrow.contractId,
        buyerPublicKey: callerPublicKey,
      })
      await onDisputed(txHash)
      toast.success('Dispute opened', {
        description: 'A TrustCart resolver will review your case.',
      })
      onClose()
    } catch (err) {
      toast.error('Failed to open dispute', {
        description: err instanceof Error ? err.message : 'Unknown error',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    /* Overlay */
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-800">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
            <Flag className="h-5 w-5 text-red-500" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Open Dispute</h2>
            <p className="text-sm text-gray-500">for "{escrow.title}"</p>
          </div>
        </div>

        {/* Warning */}
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Funds will be <strong>frozen</strong> in the smart contract until a TrustCart
            resolver reviews the case. Only open a dispute if you genuinely cannot resolve
            the issue directly with the other party.
          </span>
        </div>

        {/* Reason textarea */}
        <div className="mb-4">
          <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Reason for dispute
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="form-textarea min-h-[100px]"
            placeholder="Describe the issue clearly. The resolver will read this."
          />
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="btn flex-1 border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            Cancel
          </button>
          <button
            onClick={handleDispute}
            disabled={loading || reason.trim().length < 10}
            className="btn flex-1 bg-red-500 text-white hover:bg-red-600 disabled:opacity-60"
          >
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Flag className="mr-2 h-4 w-4" />}
            Open Dispute
          </button>
        </div>
      </div>
    </div>
  )
}
