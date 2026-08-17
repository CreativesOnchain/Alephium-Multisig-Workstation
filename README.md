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
│   ├── create-multisig.ts         # Generates 2-of-3 P2MPKH in target group (Group 0)
│   ├── deploy-fixture.ts          # Deploys AdminCounter fixture with multisig as admin
│   ├── build-call.ts              # Builds Ralph TxScript and outputs example-intent.json
│   ├── sign-intent.ts             # Signer workstation: independently reconstructs and signs
│   ├── assemble-submit.ts         # Quorum validator, P2MPKH unlock builder, and broadcaster
│   └── verify-result.ts           # Verification suite & automated tamper-resistance tests
├── test/
│   ├── multisig-tx.test.ts        # Unit & integration test suite
│   └── tamper-resistance.test.ts  # Tamper-resistance verification tests
└── fixtures/
    ├── example-intent.json        # Portable intent bundle
    ├── example-signature-1.json   # Signer 0 signature bundle
    ├── example-signature-2.json   # Signer 1 signature bundle
    └── execution-receipt.json     # Final execution receipt
```

---

## 🚀 Quick Start & Reproduction Steps

### 1. Run Complete End-to-End Workflow in One Command
```bash
npm run e2e
```

Or execute step-by-step:

### 2. Install Dependencies & Compile Ralph Contracts
```bash
npm install
npm run compile
```

### 3. Generate Group-Aligned 2-of-3 P2MPKH Multisig
```bash
npm run create-multisig
```
*Outputs: `fixtures/multisig-config.json` and `fixtures/signer-keys.json`.*

### 4. Deploy Fixture Smart Contract (`AdminCounter`)
```bash
npm run deploy-fixture
```
*Outputs: `fixtures/contract-deployment.json`.*

### 5. Build Contract-Call Proposal (`setValue(42)`)
```bash
npm run build-call -- --method setValue --args 42
```
*Outputs: `fixtures/example-intent.json`.*

### 6. Sign with Two Independent Signers
```bash
npm run sign-intent -- --signer 0
npm run sign-intent -- --signer 1
```
*Outputs: `fixtures/example-signature-1.json` and `fixtures/example-signature-2.json`.*

### 7. Assemble Quorum & Submit Transaction
```bash
npm run assemble-submit
```
*Outputs: `fixtures/execution-receipt.json`.*

### 8. Run Verification & Tamper Resistance Checks
```bash
npm run verify-result
```

### 9. Run Automated Test Suite
```bash
npm test
```

---

## 🔒 Security Boundaries

- **Zero Private Key Storage**: No private keys are ever sent across networks or stored in cloud backends.
- **No Blind Signing**: Signers never sign raw opaque bytecode; transactions are reconstructed from typed parameter schemas and verified byte-for-byte.
- **Strict Canonical Ordering**: Signatures and public keys are strictly validated against the multisig policy and sorted into canonical witness structures.
- **Deterministic Cryptographic Binding**: Every intent bundle binds network ID, contract address, code hash, method name, typed arguments, gas price, and input outpoints.
