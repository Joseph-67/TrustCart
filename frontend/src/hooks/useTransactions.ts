import { useQuery, keepPreviousData } from '@tanstack/react-query'
import api from '@/lib/api'
import type { EscrowTransaction, Pagination } from '@/types/transaction'

export const txKeys = {
  all:    ['transactions'] as const,
  lists:  () => [...txKeys.all, 'list'] as const,
  list:   (page: number) => [...txKeys.lists(), page] as const,
  detail: (id: string)   => [...txKeys.all, 'detail', id] as const,
}

export function useTransactions(page = 1, limit = 20) {
  return useQuery({
    queryKey: txKeys.list(page),
    queryFn: async () => {
      const { data } = await api.get<{
        transactions: EscrowTransaction[]
        pagination: Pagination
      }>(`/transactions?page=${page}&limit=${limit}`)
      return data
    },
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
}

export function useStellarAccount(publicKey: string | null) {
  return useQuery({
    queryKey: ['stellar', 'account', publicKey],
    queryFn: async () => {
      const { data } = await api.get<{
        publicKey: string
        xlmBalance: string
        sequence: string
        subentryCount: number
      }>(`/stellar/account/${publicKey}`)
      return data
    },
    enabled: !!publicKey,
    staleTime: 60_000,
    retry: false,
  })
}
