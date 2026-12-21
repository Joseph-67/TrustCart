import { useState } from 'react'
import { CheckCircle2, Upload, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { escrowKeys } from '@/hooks/useEscrows'
import { getStatusClass } from '@/lib/utils'
import type { Milestone } from '@/types/escrow'

interface Props {
  escrowId: string
  milestone: Milestone
  isInitiator: boolean    // buyer/client — can APPROVE
  isCounterparty: boolean // seller/freelancer — can SUBMIT
}

export default function MilestoneActions({ escrowId, milestone, isInitiator, isCounterparty }: Props) {
  const qc = useQueryClient()

  const { mutate, isPending } = useMutation({
    mutationFn: async (status: 'SUBMITTED' | 'APPROVED' | 'RELEASED') => {
      const { data } = await api.patch(
        `/escrow/${escrowId}/milestones/${milestone.id}/status`,
        { status },
      )
      return data.milestone
    },
    onSuccess: (_, status) => {
      qc.invalidateQueries({ queryKey: escrowKeys.detail(escrowId) })
      toast.success(`Milestone ${status.toLowerCase()}`, { description: milestone.title })
    },
    onError: (err: Error) => {
      toast.error('Action failed', { description: err.message })
    },
  })

  const { status } = milestone

  return (
    <div className="flex items-center gap-2">
      <span className={getStatusClass(status)}>{status}</span>

      {/* Counterparty (seller) submits completed work */}
      {isCounterparty && status === 'PENDING' && (
        <button
          onClick={() => mutate('SUBMITTED')}
          disabled={isPending}
          className="btn border border-blue-200 bg-blue-50 py-1 px-2 text-xs text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-400 disabled:opacity-60"
        >
          {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
          <span className="ml-1">Submit</span>
        </button>
      )}

      {/* Initiator (buyer) approves submitted milestone */}
      {isInitiator && status === 'SUBMITTED' && (
        <button
          onClick={() => mutate('APPROVED')}
          disabled={isPending}
          className="btn border border-emerald-200 bg-emerald-50 py-1 px-2 text-xs text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-400 disabled:opacity-60"
        >
          {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
          <span className="ml-1">Approve</span>
        </button>
      )}
    </div>
  )
}
