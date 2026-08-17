import fs from 'fs'
import path from 'path'
import {
  NodeProvider,
  binToHex,
  hexToBinUnsafe
} from '@alephium/web3'
import { blake2b } from '@noble/hashes/blake2b'
import { buildUnsignedMultisigContractTx } from './common/tx-engine'
import { DEFAULT_CONFIG } from './common/config'
import { MultisigConfig, IntentCallParameter } from './common/types'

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
  console.log('--- Proposer: Contract-Call Transaction Builder ---')
  const cliArgs = parseArgs()
  const fixturesDir = path.resolve(process.cwd(), 'fixtures')

  // Load multisig config
  const multisigPath = cliArgs.multisigConfig || path.resolve(fixturesDir, 'multisig-config.json')
  if (!fs.existsSync(multisigPath)) {
    console.error('❌ multisig-config.json not found! Run `npm run create-multisig` first.')
    process.exit(1)
  }
  const multisigConfig: MultisigConfig = JSON.parse(fs.readFileSync(multisigPath, 'utf8'))

  // Load contract deployment
  const deploymentPath = cliArgs.deployment || path.resolve(fixturesDir, 'contract-deployment.json')
  let contractId = cliArgs.contract
  if (!contractId && fs.existsSync(deploymentPath)) {
    const deployment = JSON.parse(fs.readFileSync(deploymentPath, 'utf8'))
    contractId = deployment.contractId
  }
  if (!contractId) {
    console.error('❌ Contract ID not specified and contract-deployment.json not found.')
    process.exit(1)
  }

  const method = (cliArgs.method || 'setValue') as 'setValue'
  const valParam = cliArgs.args || cliArgs.value || '42'
  const callArgs: IntentCallParameter[] = [
    {
      name: 'newValue',
      type: 'U256',
      value: valParam
    }
  ]

  const nodeUrl = cliArgs.nodeUrl || process.env.ALEPHIUM_NODE_URL || DEFAULT_CONFIG.nodeUrl
  const networkId = cliArgs.networkId ? parseInt(cliArgs.networkId, 10) : 1 // 1 for testnet

  console.log(`Target Contract : ${contractId}`)
  console.log(`Method          : ${method}(${valParam})`)
  console.log(`Multisig Account: ${multisigConfig.address} (Group ${multisigConfig.group})`)

  // UTXO Discovery
  let utxos: { txId: string; outputIndex: number; amount: string; hint?: number; key?: string }[] = []
  try {
    const nodeProvider = new NodeProvider(nodeUrl)
    console.log(`Fetching UTXOs for ${multisigConfig.address} from ${nodeUrl}...`)
    const res = await nodeProvider.addresses.getAddressesAddressUtxos(multisigConfig.address)
    if (res && res.utxos && res.utxos.length > 0) {
      utxos = res.utxos.map((u) => ({
        txId: u.ref.key,
        outputIndex: 0,
        amount: u.amount,
        hint: u.ref.hint,
        key: u.ref.key
      }))
      console.log(`Found ${utxos.length} on-chain UTXO(s).`)
    }
  } catch (e: any) {
    console.log(`Node UTXO lookup skipped or offline: ${e.message || e}`)
  }

  if (utxos.length === 0) {
    console.log('Using deterministic funding UTXO for pre-submission verification bundle...')
    const mockTxHash = binToHex(blake2b(Buffer.from(`funding-utxo-${multisigConfig.address}`), { dkLen: 32 }))
    utxos = [
      {
        txId: mockTxHash,
        outputIndex: 0,
        amount: '1000000000000000000', // 1 ALPH (1e18 attoALPH)
        hint: multisigConfig.group
      }
    ]
  }

  // Build the intent bundle
  const signersToUse = [0, 1] // Signer 0 & 1 for 2-of-3 threshold
  const intent = buildUnsignedMultisigContractTx({
    networkId,
    nodeUrl,
    multisigConfig,
    contractId,
    method,
    args: callArgs,
    utxos,
    gasAmount: DEFAULT_CONFIG.defaultGasAmount,
    gasPrice: BigInt(DEFAULT_CONFIG.defaultGasPrice),
    signersToUse
  })

  const outputPath = cliArgs.out || path.resolve(fixturesDir, 'example-intent.json')
  fs.writeFileSync(outputPath, JSON.stringify(intent, null, 2))

  console.log('\n✅ Intent Bundle Constructed Successfully!')
  console.log('---------------------------------------------')
  console.log(`Transaction ID     : ${intent.txId}`)
  console.log(`Unsigned Tx Bytes  : ${intent.unsignedTxHex.length / 2} bytes`)
  console.log(`Script Bytecode    : ${intent.script.bytecodeHex}`)
  console.log(`Script Code Hash   : ${intent.script.codeHash}`)
  console.log(`Gas Amount / Price : ${intent.execution.gasAmount} gas @ ${intent.execution.gasPrice} attoALPH`)
  console.log(`Designated Signers : Indexes [${signersToUse.join(', ')}]`)
  console.log('---------------------------------------------')
  console.log(`Saved intent bundle to ${path.relative(process.cwd(), outputPath)}`)
}

main().catch((err) => {
  console.error('Error building contract-call intent:', err)
  process.exit(1)
})
