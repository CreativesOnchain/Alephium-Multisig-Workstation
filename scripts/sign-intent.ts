import fs from 'fs'
import path from 'path'
import { utils } from '@alephium/web3'
import { reconstructAndVerifyIntent } from './common/tx-engine'
import { IntentBundleV1, SignatureBundle } from './common/types'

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
  const cliArgs = parseArgs()
  const fixturesDir = path.resolve(process.cwd(), 'fixtures')

  const signerIndex = parseInt(cliArgs.signer || cliArgs.index || '0', 10)
  console.log(`--- Signer Workstation: Independent Intent Verification [Signer ${signerIndex}] ---`)

  // Load intent
  const intentPath = cliArgs.intent || path.resolve(fixturesDir, 'example-intent.json')
  if (!fs.existsSync(intentPath)) {
    console.error(`❌ Intent file not found at ${intentPath}. Run \`npm run build-call\` first.`)
    process.exit(1)
  }
  const intent: IntentBundleV1 = JSON.parse(fs.readFileSync(intentPath, 'utf8'))

  console.log('\n[1/3] Reviewing Proposed Contract Operation:')
  console.log('---------------------------------------------')
  console.log(`Network ID         : ${intent.networkId}`)
  console.log(`Multisig Address   : ${intent.multisig.address} (Group ${intent.multisig.group})`)
  console.log(`Multisig Policy    : ${intent.multisig.threshold}-of-${intent.multisig.totalSigners}`)
  console.log(`Target Contract ID : ${intent.target.contractId}`)
  console.log(`Target Method      : ${intent.target.method}`)
  console.log(`Arguments          : ${JSON.stringify(intent.target.args)}`)
  console.log(`Gas / Price        : ${intent.execution.gasAmount} gas @ ${intent.execution.gasPrice} attoALPH`)
  console.log(`Proposed TxID      : ${intent.txId}`)
  console.log('---------------------------------------------')

  console.log('\n[2/3] Performing Independent Local Transaction Reconstruction...')
  const verification = reconstructAndVerifyIntent(intent)
  if (!verification.isValid) {
    console.error('❌ FATAL: Intent reconstruction mismatch!')
    console.error(verification.diff)
    process.exit(1)
  }
  console.log('✅ Local reconstruction matched intent byte-for-byte.')
  console.log(`Verified Transaction ID: ${verification.reconstructedTxId}`)

  // Get signer private key
  let privateKey = cliArgs.key
  let expectedPublicKey = intent.multisig.publicKeys[signerIndex]
  if (!privateKey) {
    const keysPath = path.resolve(fixturesDir, 'signer-keys.json')
    if (fs.existsSync(keysPath)) {
      const keysData = JSON.parse(fs.readFileSync(keysPath, 'utf8'))
      const signerRecord = keysData.signers.find((s: any) => s.index === signerIndex)
      if (signerRecord) {
        privateKey = signerRecord.privateKey
        expectedPublicKey = signerRecord.publicKey
      }
    }
  }

  if (!privateKey) {
    console.error(`❌ Private key for signer index ${signerIndex} not found.`)
    process.exit(1)
  }

  console.log('\n[3/3] Signing Verified Transaction ID...')
  const signature = utils.sign(intent.txId, privateKey)
  const isValidSig = utils.verifySignature(intent.txId, expectedPublicKey, signature)

  if (!isValidSig) {
    console.error('❌ Cryptographic signature generation failed!')
    process.exit(1)
  }

  const signatureBundle: SignatureBundle = {
    version: '1.0.0',
    txId: intent.txId,
    signerIndex,
    publicKey: expectedPublicKey,
    signature,
    signedAt: Date.now()
  }

  const defaultOutName = `example-signature-${signerIndex + 1}.json`
  const outputPath = cliArgs.out || path.resolve(fixturesDir, defaultOutName)
  fs.writeFileSync(outputPath, JSON.stringify(signatureBundle, null, 2))

  console.log('✅ Signature Generated & Verified!')
  console.log('---------------------------------------------')
  console.log(`Signer Index   : ${signerIndex}`)
  console.log(`Signer PubKey  : ${expectedPublicKey}`)
  console.log(`Signature Hex  : ${signature}`)
  console.log('---------------------------------------------')
  console.log(`Saved signature bundle to ${path.relative(process.cwd(), outputPath)}`)
}

main().catch((err) => {
  console.error('Error signing intent:', err)
  process.exit(1)
})
