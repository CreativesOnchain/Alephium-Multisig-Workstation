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

## 🧠 How the Architecture Works

```
 ┌────────────────┐      ┌─────────────────────────┐      ┌─────────────────────────┐
 │ 1. PROPOSER    │      │ 2. SIGNER WORKSTATIONS  │      │ 3. ASSEMBLER & NODE     │
 │                │      │                         │      │                         │
 │ • Fetches live │      │ • Loads intent.json     │      │ • Validates quorum      │
 │   UTXOs        │─────▶│ • Rebuilds UnsignedTx   │─────▶│ • Orders signatures     │
 │ • Builds       │      │   from scratch          │      │ • Submits to Testnet    │
 │   intent.json  │      │ • Signs derived txId    │      │ • Polls confirmation    │
 └────────────────┘      └─────────────────────────┘      └─────────────────────────┘
                                                                       │
                                                                       ▼
                                                          ┌─────────────────────────┐
                                                          │ 4. ON-CHAIN STATE       │
                                                          │                         │
                                                          │ • AdminCounter checks:  │
                                                          │   caller == admin ✅    │
                                                          │ • value: 0 ➔ 42         │
                                                          └─────────────────────────┘
```

---

## 🌐 Canonical Testnet Proof Run

Every step of this workstation was executed and verified live on **Alephium Testnet**:

| Parameter | On-Chain Value | Explorer Link |
| :--- | :--- | :--- |
| **Network** | Alephium Testnet (`https://wallet-v20.testnet.alephium.org`) | — |
| **Multisig Policy** | 2-of-3 Threshold (`Group 0`) | — |
| **P2MPKH Multisig Address** | `WyYR4VhAn4ZYJJg9KgQHYMyRUVTEg4DWsqCbvh9SFuxsPQUrPn2zLD3KpHQ5UvQCxYg6L1jnWi2v76V6wYM9mecsFfSjv2si7UdQ82xLrY6KDSbGzMUMLDq2YMzkVsiWW6ea2m` | [View Address](https://testnet.alephium.org/addresses/WyYR4VhAn4ZYJJg9KgQHYMyRUVTEg4DWsqCbvh9SFuxsPQUrPn2zLD3KpHQ5UvQCxYg6L1jnWi2v76V6wYM9mecsFfSjv2si7UdQ82xLrY6KDSbGzMUMLDq2YMzkVsiWW6ea2m) |
| **Deployment Transaction** | `3b0c3be914026c311c03966aa345febbbb9cc587fe219795ef9b82f1ca218b46` | [View Deployment](https://testnet.alephium.org/transactions/3b0c3be914026c311c03966aa345febbbb9cc587fe219795ef9b82f1ca218b46) |
| **Deployed Contract** | `x82HWmpU9mNKrRRLfyw1ijA2SiLsx9DrJJJnQt1xeKm9` | [View Contract](https://testnet.alephium.org/addresses/x82HWmpU9mNKrRRLfyw1ijA2SiLsx9DrJJJnQt1xeKm9) |
| **Target Contract ID** | `32ff4c9b1e57c15145d8f574ee6562b826e976fc9ebe68a3d46ea379e23c4000` | — |
| **Multisig Contract-Call Tx** | `517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8` | [View Transaction](https://testnet.alephium.org/transactions/517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8) |
| **Confirmation Block** | `000003c7efd1217752064f3c994ccbc535ce8f5b23ba52c5ab10ccbb2e9f41e0` | — |
| **On-Chain State Transition** | `AdminCounter.value: 0 ➔ 42` (authorized by multisig admin) | — |

---

## 🔍 Live On-Chain Verification Output (`npm run verify-result`)

Running `npm run verify-result` executes a complete 5-layer audit against the live Alephium Testnet node:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Alephium Native Multisig Workstation Verification Suite  
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

━━━ TEST 1: Live On-Chain State Verification ━━━━━━━━━━━━━━
Querying on-chain state for contract x82HWmpU9mNKrRRLfyw1ijA2SiLsx9DrJJJnQt1xeKm9 via https://wallet-v20.testnet.alephium.org...
  On-Chain Value : 42
  On-Chain Admin : WyYR4VhAn4ZYJJg9KgQHYMyRUVTEg4DWsqCbvh9SFuxsPQUrPn2zLD3KpHQ5UvQCxYg6L1jnWi2v76V6wYM9mecsFfSjv2si7UdQ82xLrY6KDSbGzMUMLDq2YMzkVsiWW6ea2m
✅ Live On-Chain State Verified: Value successfully transitioned to 42 with multisig admin authorization.

━━━ TEST 2: Genuine Signer Intent Reconstruction ━━━━━━━━━━
✅ Independent Reconstruction: Matched proposal byte-for-byte.
   Reconstructed TxID : 517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8

━━━ TEST 3: Cryptographic Signature Validation ━━━━━━━━━━━
✅ Signer 0 Signature: VALID (Cryptographically verified against PubKey & TxID)
✅ Signer 1 Signature: VALID (Cryptographically verified against PubKey & TxID)

━━━ TEST 4: Tamper-Resistance Boundary Proofs ━━━━━━━━━━━━━
Original Proposal: AdminCounter.setValue(42)
Original TxID    : 517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8

[Scenario A] Mutating argument to setValue(100)...
  Tampered TxID : b8b6687bcf7f4d08317b8f8078a21f9585ed6b9aaa1c0e3193f8dbc6642217b5
  Signer 0 on Tampered Tx: REJECTED ✅
  Signer 1 on Tampered Tx: REJECTED ✅

[Scenario B] Mutating gas price by +1 attoALPH...
  Gas-Tampered TxID: b1bc039c79742e0a9e52f72d83c808756a0bf5d6c764819f518bdaf0a0205313
  Signer 0 on Gas-Tampered Tx: REJECTED ✅

✅ Tamper-Resistance Invariants Proven: Any modification to call arguments, code hash, or gas parameters immediately invalidates all signatures.

━━━ TEST 5: Execution Receipt Verification ━━━━━━━━━━━━━━━━
  Status          : CONFIRMED
  Transaction ID  : 517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8
  Block Hash      : 000003c7efd1217752064f3c994ccbc535ce8f5b23ba52c5ab10ccbb2e9f41e0
  Target Contract : 32ff4c9b1e57c15145d8f574ee6562b826e976fc9ebe68a3d46ea379e23c4000
  Method Executed : setValue([{"name":"newValue","type":"U256","value":"42"}])
  Signatures Used : Signer[0], Signer[1]
  Explorer Link   : https://testnet.alephium.org/transactions/517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  🎉 All Canonical Verification & Tamper Checks Passed!
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## 🛠️ Architecture & File Structure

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

## 🚀 How to Use It (Step-by-Step Guide)

### Step 1: Install & Compile
```bash
# Clone the repository
git clone https://github.com/CreativesOnchain/Alephium-Multisig-Workstation.git
cd Alephium-Multisig-Workstation

# Install dependencies and compile Ralph contracts
npm install
npm run compile
```

### Step 2: Generate Signer Keys & Derive Multisig Account
```bash
# 1. Generate 3 Group-0 key pairs → saves to fixtures/signer-keys.json (gitignored)
npm run generate-keys

# 2. Derive the 2-of-3 P2MPKH multisig address (reads from signer-keys.json)
npm run create-multisig
```
*Outputs the derived P2MPKH address and individual signer public keys to `fixtures/multisig-config.json`.*

### Step 3: Fund Accounts via Alephium Testnet Faucet
Before deploying or transacting on Testnet, request free ALPH from:
👉 **[https://faucet.testnet.alephium.org](https://faucet.testnet.alephium.org)**

Fund both:
- **Deployer Address (Signer 0)** — pays the deployment fee for `AdminCounter`.
- **P2MPKH Multisig Address** — pays transaction fees for contract calls.

### Step 4: Deploy the Fixture Smart Contract
```bash
npm run deploy-fixture
```
- Deploys `AdminCounter.ral` to Testnet with initial state `value: 0`.
- Configures the **P2MPKH multisig address as authorized admin**.
- Polls until confirmed on-chain and writes `fixtures/contract-deployment.json`.

### Step 5: Build Contract-Call Proposal Intent
```bash
npm run build-call -- --method setValue --args 42
```
- Queries live spendable UTXOs for the multisig address from Testnet.
- Compiles the `SetValue` Ralph script with parameter `42`.
- Outputs the portable proposal bundle to `fixtures/example-intent.json`.

### Step 6: Sign Independently with Threshold Signers
```bash
# Signer 0 reviews, independently rebuilds from raw fields, and signs:
npm run sign-intent -- --signer 0

# Signer 1 reviews, independently rebuilds from raw fields, and signs:
npm run sign-intent -- --signer 1
```
- Each signer verifies that the local from-scratch reconstruction matches byte-for-byte.
- Generates `fixtures/example-signature-1.json` and `fixtures/example-signature-2.json`.

### Step 7: Assemble Quorum & Broadcast to Testnet
```bash
npm run assemble-submit
```
- Validates quorum (2-of-3 threshold).
- Sorts signatures canonically into the P2MPKH unlock script.
- Broadcasts transaction to the node, polls until confirmed on-chain (`scriptExecutionOk: true`), and writes `fixtures/execution-receipt.json`.

### Step 8: Verify On-Chain State & Tamper Invariants
```bash
npm run verify-result
```
- Queries the live contract on Alephium Testnet to confirm `value` has changed to `42`.
- Runs automated tamper-resistance tests verifying signature invalidation upon parameter alteration.

---

### ⚡ One-Command Full Flow (`npm run e2e`)

Once your accounts are funded on Testnet, you can run the entire workflow (Steps 4 through 8) in a single command:

```bash
npm run e2e
```

---

## 🧪 Automated Unit & Integration Tests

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
