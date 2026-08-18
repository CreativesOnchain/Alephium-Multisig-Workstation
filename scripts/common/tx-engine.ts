import {
  codec,
  utils,
  hexToBinUnsafe,
  binToHex,
  addressFromLockupScript,
  addressFromContractId,
  groupOfAddress,
  buildScriptByteCode,
  TOTAL_NUMBER_OF_GROUPS
} from '@alephium/web3'
import { blake2b } from '@noble/hashes/blake2b'
import { SetValue } from '../../artifacts/ts/scripts'
import { getPublicKeyHash } from './multisig'
import {
  IntentBundleV1,
  MultisigConfig,
  SignatureBundle,
  UTXOInput,
  ExecutionReceipt
} from './types'

export function buildAdminCounterSetValueBytecode(
  contractId: string,
  newValue: bigint
): { bytecodeHex: string; codeHash: string } {
  const bytecodeHex = buildScriptByteCode(
    SetValue.script.bytecodeTemplate,
    { counter: contractId, newValue },
    SetValue.script.fieldsSig,
    SetValue.script.structs
  )
  const codeHash = binToHex(blake2b(hexToBinUnsafe(bytecodeHex), { dkLen: 32 }))
  return { bytecodeHex, codeHash }
}

export function buildP2MPKHLockupScript(publicKeysHex: string[], threshold: number) {
  const publicKeyHashes = publicKeysHex.map((pk) => getPublicKeyHash(pk))
  return {
    kind: 'P2MPKH' as const,
    value: {
      m: threshold,
      publicKeyHashes
    }
  }
}

export interface BuildMultisigCallParams {
  networkId: number
  nodeUrl: string
  multisigConfig: MultisigConfig
  contractId: string
  method: 'setValue'
  args: { name: string; type: string; value: string | number | boolean }[]
  utxos: {
    txId: string
    outputIndex: number
    amount: string
    hint?: number
    key?: string
  }[]
  gasAmount?: number
  gasPrice?: bigint
  signersToUse?: number[]
}

export function buildUnsignedMultisigContractTx(
  params: BuildMultisigCallParams
): IntentBundleV1 {
  const {
    networkId,
    nodeUrl,
    multisigConfig,
    contractId,
    method,
    args,
    utxos,
    gasAmount = 200000,
    gasPrice = 1000000000000n,
    signersToUse = [0, 1] // default threshold 2 signers
  } = params

  if (utxos.length === 0) {
    throw new Error('No UTXOs provided to fund the multisig transaction')
  }

  if (signersToUse.length < multisigConfig.threshold) {
    throw new Error(
      `Insufficient signers: provided ${signersToUse.length}, required threshold is ${multisigConfig.threshold}`
    )
  }

  // Validate args
  const newValueArg = args.find((a) => a.name === 'newValue' || a.name === 'value')
  if (!newValueArg) {
    throw new Error('Missing newValue argument for setValue call')
  }
  const newValue = BigInt(newValueArg.value.toString())

  // Generate Script bytecode
  const { bytecodeHex, codeHash } = buildAdminCounterSetValueBytecode(contractId, newValue)
  const scriptObj = codec.script.scriptCodec.decode(hexToBinUnsafe(bytecodeHex))

  // Build Multisig Lockup
  const publicKeysHex = multisigConfig.signers.map((s) => s.publicKey)
  const multisigLockup = buildP2MPKHLockupScript(publicKeysHex, multisigConfig.threshold)

  // Build UnlockScript for designated signers
  // P2MPKH unlock script contains KeyWithIndex for the threshold signers in order
  const sortedSignerIndices = [...signersToUse].sort((a, b) => a - b)
  const p2mpkhUnlockValue = sortedSignerIndices.map((idx) => {
    const signer = multisigConfig.signers.find((s) => s.index === idx)
    if (!signer) throw new Error(`Signer index ${idx} not found in multisig config`)
    return {
      publicKey: hexToBinUnsafe(signer.publicKey),
      index: idx
    }
  })

  // Inputs construction
  let totalInputAmount = 0n
  const inputs: any[] = []
  const utxoInputsList: UTXOInput[] = []

  for (let i = 0; i < utxos.length; i++) {
    const utxo = utxos[i]
    const amountBig = BigInt(utxo.amount)
    totalInputAmount += amountBig

    const hint = utxo.hint ?? multisigConfig.group
    const keyBytes = utxo.key ? hexToBinUnsafe(utxo.key) : hexToBinUnsafe(utxo.txId)

    const unlockScript =
      i === 0
        ? {
            kind: 'P2MPKH' as const,
            value: p2mpkhUnlockValue
          }
        : {
            kind: 'SameAsPrevious' as const,
            value: 'SameAsPrevious' as const
          }

    inputs.push({
      hint,
      key: keyBytes,
      unlockScript
    })

    utxoInputsList.push({
      txId: utxo.txId,
      outputIndex: utxo.outputIndex,
      amount: utxo.amount,
      hint,
      key: utxo.key,
      lockType: 'P2MPKH'
    })
  }

  const gasFee = BigInt(gasAmount) * gasPrice
  if (totalInputAmount <= gasFee) {
    throw new Error(
      `Insufficient funds: total inputs ${totalInputAmount.toString()} <= gas fee ${gasFee.toString()}`
    )
  }

  const changeAmount = totalInputAmount - gasFee

  // Fixed output: change back to multisig address
  const fixedOutputs = [
    {
      amount: changeAmount,
      lockTime: 0n,
      tokens: [],
      additionalData: new Uint8Array([]),
      lockupScript: multisigLockup
    }
  ]

  const unsignedTx = {
    version: 0,
    networkId,
    statefulScript: {
      kind: 'Some' as const,
      value: scriptObj
    },
    gasAmount,
    gasPrice,
    inputs,
    fixedOutputs
  }

  const encodedBytes = codec.unsignedTxCodec.encode(unsignedTx)
  const unsignedTxHex = binToHex(encodedBytes)
  const txId = binToHex(blake2b(encodedBytes, { dkLen: 32 }))

  const contractAddress = addressFromContractId(contractId)
  const contractGroup = groupOfAddress(contractAddress)

  const intent: IntentBundleV1 = {
    version: '1.0.0',
    timestamp: Date.now(),
    networkId: networkId === 1 ? 'testnet' : networkId === 0 ? 'mainnet' : 'devnet',
    nodeUrl,
    multisig: {
      address: multisigConfig.address,
      group: multisigConfig.group,
      threshold: multisigConfig.threshold,
      totalSigners: multisigConfig.totalSigners,
      publicKeys: publicKeysHex
    },
    target: {
      contractId,
      contractAddress,
      contractGroup,
      method,
      args
    },
    script: {
      bytecodeHex,
      codeHash
    },
    execution: {
      gasAmount,
      gasPrice: gasPrice.toString()
    },
    inputs: utxoInputsList,
    outputs: [
      {
        address: multisigConfig.address,
        amount: changeAmount.toString()
      }
    ],
    txId,
    unsignedTxHex
  }

  return intent
}

export function reconstructAndVerifyIntent(
  intent: IntentBundleV1
): {
  isValid: boolean
  reconstructedTxId: string
  reconstructedHex: string
  diff?: string
} {
  // 1. Verify and reconstruct stateful contract call script from typed args
  const newValueArg = intent.target.args.find((a) => a.name === 'newValue' || a.name === 'value')
  if (!newValueArg) {
    return {
      isValid: false,
      reconstructedTxId: '',
      reconstructedHex: '',
      diff: 'Missing newValue in target args'
    }
  }

  const { bytecodeHex, codeHash } = buildAdminCounterSetValueBytecode(
    intent.target.contractId,
    BigInt(newValueArg.value.toString())
  )

  if (bytecodeHex !== intent.script.bytecodeHex) {
    return {
      isValid: false,
      reconstructedTxId: '',
      reconstructedHex: '',
      diff: `Bytecode mismatch: reconstructed ${bytecodeHex} vs intent ${intent.script.bytecodeHex}`
    }
  }

  if (codeHash !== intent.script.codeHash) {
    return {
      isValid: false,
      reconstructedTxId: '',
      reconstructedHex: '',
      diff: `Code hash mismatch: reconstructed ${codeHash} vs intent ${intent.script.codeHash}`
    }
  }

  const scriptObj = codec.script.scriptCodec.decode(hexToBinUnsafe(bytecodeHex))

  // 2. Reconstruct P2MPKH Lockup Script from multisig policy
  const multisigLockup = buildP2MPKHLockupScript(
    intent.multisig.publicKeys,
    intent.multisig.threshold
  )

  // 3. Extract signer unlock ordering from input 0
  const decodedTx = codec.unsignedTxCodec.decode(hexToBinUnsafe(intent.unsignedTxHex))
  const firstInput = decodedTx.inputs[0]
  if (!firstInput || firstInput.unlockScript.kind !== 'P2MPKH') {
    return {
      isValid: false,
      reconstructedTxId: '',
      reconstructedHex: '',
      diff: 'First input does not contain a valid P2MPKH unlock script'
    }
  }

  const rawKeyWithIndices = firstInput.unlockScript.value as { publicKey: Uint8Array; index: number }[]
  if (rawKeyWithIndices.length < intent.multisig.threshold) {
    return {
      isValid: false,
      reconstructedTxId: '',
      reconstructedHex: '',
      diff: `Unlock script has ${rawKeyWithIndices.length} signers, threshold requires ${intent.multisig.threshold}`
    }
  }

  // Validate each signer against declared multisig public keys
  for (const signer of rawKeyWithIndices) {
    const expectedPub = intent.multisig.publicKeys[signer.index]
    const actualPub = binToHex(signer.publicKey)
    if (expectedPub !== actualPub) {
      return {
        isValid: false,
        reconstructedTxId: '',
        reconstructedHex: '',
        diff: `Unlock signer index ${signer.index} public key mismatch: expected ${expectedPub}, got ${actualPub}`
      }
    }
  }

  // 4. Reconstruct inputs from trusted intent parameters
  let totalInputAmount = 0n
  const reconstructedInputs: any[] = []

  for (let i = 0; i < intent.inputs.length; i++) {
    const inp = intent.inputs[i]
    totalInputAmount += BigInt(inp.amount)

    const keyBytes = inp.key ? hexToBinUnsafe(inp.key) : hexToBinUnsafe(inp.txId)
    const hint = inp.hint ?? intent.multisig.group

    const unlockScript =
      i === 0
        ? {
            kind: 'P2MPKH' as const,
            value: rawKeyWithIndices
          }
        : {
            kind: 'SameAsPrevious' as const,
            value: 'SameAsPrevious' as const
          }

    reconstructedInputs.push({
      hint,
      key: keyBytes,
      unlockScript
    })
  }

  // 5. Reconstruct gas, fee, and outputs
  const gasAmount = intent.execution.gasAmount
  const gasPrice = BigInt(intent.execution.gasPrice)
  const gasFee = BigInt(gasAmount) * gasPrice

  if (totalInputAmount <= gasFee) {
    return {
      isValid: false,
      reconstructedTxId: '',
      reconstructedHex: '',
      diff: `Insufficient input funds: ${totalInputAmount} <= gas fee ${gasFee}`
    }
  }

  const changeAmount = totalInputAmount - gasFee
  const fixedOutputs = [
    {
      amount: changeAmount,
      lockTime: 0n,
      tokens: [],
      additionalData: new Uint8Array([]),
      lockupScript: multisigLockup
    }
  ]

  const networkIdNum =
    intent.networkId === 'mainnet' ? 0 : intent.networkId === 'testnet' ? 1 : 2

  // 6. Build fresh UnsignedTx from independently reconstructed components
  const freshUnsignedTx = {
    version: 0,
    networkId: networkIdNum,
    statefulScript: {
      kind: 'Some' as const,
      value: scriptObj
    },
    gasAmount,
    gasPrice,
    inputs: reconstructedInputs,
    fixedOutputs
  }

  const reconstructedEncoded = codec.unsignedTxCodec.encode(freshUnsignedTx)
  const reconstructedHex = binToHex(reconstructedEncoded)
  const reconstructedTxId = binToHex(blake2b(reconstructedEncoded, { dkLen: 32 }))

  const matchesBytes = reconstructedHex === intent.unsignedTxHex
  const matchesTxId = reconstructedTxId === intent.txId

  if (!matchesBytes || !matchesTxId) {
    return {
      isValid: false,
      reconstructedTxId,
      reconstructedHex,
      diff: `Byte or hash mismatch: reconstructed txId ${reconstructedTxId} vs proposal txId ${intent.txId}`
    }
  }

  return {
    isValid: true,
    reconstructedTxId,
    reconstructedHex
  }
}

export function verifySignatureBundle(
  intent: IntentBundleV1,
  bundle: SignatureBundle
): { isValid: boolean; error?: string } {
  if (bundle.txId !== intent.txId) {
    return {
      isValid: false,
      error: `Signature txId ${bundle.txId} does not match intent txId ${intent.txId}`
    }
  }

  const signerPubHex = intent.multisig.publicKeys[bundle.signerIndex]
  if (!signerPubHex) {
    return {
      isValid: false,
      error: `Signer index ${bundle.signerIndex} out of bounds`
    }
  }

  if (bundle.publicKey !== signerPubHex) {
    return {
      isValid: false,
      error: `Bundle publicKey ${bundle.publicKey} does not match expected signer key ${signerPubHex}`
    }
  }

  const isValidSig = utils.verifySignature(intent.txId, bundle.publicKey, bundle.signature)
  if (!isValidSig) {
    return {
      isValid: false,
      error: `Cryptographic signature verification failed for signer ${bundle.signerIndex}`
    }
  }

  return { isValid: true }
}

export function assembleMultisigPayload(
  intent: IntentBundleV1,
  signatureBundles: SignatureBundle[]
): {
  unsignedTx: string
  signatures: string[]
  orderedSigners: { signerIndex: number; publicKey: string }[]
} {
  if (signatureBundles.length < intent.multisig.threshold) {
    throw new Error(
      `Insufficient signatures: got ${signatureBundles.length}, need ${intent.multisig.threshold}`
    )
  }

  // Check for duplicates
  const seenIndexes = new Set<number>()
  for (const b of signatureBundles) {
    if (seenIndexes.has(b.signerIndex)) {
      throw new Error(`Duplicate signature for signer index ${b.signerIndex}`)
    }
    seenIndexes.add(b.signerIndex)

    const verify = verifySignatureBundle(intent, b)
    if (!verify.isValid) {
      throw new Error(`Invalid signature bundle: ${verify.error}`)
    }
  }

  // Sort by signer index for canonical order
  const sorted = [...signatureBundles].sort((a, b) => a.signerIndex - b.signerIndex)
  const requiredSigners = sorted.slice(0, intent.multisig.threshold)

  const signatures = requiredSigners.map((s) => s.signature)
  const orderedSigners = requiredSigners.map((s) => ({
    signerIndex: s.signerIndex,
    publicKey: s.publicKey
  }))

  return {
    unsignedTx: intent.unsignedTxHex,
    signatures,
    orderedSigners
  }
}
