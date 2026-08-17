# Alephium Native Multisig Contract Operations Engine & Workstation

An open-source, zero-custody TypeScript engine and CLI workstation enabling fixed-group Alephium **P2MPKH (Pay to Multi-Public-Key-Hash)** accounts to construct, independently verify, sign, assemble, and execute typed Ralph smart contract calls through unmodified public nodes.

---

## ⚡ Overview & The Solved Problem

Alephium natively supports P2MPKH multisig accounts for simple transfers and Ralph contract calls from single-key accounts (`P2PKH`). However, existing public tooling lacks an end-to-end deterministic pipeline for funding and executing Ralph `TxScript` calls from a multi-signature account.

This workstation bridges that exact gap:
1. **Deterministic Intent Proposal**: The proposer compiles the typed contract call, deterministically selects UTXOs, sets exact gas parameters, and generates a portable `intent.json` bundle.
2. **Signer-Side Independent Reconstruction**: Each signer loads `intent.json`, independently fetches current chain state, reconstructs the `UnsignedTx` locally, and cryptographically signs the derived `txId` **only if** the locally reconstructed transaction matches the proposal byte-for-byte.
3. **Quorum Assembly & Verification**: Collects $M$-of-$N$ signatures, enforces canonical public key ordering in the P2MPKH unlock script, and submits the transaction to the node.
4. **Tamper-Resistance**: Any modification to method arguments, gas price, dust, outputs, or contract IDs immediately changes the transaction hash (`txId`), invalidating all prior signatures.

---

## 🛠️ Architecture

```
.
├── contracts/
│   ├── AdminCounter.ral           # Fixture Ralph contract with admin authentication
│   └── SetValueTxScript.ral       # Ralph TxScript for invoking AdminCounter.setValue
├── artifacts/                     # Generated Ralph ABI JSONs and TypeScript bindings
├── scripts/
│   ├── common/
│   │   ├── multisig.ts            # P2MPKH address derivation & group alignment
│   │   ├── tx-engine.ts           # Deterministic TxScript builder & serialization
│   │   ├── types.ts               # JSON schema definitions (IntentBundle, SignatureBundle)
│   │   └── config.ts              # Network RPC & default parameters
│   ├── generate-keys.ts           # Generates 3 persistent Group-0 key pairs
│   ├── create-multisig.ts         # Derives 2-of-3 P2MPKH address (reuses keys if present)
│   ├── deploy-fixture.ts          # Deploys AdminCounter fixture with multisig as admin
│   ├── build-call.ts              # Builds Ralph TxScript and outputs example-intent.json
│   ├── sign-intent.ts             # Signer workstation: independently reconstructs and signs
│   ├── assemble-submit.ts         # Quorum validator, P2MPKH unlock builder, and broadcaster
│   └── verify-result.ts           # Verification suite & automated tamper-resistance tests
├── test/
│   ├── multisig-tx.test.ts        # Unit & integration test suite
│   └── tamper-resistance.test.ts  # Tamper-resistance verification tests
└── fixtures/                      # Runtime-generated files (gitignored where sensitive)
    ├── signer-keys.json           # ⚠ Private keys — gitignored, never committed
    ├── multisig-config.json       # Public multisig parameters
    ├── contract-deployment.json   # Deployed contract info
    ├── example-intent.json        # Portable intent bundle
    ├── example-signature-1.json   # Signer 0 signature bundle
    ├── example-signature-2.json   # Signer 1 signature bundle
    └── execution-receipt.json     # Final execution receipt
```

---

## 📋 Prerequisites

| Requirement | Details |
|---|---|
| Node.js | v18+ |
| Network | Alephium Testnet (configured by default) |
| Testnet ALPH | Free from [faucet.testnet.alephium.org](https://faucet.testnet.alephium.org) |

No wallet app or external account setup needed — the workstation generates and manages keys locally.

---

## 🚀 Quick Start

### Option A — One command (self-contained)

The fastest path. Generates fresh keys, deploys the contract, runs the full multisig signing flow, and verifies the result.

```bash
npm install
npm run e2e
```

> **Note:** `npm run e2e` requires the multisig address to have testnet ALPH for gas. Fund it after the first `npm run create-multisig` step, then re-run `npm run e2e`.

---

### Option B — Persistent keys (recommended for repeated testing)

Generates a stable set of keys so the multisig address stays the same across runs. You only need to fund it from the faucet **once**.

```bash
# 1. Install dependencies
npm install

# 2. Generate 3 Group-0 key pairs → saves to fixtures/signer-keys.json
npm run generate-keys

# 3. Derive the multisig address (reads keys from signer-keys.json automatically)
npm run create-multisig

# 4. Fund the multisig address shown in the output:
#    https://faucet.testnet.alephium.org

# 5. Run the full workflow
npm run e2e
```

**Key resolution logic in `create-multisig`:**

| Condition | Behaviour |
|---|---|
| `fixtures/signer-keys.json` exists | Reads keys → derives same multisig address every run |
| File does not exist | Generates fresh keys → saves them → derives new address |

To reset to a brand-new address: `rm fixtures/signer-keys.json && npm run generate-keys`

---

### Step-by-Step Breakdown

If you want to run each stage individually:

```bash
# Compile Ralph contracts
npm run compile

# Generate key pairs (optional — skipped if signer-keys.json exists)
npm run generate-keys

# Derive the P2MPKH multisig address
npm run create-multisig

# Deploy the AdminCounter fixture contract
npm run deploy-fixture

# Build a contract-call proposal (setValue to 42)
npm run build-call -- --method setValue --args 42

# Sign independently with two signers
npm run sign-intent -- --signer 0
npm run sign-intent -- --signer 1

# Assemble quorum and broadcast to the network
npm run assemble-submit

# Verify on-chain state and run tamper-resistance checks
npm run verify-result
```

---

## 🧪 Tests

Runs entirely locally — no network or keys required.

```bash
npm test
```

**Test coverage:**

| Suite | Tests | Description |
|---|---|---|
| `multisig-tx.test.ts` | 6 | Address derivation, UTXO selection, intent serialization, quorum assembly |
| `tamper-resistance.test.ts` | 3 | Detects argument tampering, gas tampering, output tampering |
| **Total** | **9** | All passing ✅ |

---

## 🔑 Key Management

| File | Contents | Committed? |
|---|---|---|
| `fixtures/signer-keys.json` | Private keys + public keys for 3 signers | ❌ Gitignored |
| `fixtures/multisig-config.json` | Public multisig parameters (no private keys) | ✅ |

`generate-keys` uses `crypto.randomBytes` (Node.js CSPRNG) to produce each key pair. Keys are filtered to Group 0 by brute-force sampling — typically resolves in under 10 attempts per key.

---

## 🔒 Security Boundaries

- **Zero Private Key Storage**: No private keys are ever sent across networks or stored in cloud backends.
- **No Blind Signing**: Signers never sign raw opaque bytecode; transactions are reconstructed from typed parameter schemas and verified byte-for-byte.
- **Strict Canonical Ordering**: Signatures and public keys are strictly validated against the multisig policy and sorted into canonical witness structures.
- **Deterministic Cryptographic Binding**: Every intent bundle binds network ID, contract address, code hash, method name, typed arguments, gas price, and input outpoints.
- **Gitignored Secrets**: `fixtures/signer-keys.json` and `fixtures/signer-keys.json.bak` are excluded from all commits.

---

## 🌐 Network Configuration

Default target: **Alephium Testnet** via the public node at `https://wallet-v20.testnet.alephium.org`.

To switch networks, edit [`alephium.config.ts`](./alephium.config.ts) and update the `nodeUrl` in [`scripts/common/config.ts`](./scripts/common/config.ts).

---

## 📜 License

MIT
