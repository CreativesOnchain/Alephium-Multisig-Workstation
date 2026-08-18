# Alephium Native Multisig Contract Operations Engine & Workstation

An open-source, zero-custody TypeScript transaction engine and CLI workstation enabling fixed-group Alephium **P2MPKH (Pay to Multi-Public-Key-Hash)** accounts to construct, independently verify, sign, assemble, and execute typed Ralph smart contract calls through unmodified public nodes.

---

## ⚡ Overview & The Solved Problem

Alephium natively supports P2MPKH multisig accounts for simple transfers and Ralph contract calls from single-key accounts (`P2PKH`). However, existing public tooling lacks an end-to-end deterministic pipeline for funding and executing Ralph `TxScript` calls from a multi-signature account.

This workstation bridges that exact gap:
1. **Deterministic Intent Proposal**: The proposer compiles the typed contract call, queries live UTXOs, sets exact gas parameters, and generates a portable `intent.json` bundle.
2. **Signer-Side Independent Reconstruction**: Each signer loads `intent.json`, independently recompiles Ralph bytecode from typed arguments, reconstructs the `UnsignedTx` binary payload from scratch, and cryptographically signs the derived `txId` **only if** the locally reconstructed transaction matches the proposal byte-for-byte.
3. **Quorum Assembly & Fail-Closed Submission**: Collects $M$-of-$N$ signatures, enforces canonical public key ordering in the P2MPKH unlock script, submits the transaction to the node, and polls until confirmed on-chain (`scriptExecutionOk: true`).
4. **Tamper-Resistance**: Any modification to method arguments, gas price, dust, outputs, or contract IDs immediately changes the transaction hash (`txId`), invalidating all prior signatures.
5. **Live State Verification**: Queries on-chain contract state directly from the network to confirm state transitions authorized by the multisig account.

---

## 🌐 Canonical Testnet Proof Run

| Parameter | On-Chain Value | Explorer Link |
| :--- | :--- | :--- |
| **Network** | Alephium Testnet (`wallet-v20.testnet.alephium.org`) | — |
| **P2MPKH Multisig Address** | `WyYR4VhAn4ZYJJg9KgQHYMyRUVTEg4DWsqCbvh9SFuxsPQUrPn2zLD3KpHQ5UvQCxYg6L1jnWi2v76V6wYM9mecsFfSjv2si7UdQ82xLrY6KDSbGzMUMLDq2YMzkVsiWW6ea2m` | [View Address](https://testnet.alephium.org/addresses/WyYR4VhAn4ZYJJg9KgQHYMyRUVTEg4DWsqCbvh9SFuxsPQUrPn2zLD3KpHQ5UvQCxYg6L1jnWi2v76V6wYM9mecsFfSjv2si7UdQ82xLrY6KDSbGzMUMLDq2YMzkVsiWW6ea2m) |
| **Deployment Transaction** | `fb7eed06635b756e6caf5ea5067498ee7ebd9d8b3d84d7bbae30a011291c5bd6` | [View Deployment](https://testnet.alephium.org/transactions/fb7eed06635b756e6caf5ea5067498ee7ebd9d8b3d84d7bbae30a011291c5bd6) |
| **Deployed Contract** | `vY3rTEueuyQJtFfEdf9Qs8Q9xppHJ412Uk6XCMK4doJX` | [View Contract](https://testnet.alephium.org/addresses/vY3rTEueuyQJtFfEdf9Qs8Q9xppHJ412Uk6XCMK4doJX) |
| **Multisig Contract-Call Tx** | `4688e44492897354fd7dd3832410f2b03bf18da6c6797f645cbaf1cd931e54a6` | [View Transaction](https://testnet.alephium.org/transactions/4688e44492897354fd7dd3832410f2b03bf18da6c6797f645cbaf1cd931e54a6) |
| **Confirmation Block** | `000010f1d22db823c90071fe9526c4abe1abcbfdd154baa4582f3c949791c3b0` | — |
| **On-Chain State Transition** | `AdminCounter.value: 0 ➔ 42` | — |

---

## 🛠️ Architecture

```
.
├── contracts/
│   ├── AdminCounter.ral           # Stateful Ralph contract with admin authentication
│   └── SetValueTxScript.ral       # Ralph TxScript for invoking AdminCounter.setValue
├── artifacts/                     # Generated Ralph ABI JSONs and TypeScript bindings
├── scripts/
│   ├── common/
│   │   ├── multisig.ts            # P2MPKH address derivation & group alignment
│   │   ├── tx-engine.ts           # From-scratch TxScript builder & independent reconstruction
│   │   ├── types.ts               # JSON schema definitions (IntentBundle, SignatureBundle)
│   │   └── config.ts              # Network RPC & default parameters
│   ├── generate-keys.ts           # Generates 3 persistent Group-0 key pairs
│   ├── create-multisig.ts         # Derives 2-of-3 P2MPKH address (reuses keys if present)
│   ├── deploy-fixture.ts          # Deploys AdminCounter contract with multisig as admin
│   ├── build-call.ts              # Builds Ralph TxScript with live UTXOs → example-intent.json
│   ├── sign-intent.ts             # Signer workstation: independently reconstructs and signs
│   ├── assemble-submit.ts         # Quorum validator, P2MPKH unlock builder, fail-closed broadcaster
│   └── verify-result.ts           # Verification suite: on-chain state query & tamper proofs
├── test/
│   ├── multisig-tx.test.ts        # Unit & integration test suite
│   └── tamper-resistance.test.ts  # Tamper-resistance verification tests
└── fixtures/                      # Runtime-generated files (gitignored where sensitive)
    ├── signer-keys.json           # ⚠ Local test private keys — gitignored, never committed
    ├── multisig-config.json       # Public multisig parameters
    ├── contract-deployment.json   # Real on-chain deployment record
    ├── example-intent.json        # Portable intent bundle
    ├── example-signature-1.json   # Signer 0 signature bundle
    ├── example-signature-2.json   # Signer 1 signature bundle
    └── execution-receipt.json     # Final confirmed execution receipt
```

---

## 📋 Prerequisites

| Requirement | Details |
|---|---|
| Node.js | v18+ |
| Network | Alephium Testnet (`https://wallet-v20.testnet.alephium.org`) |
| Testnet ALPH | Free from [faucet.testnet.alephium.org](https://faucet.testnet.alephium.org) |

---

## 🚀 Quick Start Guide

### 1. Install Dependencies & Compile Ralph Contracts
```bash
npm install
npm run compile
```

### 2. Generate Signer Keys & Derive Multisig Account
```bash
# Generate 3 Group-0 key pairs → saves to fixtures/signer-keys.json (gitignored)
npm run generate-keys

# Derive the 2-of-3 P2MPKH multisig address (reads from signer-keys.json)
npm run create-multisig
```

### 3. Fund Accounts via Alephium Testnet Faucet
Fund both the **Deployer / Signer 0 address** and the **P2MPKH Multisig address** using:
👉 [https://faucet.testnet.alephium.org](https://faucet.testnet.alephium.org)

### 4. Deploy Fixture Contract on Testnet
```bash
npm run deploy-fixture
```
*Deploys `AdminCounter` with the multisig account as authorized admin. Outputs `fixtures/contract-deployment.json`.*

### 5. Propose Contract Call Intent
```bash
npm run build-call -- --method setValue --args 42
```
*Queries live UTXOs from testnet and constructs `fixtures/example-intent.json`.*

### 6. Sign Independently with Two Signers
```bash
npm run sign-intent -- --signer 0
npm run sign-intent -- --signer 1
```
*Each signer independently reconstructs the transaction from raw intent fields, validates byte-for-byte, and signs.*

### 7. Assemble Quorum & Broadcast to Testnet
```bash
npm run assemble-submit
```
*Assembles canonical witness signatures, submits to node, and polls until confirmed on-chain (`scriptExecutionOk: true`).*

### 8. Verify Live On-Chain State & Tamper Invariants
```bash
npm run verify-result
```
*Queries the live contract state from the testnet node, confirming `value: 42`, and verifies tamper-resistance boundary conditions.*

---

## 🧪 Automated Tests

Run the complete Vitest test suite locally (zero network required):

```bash
npm test
```

| Suite | Tests | Description |
|---|---|---|
| `multisig-tx.test.ts` | 5 | Address derivation, Ralph bytecode generation, intent serialization, quorum assembly |
| `tamper-resistance.test.ts` | 4 | Argument tampering, gas price tampering, contract ID tampering, unauthorized key rejection |
| **Total** | **9** | All passing ✅ (100% success rate) |

---

## 🔒 Security & Key Management Disclosure

- **Local Test-Key Storage with Zero Remote Custody**: For CLI evaluation and testing, private keys are stored locally in `fixtures/signer-keys.json` (strictly gitignored and never committed or transmitted over networks). Production hardware wallet and browser extension signing integration are slated for the full funded roadmap.
- **No Blind Signing**: Signers never sign raw opaque bytecode; transactions are reconstructed from scratch from typed parameter schemas and verified byte-for-byte against the proposal.
- **Strict Canonical Witness Ordering**: Signatures and public keys are validated against the multisig policy and sorted into canonical witness structures (`KeyWithIndex[]`).
- **Cryptographic Non-Repudiation**: Every intent bundle deterministically binds network ID, contract address, code hash, method name, typed arguments, gas price, and input outpoints.

---

## 📜 License

MIT
