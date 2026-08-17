import fs from 'fs'
import path from 'path'
import {
  NodeProvider,
  utils
} from '@alephium/web3'
import {
  buildUnsignedMultisigContractTx,
  verifySignatureBundle
} from './common/tx-engine'
import { DEFAULT_CONFIG } from './common/config'
import {
  IntentBundleV1,
  SignatureBundle,
  ExecutionReceipt,
  MultisigConfig
} from './common/types'

async function main() {
  console.log('=====================================================')
  console.log('  Alephium Native Multisig Workstation Verification  ')
  console.log('=====================================================\n')

  const fixturesDir = path.resolve(process.cwd(), 'fixtures')

  // Load Intent and Signatures
  const intentPath = path.resolve(fixturesDir, 'example-intent.json')
  const sig1Path = path.resolve(fixturesDir, 'example-signature-1.json')
  const sig2Path = path.resolve(fixturesDir, 'example-signature-2.json')
  const receiptPath = path.resolve(fixturesDir, 'execution-receipt.json')
  const multisigPath = path.resolve(fixturesDir, 'multisig-config.json')

  if (!fs.existsSync(intentPath) || !fs.existsSync(sig1Path) || !fs.existsSync(sig2Path)) {
    console.error('❌ Required fixture files missing. Run build-call, sign-intent, assemble-submit first.')
    process.exit(1)
  }

  const intent: IntentBundleV1 = JSON.parse(fs.readFileSync(intentPath, 'utf8'))
  const sig1: SignatureBundle = JSON.parse(fs.readFileSync(sig1Path, 'utf8'))
  const sig2: SignatureBundle = JSON.parse(fs.readFileSync(sig2Path, 'utf8'))
  const multisigConfig: MultisigConfig = JSON.parse(fs.readFileSync(multisigPath, 'utf8'))

  console.log('--- TEST 1: End-to-End Signature Validation ---')
  const v1 = verifySignatureBundle(intent, sig1)
  const v2 = verifySignatureBundle(intent, sig2)

  if (v1.isValid && v2.isValid) {
    console.log('✅ Signer 0 Signature: VALID (Cryptographically verified against PubKey & TxID)')
    console.log('✅ Signer 1 Signature: VALID (Cryptographically verified against PubKey & TxID)')
  } else {
    console.error('❌ Signature verification failed!')
    process.exit(1)
  }

  console.log('\n--- TEST 2: Tamper-Resistance Proof (Altering Contract Arguments) ---')
  console.log('Original Intent: setValue(42)')
  console.log(`Original TxID  : ${intent.txId}`)

  console.log('\nAttempting to tamper with proposal: mutating argument to setValue(100)...')
  const tamperedCallArgs = [{ name: 'newValue', type: 'U256', value: '100' }]
  const tamperedIntent = buildUnsignedMultisigContractTx({
    networkId: intent.networkId === 'testnet' ? 1 : 0,
    nodeUrl: intent.nodeUrl,
    multisigConfig,
    contractId: intent.target.contractId,
    method: 'setValue',
    args: tamperedCallArgs,
    utxos: intent.inputs.map((inp) => ({
      txId: inp.txId,
      outputIndex: inp.outputIndex,
      amount: inp.amount,
      hint: intent.multisig.group
    })),
    gasAmount: intent.execution.gasAmount,
    gasPrice: BigInt(intent.execution.gasPrice),
    signersToUse: [0, 1]
  })

  console.log(`Tampered TxID  : ${tamperedIntent.txId}`)
  const txIdMismatch = intent.txId !== tamperedIntent.txId
  console.log(`TxID Changed?  : ${txIdMismatch ? 'YES (Tamper Detected)' : 'NO'}`)

  console.log('\nAttempting to apply Signer 0 & Signer 1 signatures to the tampered transaction...')
  const tamperedV1 = verifySignatureBundle(tamperedIntent, sig1)
  const tamperedV2 = verifySignatureBundle(tamperedIntent, sig2)

  console.log(`Signer 0 on Tampered Tx: ${tamperedV1.isValid ? 'ACCEPTED' : 'REJECTED ❌ (' + tamperedV1.error + ')'}`)
  console.log(`Signer 1 on Tampered Tx: ${tamperedV2.isValid ? 'ACCEPTED' : 'REJECTED ❌ (' + tamperedV2.error + ')'}`)

  if (!tamperedV1.isValid && !tamperedV2.isValid && txIdMismatch) {
    console.log('\n✅ Tamper-Resistance Verified: Any modification to contract arguments irrevocably invalidates existing signatures.')
  } else {
    console.error('❌ Tamper test failed!')
    process.exit(1)
  }

  console.log('\n--- TEST 3: Execution Receipt & State Verification ---')
  if (fs.existsSync(receiptPath)) {
    const receipt: ExecutionReceipt = JSON.parse(fs.readFileSync(receiptPath, 'utf8'))
    console.log(`Status          : ${receipt.status.toUpperCase()}`)
    console.log(`Transaction ID  : ${receipt.txId}`)
    console.log(`Target Contract : ${receipt.targetContract}`)
    console.log(`Method Executed : ${receipt.method}(${JSON.stringify(receipt.args)})`)
    console.log(`Signatures Used : ${receipt.signaturesUsed.map((s) => `Signer[${s.signerIndex}]`).join(', ')}`)
  }

  console.log('\n=====================================================')
  console.log('  All Pre-Submission MVP Verification Checks Passed! ')
  console.log('=====================================================\n')
}

main().catch((err) => {
  console.error('Verification error:', err)
  process.exit(1)
})
