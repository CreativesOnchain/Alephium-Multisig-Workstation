export interface MultisigSignerConfig {
  index: number
  publicKey: string
  address: string
}

export interface MultisigConfig {
  threshold: number
  totalSigners: number
  group: number
  address: string
  signers: MultisigSignerConfig[]
}

export interface UTXOInput {
  txId: string
  outputIndex: number
  amount: string
  tokens?: { id: string; amount: string }[]
  lockType: 'P2MPKH'
  hint?: number
  key?: string
}

export interface IntentCallParameter {
  name: string
  type: string
  value: string | number | boolean
}

export interface IntentAssetTransfer {
  alphAmount: string
  tokens: { id: string; amount: string }[]
}

export interface IntentBundleV1 {
  version: '1.0.0'
  timestamp: number
  networkId: string
  nodeUrl: string
  multisig: {
    address: string
    group: number
    threshold: number
    totalSigners: number
    publicKeys: string[]
  }
  target: {
    contractId: string
    contractAddress: string
    contractGroup: number
    method: string
    args: IntentCallParameter[]
  }
  script: {
    bytecodeHex: string
    codeHash: string
  }
  execution: {
    gasAmount: number
    gasPrice: string
    approvedAssets?: IntentAssetTransfer
  }
  inputs: UTXOInput[]
  outputs: {
    address: string
    amount: string
    tokens?: { id: string; amount: string }[]
  }[]
  txId: string
  unsignedTxHex: string
}

export interface SignatureBundle {
  version: '1.0.0'
  txId: string
  signerIndex: number
  publicKey: string
  signature: string
  signedAt: number
}

export interface ExecutionReceipt {
  status: 'confirmed' | 'failed'
  txId: string
  blockHash?: string
  targetContract: string
  method: string
  args: IntentCallParameter[]
  signaturesUsed: {
    signerIndex: number
    publicKey: string
  }[]
  confirmedState?: {
    value: string
    admin: string
  }
  timestamp: number
}
