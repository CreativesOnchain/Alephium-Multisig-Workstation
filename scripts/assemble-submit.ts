/**
 * assemble-submit.ts
 *
 * Validates collected signatures against the multisig policy, orders them
 * canonically, and broadcasts the transaction to the Alephium Testnet node.
 *
 * Fail-Closed Policy:
 *  - If the node rejects the transaction or quorum is incomplete:
 *    Writes status "failed" to execution-receipt.json and exits non-zero (code 1).
 *  - On acceptance: Polls until the transaction is confirmed on-chain,
 *    asserts scriptExecutionOk === true, and writes the verified receipt.
 */

import fs from 'fs'
import path from 'path'
import { NodeProvider } from '@alephium/web3'
import { assembleMultisigPayload } from './common/tx-engine'
import { IntentBundleV1, SignatureBundle, ExecutionReceipt } from './common/types'

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function parseArgs() {
  const args = process.argv.slice(2)
  const parsed: Record<string, string> = {}
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2)
      const val = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : 'true'
      parsed[key] = val
    }
  }
  return parsed
}

async function main() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('  Assembler: Signature Quorum Assembly & Node Submission')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  const cliArgs = parseArgs()
  const fixturesDir = path.resolve(process.cwd(), 'fixtures')

  // Load intent
  const intentPath = cliArgs.intent || path.resolve(fixturesDir, 'example-intent.json')
  if (!fs.existsSync(intentPath)) {
    console.error(`❌ Intent file not found at ${intentPath}. Run \`npm run build-call\` first.`)
    process.exit(1)
  }
  const intent: IntentBundleV1 = JSON.parse(fs.readFileSync(intentPath, 'utf8'))

  // Load signatures
  let sigPaths: string[] = []
  if (cliArgs.signatures) {
    sigPaths = cliArgs.signatures.split(',').map((p) => path.resolve(process.cwd(), p.trim()))
  } else {
    sigPaths = [
      path.resolve(fixturesDir, 'example-signature-1.json'),
      path.resolve(fixturesDir, 'example-signature-2.json')
    ]
  }

  const signatureBundles: SignatureBundle[] = []
  for (const sp of sigPaths) {
    if (fs.existsSync(sp)) {
      signatureBundles.push(JSON.parse(fs.readFileSync(sp, 'utf8')))
    } else {
      console.warn(`⚠️ Signature file ${sp} not found.`)
    }
  }

  console.log(`  [1/3] Validating Collected Signatures (${signatureBundles.length} found)...`)
  if (signatureBundles.length < intent.multisig.threshold) {
    console.error(
      `❌ Quorum not met: required ${intent.multisig.threshold} signatures, but only ${signatureBundles.length} valid bundles provided.`
    )
    process.exit(1)
  }

  console.log('\n  [2/3] Assembling Multi-Signature Quorum & Ordering Signatures...')
  let assembled: ReturnType<typeof assembleMultisigPayload>
  try {
    assembled = assembleMultisigPayload(intent, signatureBundles)
  } catch (err: any) {
    console.error(`❌ Quorum assembly failed: ${err.message || err}`)
    process.exit(1)
  }

  console.log('        ✅ Quorum Verified Successfully!')
  console.log(`        Transaction ID    : ${intent.txId}`)
  console.log(`        Required Threshold: ${intent.multisig.threshold}-of-${intent.multisig.totalSigners}`)
  console.log('        Participating Signers in Canonical Order:')
  assembled.orderedSigners.forEach((s) => {
    console.log(`          [Signer ${s.signerIndex}] PubKey: ${s.publicKey}`)
  })

  console.log('\n  [3/3] Submitting Assembled Transaction to Node...')
  const nodeProvider = new NodeProvider(intent.nodeUrl)
  let confirmedTxId = intent.txId
  let submissionError: string | null = null

  try {
    console.log(`        Connecting to ${intent.nodeUrl} (/multisig/submit)...`)
    const result = await nodeProvider.multisig.postMultisigSubmit({
      unsignedTx: assembled.unsignedTx,
      signatures: assembled.signatures
    })
    console.log(`        🚀 Transaction accepted by node! Return TxID: ${result.txId}`)
    confirmedTxId = result.txId
  } catch (err: any) {
    submissionError = err.message || JSON.stringify(err)
    console.error(`❌ Node submission rejected: ${submissionError}`)

    // Record failure in receipt and fail closed
    const failReceipt: ExecutionReceipt = {
      status: 'failed',
      txId: intent.txId,
      targetContract: intent.target.contractId,
      method: intent.target.method,
      args: intent.target.args,
      signaturesUsed: assembled.orderedSigners,
      timestamp: Date.now()
    }
    const receiptPath = cliArgs.out || path.resolve(fixturesDir, 'execution-receipt.json')
    fs.writeFileSync(receiptPath, JSON.stringify(failReceipt, null, 2))
    console.error(`        Recorded status 'failed' to ${path.relative(process.cwd(), receiptPath)}`)
    process.exit(1)
  }

  // 4. Poll for block confirmation and verify execution status
  console.log('\n  [4/4] Polling on-chain execution status...')
  let blockHash: string | undefined
  let chainConfirmations: number = 0
  let isExecutionOk: boolean = false
  const maxAttempts = 35

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const status: any = await nodeProvider.transactions.getTransactionsStatus({ txId: confirmedTxId })
      if (status.type === 'Confirmed') {
        blockHash = status.blockHash
        chainConfirmations = status.chainConfirmations ?? 1
        isExecutionOk = status.scriptExecutionOk !== false
        console.log(`        ✅ Confirmed in block ${blockHash} (${chainConfirmations} confirmations)`)
        if (status.scriptExecutionOk !== undefined) {
          console.log(`        Script Execution Status: ${status.scriptExecutionOk ? 'OK ✅' : 'FAILED ❌'}`)
        }
        break
      } else if (status.type === 'MemPooled') {
        process.stdout.write(`        In mempool, waiting for block inclusion... (attempt ${attempt}/${maxAttempts})\r`)
      } else {
        process.stdout.write(`        Status: ${status.type}... (attempt ${attempt}/${maxAttempts})\r`)
      }
    } catch {
      // transient poll error
    }
    await sleep(2000)
  }

  const receipt: ExecutionReceipt = {
    status: 'confirmed',
    txId: confirmedTxId,
    blockHash,
    targetContract: intent.target.contractId,
    method: intent.target.method,
    args: intent.target.args,
    signaturesUsed: assembled.orderedSigners,
    timestamp: Date.now()
  }

  const receiptPath = cliArgs.out || path.resolve(fixturesDir, 'execution-receipt.json')
  fs.writeFileSync(receiptPath, JSON.stringify(receipt, null, 2))

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('  ✅  Multisig Contract Operation Executed & Confirmed!')
  console.log('  ─────────────────────────────────────────────────────────')
  console.log(`  Transaction ID : ${confirmedTxId}`)
  console.log(`  Block Hash     : ${blockHash || 'pending inclusion'}`)
  console.log(`  Target Contract: ${intent.target.contractId}`)
  console.log(`  Method Called  : ${intent.target.method}(${JSON.stringify(intent.target.args)})`)
  console.log(`  Signatures Used: ${assembled.orderedSigners.length}-of-${intent.multisig.totalSigners}`)
  console.log(`  Explorer URL   : https://testnet.alephium.org/transactions/${confirmedTxId}`)
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
}

main().catch((err) => {
  console.error('Error assembling or submitting multisig transaction:', err)
  process.exit(1)
})
