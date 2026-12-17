/**
 * Seed script — creates dev users and a sample escrow.
 * Run:  npm run db:seed
 */
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { v4 as uuid } from 'uuid'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding TrustCart database...')

  const password = await bcrypt.hash('Password1', 12)

  // ── Users ────────────────────────────────────────────────────────────────
  const alice = await prisma.user.upsert({
    where: { email: 'alice@trustcart.dev' },
    update: {},
    create: {
      id: uuid(),
      fullName: 'Alice Buyer',
      email: 'alice@trustcart.dev',
      passwordHash: password,
      // Real funded Testnet account (resolver identity)
      stellarPublicKey: 'GCWXPCK7JPAIPBQQHDYLSYSF27UIJQNJCNC6W2CEN4PUNUAK7JBZ7W3R',
      roles: { create: [{ role: 'BUYER' }, { role: 'CLIENT' }] },
    },
  })

  const bob = await prisma.user.upsert({
    where: { email: 'bob@trustcart.dev' },
    update: {},
    create: {
      id: uuid(),
      fullName: 'Bob Seller',
      email: 'bob@trustcart.dev',
      passwordHash: password,
      // Real funded Testnet account (deployer identity)
      stellarPublicKey: 'GADC4CPIJWXNXYKWCNSVDHIDYV5GCKMRTW75S4NSGAKGWGQVYCCL2NWS',
      roles: { create: [{ role: 'SELLER' }, { role: 'FREELANCER' }] },
    },
  })

  // Platform resolver/admin — use this account to resolve disputes
  const carol = await prisma.user.upsert({
    where: { email: 'resolver@trustcart.dev' },
    update: {},
    create: {
      id: uuid(),
      fullName: 'Carol Resolver',
      email: 'resolver@trustcart.dev',
      passwordHash: password,
      roles: { create: [{ role: 'ADMIN' }] },
    },
  })

  // ── Sample escrow ─────────────────────────────────────────────────────────
  const existing = await prisma.escrow.findFirst({
    where: { initiatorId: alice.id, counterpartyId: bob.id },
  })

  if (!existing) {
    await prisma.escrow.create({
      data: {
        id: uuid(),
        category: 'MARKETPLACE',
        title: 'Vintage Camera Purchase',
        description: 'Sale of a Leica M3 film camera in excellent condition.',
        amount: '500',
        currency: 'XLM',
        status: 'PENDING',
        initiatorId: alice.id,
        initiatorRole: 'BUYER',
        counterpartyId: bob.id,
        counterpartyRole: 'SELLER',
      },
    })
  }

  console.log('✅ Seed complete.')
  console.log('   alice@trustcart.dev / Password1   (BUYER, CLIENT)')
  console.log('   bob@trustcart.dev   / Password1   (SELLER, FREELANCER)')
  console.log('   resolver@trustcart.dev / Password1 (ADMIN — dispute resolver)')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
