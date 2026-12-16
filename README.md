# TrustCart 🛡️

**Blockchain-powered escrow for the Stellar network.**  
Built for the **Stellar Hacks: Full Orbit** hackathon.

TrustCart protects buyers, sellers, freelancers, clients and service providers during financial transactions by locking funds in a Soroban smart contract on Stellar and releasing them only when agreed conditions are met.

---

## Table of Contents

- [Overview](#overview)
- [Core Transaction Categories](#core-transaction-categories)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [1 — Frontend](#1--frontend)
  - [2 — Backend](#2--backend)
  - [3 — Smart Contract](#3--smart-contract)
- [Environment Variables](#environment-variables)
- [Database](#database)
- [Smart Contract](#smart-contract)
- [User Roles](#user-roles)
- [Development Phases](#development-phases)
- [Contributing](#contributing)

---

## Overview

TrustCart is a fully on-chain escrow platform. When two parties agree to a transaction, funds are locked in a Soroban smart contract on the Stellar Testnet. The contract releases funds to the seller only when the buyer confirms delivery — or routes them to a dispute resolver if something goes wrong.

**Key properties:**
- Non-custodial: funds live in the smart contract, not on our servers.
- Sub-5-second settlement via Stellar's consensus protocol.
- One unified escrow infrastructure for three transaction categories.
- Role-based access: a user can be a buyer in one escrow and a seller in another.

---

## Core Transaction Categories

| Category | Parties | Release trigger |
|---|---|---|
| **Marketplace Escrow** | Buyer ↔ Seller | Buyer confirms delivery |
| **Freelance Escrow** | Client ↔ Freelancer | Client approves milestone(s) |
| **Service Escrow** | Client ↔ Service Provider | Client confirms service completion |

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide React, React Router v6, React Hook Form, Zod, Recharts, Sonner |
| **Backend** | Node.js, Express.js, TypeScript, REST API |
| **Database** | MySQL, Prisma ORM |
| **Blockchain** | Stellar Network, Soroban SDK (Rust), Stellar JS SDK, Stellar Wallets Kit |
| **Auth** | JWT, bcrypt, Role-Based Access Control |
| **UI Template** | Mosaic (design tokens, Tailwind patterns) |

---

## Project Structure

```
TrustCart/
├── frontend/                   # React + Vite application
│   ├── src/
│   │   ├── components/         # Reusable UI components
│   │   │   ├── auth/           # ProtectedRoute
│   │   │   ├── layout/         # Sidebar, Header
│   │   │   └── stellar/        # WalletConnectButton
│   │   ├── contexts/           # AuthContext, ThemeContext, StellarContext
│   │   ├── layouts/            # DashboardLayout
│   │   ├── lib/                # api.ts, utils.ts, stellar.ts
│   │   ├── pages/              # Route-level page components
│   │   │   ├── auth/           # SignIn, SignUp, ResetPassword
│   │   │   ├── dashboard/      # Dashboard overview
│   │   │   ├── escrow/         # List, Create, Detail
│   │   │   ├── transactions/   # Transaction history
│   │   │   ├── settings/       # Profile, Wallet
│   │   │   └── utility/        # 404
│   │   ├── types/              # TypeScript interfaces
│   │   ├── App.tsx             # Router configuration
│   │   ├── index.css           # Tailwind + CSS variables
│   │   └── main.tsx            # Entry point
│   ├── .env.example
│   ├── index.html
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── backend/                    # Express API server
│   ├── src/
│   │   ├── lib/                # prisma.ts, jwt.ts, stellar.ts
│   │   ├── middleware/         # authenticate, errorHandler, notFound
│   │   ├── routes/             # auth, escrow, transaction, user, stellar
│   │   ├── app.ts              # Express app setup
│   │   └── index.ts            # Server entry point
│   ├── prisma/
│   │   ├── schema.prisma       # Database schema
│   │   └── seed.ts             # Dev seed data
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
│
├── contracts/                  # Soroban smart contracts (Rust)
│   ├── escrow/
│   │   ├── src/lib.rs          # TrustCart Escrow contract
│   │   └── Cargo.toml
│   └── Cargo.toml              # Workspace
│
├── Template/                   # Mosaic reference UI (read-only)
│   └── mosaic-nextjs-template.vercel.app/
│
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 20
- **npm** ≥ 10
- **MySQL** ≥ 8.0 (local or Docker)
- **Rust** + **cargo** (for smart contract development)
- **Stellar CLI** (`cargo install --locked stellar-cli --features opt`)

---

### 1 — Frontend

```bash
cd frontend
cp .env.example .env.local   # fill in your values
npm install
npm run dev                   # → http://localhost:5173
```

---

### 2 — Backend

```bash
cd backend
cp .env.example .env          # fill in DATABASE_URL, JWT_SECRET, etc.
npm install

# Generate Prisma client
npm run db:generate

# Run migrations (creates tables)
npm run db:migrate

# Seed dev data (alice + bob + sample escrow)
npm run db:seed

# Start dev server
npm run dev                   # → http://localhost:3001
```

---

### 3 — Smart Contract

```bash
cd contracts

# Install Soroban CLI if you haven't already
cargo install --locked stellar-cli --features opt

# Configure Stellar Testnet
stellar network add testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"

# Generate a deployer identity
stellar keys generate deployer --network testnet
stellar keys fund deployer --network testnet

# Build the contract
cargo build --target wasm32-unknown-unknown --release

# Deploy to Testnet
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/trustcart_escrow.wasm \
  --source deployer \
  --network testnet

# Copy the contract ID into backend/.env → ESCROW_CONTRACT_ID
# and frontend/.env.local → VITE_ESCROW_CONTRACT_ID
```

---

## Environment Variables

### Frontend (`frontend/.env.local`)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3001/api` | Backend API base URL |
| `VITE_STELLAR_NETWORK` | `TESTNET` | `TESTNET` or `MAINNET` |
| `VITE_HORIZON_URL` | testnet URL | Horizon server URL |
| `VITE_SOROBAN_RPC_URL` | testnet URL | Soroban RPC URL |
| `VITE_ESCROW_CONTRACT_ID` | — | Deployed contract ID |

### Backend (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | MySQL connection string |
| `JWT_SECRET` | ✅ | Long random string for signing JWTs |
| `JWT_EXPIRES_IN` | `7d` | Token expiry |
| `STELLAR_NETWORK` | `TESTNET` | Stellar network |
| `HORIZON_URL` | testnet | Horizon URL |
| `SOROBAN_RPC_URL` | testnet | Soroban RPC URL |
| `ESCROW_CONTRACT_ID` | — | Deployed contract ID |
| `RESOLVER_SECRET_KEY` | — | Platform dispute resolver wallet |

---

## Database

The Prisma schema defines five models:

| Model | Purpose |
|---|---|
| `User` | Registered users (email + bcrypt hash + optional Stellar key) |
| `UserRole` | M:N roles — a user can hold multiple roles |
| `Escrow` | The core escrow record (amounts, status, parties, contract ID) |
| `Milestone` | Sub-items for freelance/service escrows |
| `EscrowTransaction` | On-chain transactions recorded after Stellar submission |
| `EscrowEvent` | Immutable audit log of all state changes |

---

## Smart Contract

The Soroban escrow contract (`contracts/escrow/src/lib.rs`) implements a simple state machine:

```
PENDING → FUNDED → RELEASED
                ↘ DISPUTED → RELEASED (resolver releases to seller)
                           ↘ REFUNDED  (resolver refunds buyer)
         ↘ CANCELLED (buyer cancels before funding)
```

**Functions:**

| Function | Caller | Description |
|---|---|---|
| `initialize` | Buyer | Set parties, amount, token |
| `fund` | Buyer | Lock XLM in contract |
| `release` | Buyer | Release to seller (confirms delivery) |
| `dispute` | Buyer | Escalate to resolver |
| `resolve_release` | Resolver | Resolver releases to seller |
| `resolve_refund` | Resolver | Resolver refunds buyer |
| `cancel` | Buyer | Cancel while still pending |

---

## User Roles

A single account can hold multiple roles. Roles are per-account, not per-escrow.

| Role | Description |
|---|---|
| `BUYER` | Funds escrow, confirms delivery |
| `SELLER` | Receives payment after buyer confirmation |
| `CLIENT` | Funds freelance/service agreements |
| `FREELANCER` | Submits deliverables, requests milestone approval |
| `SERVICE_PROVIDER` | Provides services, receives payment on completion |
| `ADMIN` | Reviews disputes, executes dispute resolutions |

---

## Development Phases

| Phase | Status | Scope |
|---|---|---|
| **Phase 1 — Foundation** | ✅ Complete | Project setup, frontend scaffold, backend API, Prisma schema, Soroban contract skeleton |
| **Phase 2 — Core Escrow** | 🔜 Next | Escrow creation flow, Soroban deployment + invocation, funded/released lifecycle |
| **Phase 3 — Milestones** | 🔜 Planned | Freelance milestone creation, submission, approval |
| **Phase 4 — Disputes** | 🔜 Planned | Dispute flow, resolver dashboard |
| **Phase 5 — Polish** | 🔜 Planned | Charts, notifications, mobile refinements |

---

## Contributing

This is a solo-developer hackathon project. Issues and PRs are welcome after the hackathon deadline.

---

*TrustCart is built on the Stellar Testnet. No real funds are at risk during development.*
