# Public Testnet Feasibility Proof & Verification Report

**Project**: Alephium Native Multisig Contract Operations Workstation  
**Status**: ✅ **Live Public Testnet Execution Confirmed & Verified**  
**Network**: Alephium Testnet (`https://wallet-v20.testnet.alephium.org`)  
**Node Version**: `v4.5.1` | **SDK Version**: `@alephium/web3 v3.0.5` | **CLI**: `@alephium/cli v3.0.5`

---

## 1. Executive Summary

This report documents the canonical public-testnet execution proving that an Alephium **2-of-3 fixed-group P2MPKH multisig account** (`Group 0`) successfully funded, constructed, independently verified, signed, assembled, and executed a typed Ralph smart contract call (`AdminCounter.setValue(42)`) through an unmodified public node.

All core success criteria have been verified on-chain and through automated cryptographic test suites:
- ✅ **Real Contract Deployment**: Deployed `AdminCounter` with the 2-of-3 P2MPKH account as authorized admin.
- ✅ **Strict Live UTXO Spend**: Spent genuine on-chain UTXOs funded via the Alephium Testnet Faucet.
- ✅ **Authentic Independent Reconstruction**: Recompiled Ralph bytecode and reconstructed the `UnsignedTx` from raw intent fields before signing.
- ✅ **Fail-Closed Quorum Submission**: Assembled canonical witness signatures and verified block confirmation (`scriptExecutionOk: true`).
- ✅ **Live State Transition**: Verified on-chain contract state transitioned from `value: 0` to `value: 42`.
- ✅ **Tamper-Resistance Invariants**: Demonstrated that mutating any method argument or gas parameter permanently invalidates existing signatures.

---

## 2. Canonical On-Chain Testnet Artifacts

| Parameter | On-Chain Value | Explorer Link |
| :--- | :--- | :--- |
| **Multisig Account Type** | Native `P2MPKH` (Fixed Group) | — |
| **Multisig Policy** | 2-of-3 Threshold (`Group 0`) | — |
| **P2MPKH Multisig Address** | `WyYR4VhAn4ZYJJg9KgQHYMyRUVTEg4DWsqCbvh9SFuxsPQUrPn2zLD3KpHQ5UvQCxYg6L1jnWi2v76V6wYM9mecsFfSjv2si7UdQ82xLrY6KDSbGzMUMLDq2YMzkVsiWW6ea2m` | [View Address](https://testnet.alephium.org/addresses/WyYR4VhAn4ZYJJg9KgQHYMyRUVTEg4DWsqCbvh9SFuxsPQUrPn2zLD3KpHQ5UvQCxYg6L1jnWi2v76V6wYM9mecsFfSjv2si7UdQ82xLrY6KDSbGzMUMLDq2YMzkVsiWW6ea2m) |
| **Signer 0 Public Key** | `02742aa6452badc29d21aecd8e4665ebc58e1a42389bbb0fd822e076b2b5465476` | — |
| **Signer 1 Public Key** | `03fc595c4bdbbd63f7fafdd82b3d4c91ed72dc2a75af2c175385ace0d8609aa5ff` | — |
| **Signer 2 Public Key** | `0306b8210eab64eaab31f31f375ddaacdcb53730b77c3e65db37ee6616b442edc7` | — |
| **Deployment Transaction ID** | `3b0c3be914026c311c03966aa345febbbb9cc587fe219795ef9b82f1ca218b46` | [View Deployment](https://testnet.alephium.org/transactions/3b0c3be914026c311c03966aa345febbbb9cc587fe219795ef9b82f1ca218b46) |
| **Target Contract ID** | `32ff4c9b1e57c15145d8f574ee6562b826e976fc9ebe68a3d46ea379e23c4000` | — |
| **Target Contract Address** | `x82HWmpU9mNKrRRLfyw1ijA2SiLsx9DrJJJnQt1xeKm9` | [View Contract](https://testnet.alephium.org/addresses/x82HWmpU9mNKrRRLfyw1ijA2SiLsx9DrJJJnQt1xeKm9) |
| **Target Method** | `AdminCounter.setValue(newValue: U256)` | — |
| **Call Argument** | `newValue = 42` | — |
| **TxScript Code Hash** | `7f4ab0b1f309840fc9faca0a4563bb8e6dab3580add38b5347634d15dbfd13a9` | — |
| **Contract-Call Transaction ID** | `517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8` | [View Tx](https://testnet.alephium.org/transactions/517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8) |
| **Confirmation Block Hash** | `000003c7efd1217752064f3c994ccbc535ce8f5b23ba52c5ab10ccbb2e9f41e0` | — |
| **On-Chain State Before** | `value = 0` | — |
| **On-Chain State After** | `value = 42` | — |

---

## 3. Independent Signer Reconstruction & Verification

During the signing workflow, Signer 0 and Signer 1 operated independently:
1. **Input**: Portable `fixtures/example-intent.json` containing proposal metadata and parameter bindings.
2. **From-Scratch Rebuilding**:
   - Recompiled `SetValueTxScript.ral` from typed parameter arguments.
   - Built fresh `P2MPKH` lockup script and canonical `KeyWithIndex[]` unlock script for Signers `[0, 1]`.
   - Reconstructed the `UnsignedTx` binary payload from raw parameters and computed the Blake2b-256 hash.
3. **Byte-for-Byte Comparison**:
   - Reconstructed `txId`: `517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8`
   - Proposed `txId`: `517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8`
   - **Verification**: Exact match (100% fidelity).
4. **Generated Cryptographic Signatures**:
   - **Signer 0**: `6e0998f75bf3ec7734c772132862ec4c1b51ecd72798bce6313078ef1777de4e63c0d34636e06f230883a2b67467525da69c2ca43534cd410c8066f5db1f8535`
   - **Signer 1**: `21fae6ec23101db3223484478eabd71d5d4de1e8f411d1d45a6e9a18905bae4b2b42287e464c90b7b3fa17270fe7e78ae9fd0013478f4ca736f7a05933c5bc13`

---

## 4. Tamper-Resistance Invariant Verification

To prove cryptographic non-repudiation, the verification suite executes automated tampering mutations:

```
[Scenario A: Argument Mutation]
Original: setValue(42)  → TxID: 517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8
Mutated:  setValue(100) → TxID: b8b6687bcf7f4d08317b8f8078a21f9585ed6b9aaa1c0e3193f8dbc6642217b5
Signer 0 Signature on Mutated Tx: REJECTED ✅
Signer 1 Signature on Mutated Tx: REJECTED ✅

[Scenario B: Gas Fee Mutation]
Original: 1,000,000,000,000 attoALPH → TxID: 517da0fa098f186b52f577fff647e78bc60cbbea92e37d7357fc1a002bc719b8
Mutated:  1,000,000,000,001 attoALPH → TxID: b1bc039c79742e0a9e52f72d83c808756a0bf5d6c764819f518bdaf0a0205313
Signer 0 Signature on Mutated Tx: REJECTED ✅
```

**Conclusion**: Any tampering with method parameters, contract code hashes, gas budgets, or output destinations changes the transaction hash and causes immediate cryptographic rejection.

---

## 5. Automated Test Suite Results

```bash
$ npm test

 ✓ test/tamper-resistance.test.ts (4 tests) 15ms
   ✓ should invalidate signatures if method arguments are tampered
   ✓ should invalidate signatures if gas amount or fee is modified
   ✓ should invalidate signatures if target contract ID is changed
   ✓ should reject a signature generated by an unauthorized key
 ✓ test/multisig-tx.test.ts (5 tests) 236ms
   ✓ should derive a valid 2-of-3 P2MPKH address aligned with Group 0
   ✓ should generate deterministic Ralph TxScript bytecode for AdminCounter.setValue
   ✓ should construct an unsigned multisig transaction and verify byte-for-byte local reconstruction
   ✓ should collect independent signatures and assemble valid quorum payload
   ✓ should reject duplicate signatures or insufficient quorum

Test Files  2 passed (2)
     Tests  9 passed (9)
```

---

## 6. How to Reproduce on Alephium Testnet

```bash
# 1. Clone repository & install dependencies
git clone https://github.com/CreativesOnchain/Alephium-Multisig-Workstation.git
cd Alephium-Multisig-Workstation
npm install
npm run compile

# 2. Derive 2-of-3 P2MPKH multisig account (or reuse persistent keys)
npm run create-multisig

# 3. Fund Deployer (Signer 0) and P2MPKH Multisig Address via faucet:
#    https://faucet.testnet.alephium.org

# 4. Deploy AdminCounter fixture contract to Testnet
npm run deploy-fixture

# 5. Propose contract call with real on-chain UTXOs
npm run build-call -- --method setValue --args 42

# 6. Sign independently with threshold signers
npm run sign-intent -- --signer 0
npm run sign-intent -- --signer 1

# 7. Assemble quorum & submit to Testnet node
npm run assemble-submit

# 8. Query live on-chain state transition & verify tamper resistance
npm run verify-result

# 9. Run automated test suite
npm test
```
