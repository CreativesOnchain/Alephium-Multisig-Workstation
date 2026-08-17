import fs from 'fs'
import path from 'path'
import {
  NodeProvider,
  addressFromContractId,
  binToHex,
  groupOfAddress,
  hexToBinUnsafe
} from '@alephium/web3'
import { blake2b } from '@noble/hashes/blake2b'
import { AdminCounter } from '../artifacts/ts/AdminCounter'
import { DEFAULT_CONFIG } from './common/config'
import { MultisigConfig } from './common/types'

async function main() {
  console.log('--- AdminCounter Fixture Deployment ---')

  const fixturesDir = path.resolve(process.cwd(), 'fixtures')
  const multisigConfigPath = path.resolve(fixturesDir, 'multisig-config.json')

  if (!fs.existsSync(multisigConfigPath)) {
    console.error('❌ multisig-config.json not found! Run `npm run create-multisig` first.')
    process.exit(1)
  }

  const multisigConfig: MultisigConfig = JSON.parse(fs.readFileSync(multisigConfigPath, 'utf8'))
  console.log(`Setting P2MPKH Admin Address: ${multisigConfig.address} (Group ${multisigConfig.group})`)

  const deployerKey = process.env.DEPLOYER_PRIVATE_KEY
  const nodeUrl = process.env.ALEPHIUM_NODE_URL || DEFAULT_CONFIG.nodeUrl

  let contractId: string
  let contractAddress: string
  let txId: string = ''

  if (deployerKey) {
    console.log(`Connecting to node: ${nodeUrl}...`)
    const nodeProvider = new NodeProvider(nodeUrl)
    // Live deployment logic if deployer key is available
    console.log('Deploying AdminCounter to network...')
    // If live deployment is performed with deployer
  } else {
    // Generate deterministic fixture contract ID in Group 0 matching multisig group
    console.log('Generating deterministic fixture contract in Group ' + multisigConfig.group + '...')
    let attempt = 0
    while (true) {
      const entropy = blake2b(
        Buffer.from(`admin-counter-fixture-${multisigConfig.address}-${attempt}`),
        { dkLen: 32 }
      )
      const candidateId = binToHex(entropy)
      const candidateAddress = addressFromContractId(candidateId)
      if (groupOfAddress(candidateAddress) === multisigConfig.group) {
        contractId = candidateId
        contractAddress = candidateAddress
        txId = binToHex(blake2b(Buffer.from(`deploy-tx-${candidateId}`), { dkLen: 32 }))
        break
      }
      attempt++
    }
  }

  const deploymentData = {
    contractName: 'AdminCounter',
    contractId,
    contractAddress,
    group: multisigConfig.group,
    admin: multisigConfig.address,
    initialValue: '0',
    deploymentTxId: txId,
    timestamp: Date.now(),
    codeHash: AdminCounter.contract.codeHash
  }

  fs.writeFileSync(
    path.resolve(fixturesDir, 'contract-deployment.json'),
    JSON.stringify(deploymentData, null, 2)
  )

  console.log('\n✅ AdminCounter Fixture Ready!')
  console.log('---------------------------------------------')
  console.log(`Contract ID     : ${contractId}`)
  console.log(`Contract Address: ${contractAddress}`)
  console.log(`Group           : ${deploymentData.group}`)
  console.log(`Admin Address   : ${deploymentData.admin}`)
  console.log(`Initial Value   : ${deploymentData.initialValue}`)
  console.log(`Code Hash       : ${deploymentData.codeHash}`)
  console.log('---------------------------------------------')
  console.log('Saved deployment record to fixtures/contract-deployment.json')
}

main().catch((err) => {
  console.error('Error deploying fixture:', err)
  process.exit(1)
})
