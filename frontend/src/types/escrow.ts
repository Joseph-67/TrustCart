export type EscrowCategory = 'MARKETPLACE' | 'FREELANCE' | 'SERVICE'

export type EscrowStatus =
  | 'PENDING'
  | 'FUNDED'
  | 'IN_PROGRESS'
  | 'DISPUTED'
  | 'RELEASED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'COMPLETED'

export type UserRole =
  | 'BUYER'
  | 'SELLER'
  | 'CLIENT'
  | 'FREELANCER'
  | 'SERVICE_PROVIDER'
  | 'ADMIN'

export interface EscrowParty {
  userId: string
  role: UserRole
  stellarPublicKey?: string
  fullName: string
  email: string
}

export interface Milestone {
  id: string
  title: string
  description?: string
  amount: string
  dueDate?: string
  status: 'PENDING' | 'SUBMITTED' | 'APPROVED' | 'RELEASED'
}

export interface EscrowEvent {
  id: string
  type: string
  actorId: string
  metadata?: string
  createdAt: string
}

export interface Escrow {
  id: string
  contractId?: string
  category: EscrowCategory
  title: string
  description?: string
  amount: string
  currency: 'XLM'
  status: EscrowStatus
  initiator: EscrowParty
  counterparty: EscrowParty
  milestones?: Milestone[]
  events?: EscrowEvent[]
  expiresAt?: string
  createdAt: string
  updatedAt: string
  txHash?: string
}

export interface CreateEscrowPayload {
  category: EscrowCategory
  title: string
  description?: string
  amount: string
  counterpartyEmail: string
  counterpartyRole: UserRole
  milestones?: Omit<Milestone, 'id' | 'status'>[]
  expiresAt?: string
}
