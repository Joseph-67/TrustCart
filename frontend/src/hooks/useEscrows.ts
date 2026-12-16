import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '@/lib/api'
import type { Escrow, CreateEscrowPayload } from '@/types/escrow'

// ── Query keys ──────────────────────────────────────────────────────────────
export const escrowKeys = {
  all:    ['escrows'] as const,
  lists:  () => [...escrowKeys.all, 'list'] as const,
  list:   (filters: Record<string, unknown>) => [...escrowKeys.lists(), filters] as const,
  detail: (id: string) => [...escrowKeys.all, 'detail', id] as const,
}

// ── Fetch all escrows for the current user ──────────────────────────────────
export function useEscrows(filters?: { status?: string; category?: string }) {
  return useQuery({
    queryKey: escrowKeys.list(filters ?? {}),
    queryFn: async () => {
      const params = new URLSearchParams()
      if (filters?.status)   params.set('status',   filters.status)
      if (filters?.category) params.set('category', filters.category)
      const { data } = await api.get<{ escrows: Escrow[] }>(
        `/escrow?${params.toString()}`,
      )
      return data.escrows
    },
    staleTime: 30_000,
  })
}

// ── Fetch a single escrow ───────────────────────────────────────────────────
export function useEscrow(id: string | undefined) {
  return useQuery({
    queryKey: escrowKeys.detail(id ?? ''),
    queryFn: async () => {
      const { data } = await api.get<{ escrow: Escrow }>(`/escrow/${id}`)
      return data.escrow
    },
    enabled: !!id,
    staleTime: 15_000,
  })
}

// ── Create escrow ───────────────────────────────────────────────────────────
export function useCreateEscrow() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateEscrowPayload) => {
      const { data } = await api.post<{ escrow: Escrow }>('/escrow', payload)
      return data.escrow
    },
    onSuccess: (escrow: Escrow) => {
      qc.invalidateQueries({ queryKey: escrowKeys.lists() })
      toast.success('Escrow created', { description: escrow.title })
    },
    onError: (err: Error) => {
      toast.error('Failed to create escrow', { description: err.message })
    },
  })
}

// ── Update escrow status (fund / release / dispute / cancel) ────────────────
export function useUpdateEscrowStatus(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { status: string; txHash?: string }) => {
      const { data } = await api.patch<{ escrow: Escrow }>(
        `/escrow/${id}/status`,
        payload,
      )
      return data.escrow
    },
    onSuccess: (escrow: Escrow) => {
      qc.setQueryData(escrowKeys.detail(id), escrow)
      qc.invalidateQueries({ queryKey: escrowKeys.lists() })
    },
    onError: (err: Error) => {
      toast.error('Status update failed', { description: err.message })
    },
  })
}
