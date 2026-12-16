---
inclusion: always
---

# TrustCart — Project Steering

## What is TrustCart?
Blockchain-powered escrow on the **Stellar Testnet** (Soroban smart contracts).  
Hackathon: **Stellar Hacks: Full Orbit**.

## Monorepo layout
```
frontend/   React 18 + Vite + TypeScript + Tailwind CSS
backend/    Node.js + Express + TypeScript + Prisma (MySQL)
contracts/  Rust + Soroban SDK (single escrow contract)
Template/   Mosaic Next.js template (reference only — do not modify)
```

## Stack
| Layer | Stack |
|---|---|
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, shadcn-style components, Lucide, React Router v6, React Hook Form + Zod, Recharts, Sonner toasts |
| Backend | Express 4, TypeScript, Prisma 5, MySQL, JWT, bcrypt |
| Blockchain | @stellar/stellar-sdk v13, @creit.tech/stellar-wallets-kit v2 (static API), Soroban SDK 23 (wasm build verified locally) |
| Auth | JWT (7d), bcrypt (cost 12), RBAC |

## Design system
Copied from **Mosaic** template — violet-500 primary, dark mode via `class`, Inter font.  
Key tokens: `bg-white dark:bg-gray-800`, `text-gray-800 dark:text-gray-100`, `rounded-2xl`, `shadow-sm`.  
CSS utility classes: `.card`, `.form-input`, `.btn`, `.badge-funded/pending/disputed/released/cancelled`.  
Use **Tailwind v3** — `shadow-sm` not `shadow-xs` (which is v4-only).

## Wallets Kit v2 — IMPORTANT
`StellarWalletsKit` in v2 uses **all static methods** — do NOT instantiate it.
```ts
StellarWalletsKit.init({ network, selectedWalletId, modules })  // once at startup
const { address } = await StellarWalletsKit.authModal({})       // opens modal, resolves on connect
await StellarWalletsKit.signTransaction(xdr)                     // returns { signedTxXdr }
StellarWalletsKit.disconnect()
```
Import from: `@creit.tech/stellar-wallets-kit` and `@creit.tech/stellar-wallets-kit/modules/xbull`.

## User roles (single account, multiple roles)
BUYER · SELLER · CLIENT · FREELANCER · SERVICE_PROVIDER · ADMIN

## Escrow categories (all use the same Soroban contract)
MARKETPLACE (Buyer ↔ Seller) · FREELANCE (Client ↔ Freelancer) · SERVICE (Client ↔ Provider)

## Escrow state machine (enforced on BOTH backend route and Soroban contract)
PENDING → FUNDED → RELEASED  
PENDING → CANCELLED  
FUNDED/IN_PROGRESS → DISPUTED → RELEASED (resolver releases to seller)  
FUNDED/IN_PROGRESS → DISPUTED → REFUNDED (resolver refunds buyer)

## Soroban invocation layer (frontend/src/lib/soroban.ts)
stellar-sdk v13 pattern: `rpc.Server` (not SorobanRpc), `rpc.assembleTransaction`,
`TransactionBuilder.fromXDR` (backend rebuild). Kit signing via static `StellarWalletsKit.signTransaction(xdr)`.
All mutations submit through backend `POST /api/stellar/submit`, which also records EscrowTransaction rows.

## npm quirk on this machine (Node 26 + npm 11)
`npm install` may fail with "Invalid Version" (arborist bug parsing `ox` from the wallet-kit's
WalletConnect dep). Workaround used: `npm pack <pkg>` to C:\tmp\rq then extract tarballs with
C:\Windows\System32\tar.exe into `node_modules/@tanstack/...`. package-lock.json was deleted —
avoid re-creating it until npm is fixed/downgraded. @tanstack packages present: react-query,
react-query-devtools, query-core, query-devtools (all 5.108.7).

## Dev seed accounts
- alice@trustcart.dev / Password1 (BUYER, CLIENT)
- bob@trustcart.dev   / Password1 (SELLER, FREELANCER)
- resolver@trustcart.dev / Password1 (ADMIN — dispute resolver, sees /admin/disputes)

## Rust toolchain on this machine (verified)
- rustup installed via winget (`Rustlang.Rustup`); default host toolchain is **stable-x86_64-pc-windows-gnu**
  (MSVC host lacks the VS C++ linker — GNU ships its own).
- Targets installed: `x86_64-pc-windows-gnu`, `wasm32-unknown-unknown`.
- Contract verified: `cargo build --target wasm32-unknown-unknown --release` succeeds (SDK 23.5.3),
  artifact at `contracts/target/wasm32-unknown-unknown/release/trustcart_escrow.wasm` (git-ignored).
- KNOWN ISSUE: `cargo test` / `--all-targets` fails inside `soroban-env-host` (testutils only) due to an
  ed25519-dalek 3.0.0 ↔ rand-core 0.6/0.10 trait mismatch in the current crates.io resolve. The wasm
  contract itself compiles clean with zero warnings. Revisit when a patched env-host/dalek lands, or pin
  dalek to a compatible release then run `cargo test`.

## Stellar Testnet (live config on this machine)
- stellar CLI v30.1.0 prebuilt binary installed at `%USERPROFILE%\.cargo\bin\stellar.exe`
  (source build fails on windows-gnu: missing binutils `dlltool.exe`; use release binaries).
- Network profile `testnet` registered; CLI config at `%USERPROFILE%\.config\stellar\config.toml`.
- Identities (aliases in `%USERPROFILE%\.config\stellar\identity\`), both friendbot-funded:
  - `deployer` — contract deploy account
  - `resolver` — dispute resolution account; secret key written to backend/.env RESOLVER_SECRET_KEY (never commit)
- Deployed escrow contract (Testnet): **CBMQ7Q5DMUTC2E3QBDO4L3WZ6BM4TWJ2CEJ3NT35QWG53LVJUS3P6H5K**
  - ID recorded in `contracts/escrow/.stellar/contract-id` + `deployer` alias file
  - Wired into `backend/.env` (ESCROW_CONTRACT_ID) and `frontend/.env.local` (VITE_ESCROW_CONTRACT_ID)
  - Escrow creation stamps this contractId until Phase 3 adds per-escrow initialize (factory pattern).

## Phase status
- Phase 1 (Foundation): ✅ Complete — both projects build, zero TS errors
- Phase 2 (Core Escrow): ✅ Code complete — creation form, detail w/ timeline + actions, list w/ filters,
  transactions page, dispute flow + modal, admin resolver dashboard, backend state-machine + tx recording.
  ⏳ Remaining (user machine): install Rust + stellar CLI → build/deploy contract → set ESCROW_CONTRACT_ID
  in backend/.env and frontend/.env.local → fund resolver wallet; run MySQL, migrate, seed.
- Phase 3 (Milestones): 🔜 Planned — milestone submit/approve/release endpoints + UI
- Phase 4 (Disputes): ✅ largely covered in Phase 2 admin dashboard
- Phase 5 (Polish): 🔜 Planned — charts, notifications, mobile refinements
