# TrustCart — Dev Test Accounts

> These accounts are created by the database seed (`npm run db:seed`).
> All use the same password: **Password1**
> App runs at: http://localhost:5173

---

## Alice Buyer
| Field    | Value                     |
|----------|---------------------------|
| Email    | alice@trustcart.dev       |
| Password | Password1                 |
| Roles    | BUYER, CLIENT             |
| Use for  | Creating escrows, funding, releasing, opening disputes |

---

## Bob Seller
| Field    | Value                     |
|----------|---------------------------|
| Email    | bob@trustcart.dev         |
| Password | Password1                 |
| Roles    | SELLER, FREELANCER        |
| Use for  | Counterparty on Alice's escrows — receives released funds |

---

## Carol Resolver (Admin)
| Field    | Value                     |
|----------|---------------------------|
| Email    | resolver@trustcart.dev    |
| Password | Password1                 |
| Roles    | ADMIN                     |
| Use for  | Dispute resolution — sees the **Disputes** page in the sidebar |

---

## Testnet Stellar Identities
| Alias     | Public Key                                           | Funded |
|-----------|------------------------------------------------------|--------|
| deployer  | GADC4CPIJWXNXYKWCNSVDHIDYV5GCKMRTW75S4NSGAKGWGQVYCCL2NWS | ✅ 10,000 XLM |
| resolver  | GCWXPCK7JPAIPBQQHDYLSYSF27UIJQNJCNC6W2CEN4PUNUAK7JBZ7W3R | ✅ 10,000 XLM |

Deployed contract: `CBMQ7Q5DMUTC2E3QBDO4L3WZ6BM4TWJ2CEJ3NT35QWG53LVJUS3P6H5K`

Explorer: https://lab.stellar.org/r/testnet/contract/CBMQ7Q5DMUTC2E3QBDO4L3WZ6BM4TWJ2CEJ3NT35QWG53LVJUS3P6H5K

---

## Suggested Test Flow

1. Sign in as **Alice** → Connect Varial/Freighter wallet (switch to Testnet)
2. Create a **Marketplace Escrow** → Title: `Test`, Amount: `5`, Seller: `bob@trustcart.dev`
3. Click **Fund Escrow** → approve in wallet → status becomes `FUNDED`
4. Click **Release Funds** → approve in wallet → status becomes `RELEASED`
5. Sign out → sign in as **Bob** → see the escrow in his list
6. Sign out → sign in as **Carol** → open **Disputes** in sidebar

---

> ⚠️ These are development accounts only. Never use on Mainnet.
