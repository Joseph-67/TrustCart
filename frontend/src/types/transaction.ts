export interface EscrowTransaction {
  id: string
  escrowId: string
  type: 'FUND' | 'RELEASE' | 'REFUND' | 'DISPUTE' | 'MILESTONE_RELEASE'
  txHash: string
  amount: string
  currency: string
  fromAddress: string
  toAddress: string
  ledger?: number
  memo?: string
  createdAt: string
  escrow?: {
    id: string
    title: string
    category: string
  }
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}
