import {
  AddressType,
  addressFromLockupScript,
  groupOfAddress,
  hexToBinUnsafe,
  binToHex,
  TOTAL_NUMBER_OF_GROUPS,
  PrivateKey
} from '@alephium/web3'
import { blake2b } from '@noble/hashes/blake2b'
import { secp256k1 } from '@noble/curves/secp256k1'
import { MultisigConfig, MultisigSignerConfig } from './types'

export function getPublicKeyHash(publicKeyHex: string): Uint8Array {
  const pubKeyBytes = hexToBinUnsafe(publicKeyHex)
  return blake2b(pubKeyBytes, { dkLen: 32 })
}

export function deriveP2MPKHAddress(
  publicKeysHex: string[],
  threshold: number
): { address: string; group: number } {
  if (threshold <= 0 || threshold > publicKeysHex.length) {
    throw new Error(`Invalid threshold ${threshold} for ${publicKeysHex.length} keys`)
  }

  const publicKeyHashes = publicKeysHex.map((pk) => getPublicKeyHash(pk))
  const lockupScript = {
    kind: 'P2MPKH' as const,
    value: {
      m: threshold,
      publicKeyHashes
    }
  }

  const address = addressFromLockupScript(lockupScript)
  const group = groupOfAddress(address)
  return { address, group }
}

export function generatePrivateKey(): string {
  const privKeyBytes = secp256k1.utils.randomPrivateKey()
  return binToHex(privKeyBytes)
}

export function getPublicKeyFromPrivateKey(privateKeyHex: string): string {
  const privBytes = hexToBinUnsafe(privateKeyHex)
  const pubBytes = secp256k1.getPublicKey(privBytes, true) // compressed 33 bytes
  return binToHex(pubBytes)
}

/**
 * Derives a deterministic set of N signers whose 2-of-N P2MPKH falls in targetGroup.
 */
export function generateGroupAlignedMultisig(
  targetGroup: number = 0,
  threshold: number = 2,
  totalSigners: number = 3,
  seedPrefix: string = 'alephium-multisig-signer'
): { config: MultisigConfig; privateKeys: string[] } {
  if (targetGroup < 0 || targetGroup >= TOTAL_NUMBER_OF_GROUPS) {
    throw new Error(`Invalid targetGroup: ${targetGroup}`)
  }

  let attempt = 0
  while (true) {
    const privateKeys: string[] = []
    const signers: MultisigSignerConfig[] = []
    const publicKeysHex: string[] = []

    for (let i = 0; i < totalSigners; i++) {
      const entropy = blake2b(
        Buffer.from(`${seedPrefix}-${targetGroup}-${attempt}-${i}-${Date.now()}`),
        { dkLen: 32 }
      )
      const privHex = binToHex(entropy)
      const pubHex = getPublicKeyFromPrivateKey(privHex)
      privateKeys.push(privHex)
      publicKeysHex.push(pubHex)
      signers.push({
        index: i,
        publicKey: pubHex,
        address: '' // will populate after group check
      })
    }

    const { address, group } = deriveP2MPKHAddress(publicKeysHex, threshold)
    if (group === targetGroup) {
      const config: MultisigConfig = {
        threshold,
        totalSigners,
        group,
        address,
        signers
      }
      return { config, privateKeys }
    }
    attempt++
  }
}
