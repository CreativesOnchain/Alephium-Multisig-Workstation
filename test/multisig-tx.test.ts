import { describe, it, expect } from 'vitest'
import {
  generateGroupAlignedMultisig,
  deriveP2MPKHAddress,
  getPublicKeyFromPrivateKey
} from '../scripts/common/multisig'
import {
  buildAdminCounterSetValueBytecode,
  buildUnsignedMultisigContractTx,
  reconstructAndVerifyIntent,
  verifySignatureBundle,
  assembleMultisigPayload
} from '../scripts/common/tx-engine'
import { utils } from '@alephium/web3'

describe('Alephium Native P2MPKH Multisig Engine', () => {
  it('should derive a valid 2-of-3 P2MPKH address aligned with Group 0', () => {
    const { config, privateKeys } = generateGroupAlignedMultisig(0, 2, 3)

    expect(config.group).toBe(0)
    expect(config.threshold).toBe(2)
    expect(config.totalSigners).toBe(3)
    expect(config.signers.length).toBe(3)
    expect(privateKeys.length).toBe(3)
    expect(config.address.length).toBeGreaterThan(40)

    // Verify derived pubkeys match private keys
    config.signers.forEach((s, idx) => {
      const derivedPub = getPublicKeyFromPrivateKey(privateKeys[idx])
      expect(s.publicKey).toBe(derivedPub)
    })
  })

  it('should generate deterministic Ralph TxScript bytecode for AdminCounter.setValue', () => {
    const contractId = '00'.repeat(32)
    const { bytecodeHex, codeHash } = buildAdminCounterSetValueBytecode(contractId, 42n)

    expect(bytecodeHex).toBeDefined()
    expect(codeHash).toBeDefined()
    expect(codeHash.length).toBe(64) // 32 bytes hex

    // Check that different value produces different bytecode
    const res2 = buildAdminCounterSetValueBytecode(contractId, 100n)
    expect(res2.bytecodeHex).not.toBe(bytecodeHex)
    expect(res2.codeHash).not.toBe(codeHash)
  })

  it('should construct an unsigned multisig transaction and verify byte-for-byte local reconstruction', () => {
    const { config, privateKeys } = generateGroupAlignedMultisig(0, 2, 3)
    const contractId = '11'.repeat(32)

    const utxos = [
      {
        txId: '22'.repeat(32),
        outputIndex: 0,
        amount: '2000000000000000000',
        hint: 0
      }
    ]

    const intent = buildUnsignedMultisigContractTx({
      networkId: 1, // testnet
      nodeUrl: 'https://wallet-v20.testnet.alephium.org',
      multisigConfig: config,
      contractId,
      method: 'setValue',
      args: [{ name: 'newValue', type: 'U256', value: '42' }],
      utxos,
      signersToUse: [0, 1]
    })

    expect(intent.txId).toBeDefined()
    expect(intent.unsignedTxHex).toBeDefined()

    // Reconstruct locally
    const recon = reconstructAndVerifyIntent(intent)
    expect(recon.isValid).toBe(true)
    expect(recon.reconstructedTxId).toBe(intent.txId)
    expect(recon.reconstructedHex).toBe(intent.unsignedTxHex)
  })

  it('should collect independent signatures and assemble valid quorum payload', () => {
    const { config, privateKeys } = generateGroupAlignedMultisig(0, 2, 3)
    const contractId = '11'.repeat(32)

    const utxos = [
      {
        txId: '22'.repeat(32),
        outputIndex: 0,
        amount: '2000000000000000000',
        hint: 0
      }
    ]

    const intent = buildUnsignedMultisigContractTx({
      networkId: 1,
      nodeUrl: 'https://wallet-v20.testnet.alephium.org',
      multisigConfig: config,
      contractId,
      method: 'setValue',
      args: [{ name: 'newValue', type: 'U256', value: '42' }],
      utxos,
      signersToUse: [0, 1]
    })

    // Signer 0
    const sig0 = utils.sign(intent.txId, privateKeys[0])
    const bundle0 = {
      version: '1.0.0' as const,
      txId: intent.txId,
      signerIndex: 0,
      publicKey: config.signers[0].publicKey,
      signature: sig0,
      signedAt: Date.now()
    }

    // Signer 1
    const sig1 = utils.sign(intent.txId, privateKeys[1])
    const bundle1 = {
      version: '1.0.0' as const,
      txId: intent.txId,
      signerIndex: 1,
      publicKey: config.signers[1].publicKey,
      signature: sig1,
      signedAt: Date.now()
    }

    expect(verifySignatureBundle(intent, bundle0).isValid).toBe(true)
    expect(verifySignatureBundle(intent, bundle1).isValid).toBe(true)

    // Assemble payload
    const assembled = assembleMultisigPayload(intent, [bundle0, bundle1])
    expect(assembled.unsignedTx).toBe(intent.unsignedTxHex)
    expect(assembled.signatures).toEqual([sig0, sig1])
    expect(assembled.orderedSigners.map((s) => s.signerIndex)).toEqual([0, 1])
  })

  it('should reject duplicate signatures or insufficient quorum', () => {
    const { config, privateKeys } = generateGroupAlignedMultisig(0, 2, 3)
    const contractId = '11'.repeat(32)

    const intent = buildUnsignedMultisigContractTx({
      networkId: 1,
      nodeUrl: 'https://wallet-v20.testnet.alephium.org',
      multisigConfig: config,
      contractId,
      method: 'setValue',
      args: [{ name: 'newValue', type: 'U256', value: '42' }],
      utxos: [{ txId: '22'.repeat(32), outputIndex: 0, amount: '1000000000000000000', hint: 0 }],
      signersToUse: [0, 1]
    })

    const sig0 = utils.sign(intent.txId, privateKeys[0])
    const bundle0 = {
      version: '1.0.0' as const,
      txId: intent.txId,
      signerIndex: 0,
      publicKey: config.signers[0].publicKey,
      signature: sig0,
      signedAt: Date.now()
    }

    // Only 1 signature (insufficient for 2-of-3)
    expect(() => assembleMultisigPayload(intent, [bundle0])).toThrow(/Insufficient signatures/)

    // Duplicate signature (Signer 0 twice)
    expect(() => assembleMultisigPayload(intent, [bundle0, bundle0])).toThrow(/Duplicate signature/)
  })
})
