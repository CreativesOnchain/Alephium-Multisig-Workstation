/**
 * deploy-fixture.ts
 *
 * Deploys the AdminCounter Ralph contract to Alephium Testnet with the
 * 2-of-3 P2MPKH multisig account configured as the authorized admin.
 *
 * Deployer key resolution:
 *  1. DEPLOYER_PRIVATE_KEY environment variable (if set)
 *  2. Signer 0 from fixtures/signer-keys.json (default)
 *
 * Prerequisites:
 *  - Deployer address must have at least 0.1 ALPH on testnet.
 *  - Obtain free testnet ALPH from: https://faucet.testnet.alephium.org
 */

import fs from 'fs'
import path from 'path'
import {
  NodeProvider,
  web3,
  addressFromContractId,
  binToHex,
  hexToBinUnsafe
} from '@alephium/web3'
import { PrivateKeyWallet } from '@alephium/web3-wallet'
import { AdminCounter } from '../artifacts/ts/AdminCounter'
import { DEFAULT_CONFIG } from './common/config'
import { MultisigConfig } from './common/types'

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function main() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('  AdminCounter Fixture On-Chain Deployment')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')

  const fixturesDir = path.resolve(process.cwd(), 'fixtures')
  const multisigConfigPath = path.resolve(fixturesDir, 'multisig-config.json')
  const signerKeysPath = path.resolve(fixturesDir, 'signer-keys.json')

  if (!fs.existsSync(multisigConfigPath)) {
    console.error('❌ multisig-config.json not found! Run `npm run create-multisig` first.')
    process.exit(1)
  }

  const multisigConfig: MultisigConfig = JSON.parse(fs.readFileSync(multisigConfigPath, 'utf8'))
  const nodeUrl = process.env.ALEPHIUM_NODE_URL || DEFAULT_CONFIG.nodeUrl
  const nodeProvider = new NodeProvider(nodeUrl)
  web3.setCurrentNodeProvider(nodeProvider)

  // 1. Resolve deployer private key
  let deployerKey = process.env.DEPLOYER_PRIVATE_KEY
  let deployerSignerIndex = -1

  if (!deployerKey && fs.existsSync(signerKeysPath)) {
    const keysData = JSON.parse(fs.readFileSync(signerKeysPath, 'utf8'))
    if (keysData.signers && keysData.signers.length > 0) {
      deployerKey = keysData.signers[0].privateKey
      deployerSignerIndex = 0
    }
  }

  if (!deployerKey) {
    console.error('❌ No deployer private key found. Run `npm run generate-keys` or set DEPLOYER_PRIVATE_KEY.')
    process.exit(1)
  }

  const deployerWallet = new PrivateKeyWallet({
    privateKey: deployerKey,
    nodeProvider
  })

  console.log(`  Network Node     : ${nodeUrl}`)
  console.log(`  Deployer Address : ${deployerWallet.address} (Group ${deployerWallet.group}${deployerSignerIndex >= 0 ? `, Signer ${deployerSignerIndex}` : ''})`)
  console.log(`  Multisig Admin   : ${multisigConfig.address} (Group ${multisigConfig.group})`)
  console.log('')

  // 2. Verify deployer balance on testnet
  console.log('  [1/3] Checking deployer account balance on-chain...')
  let balanceBig = 0n
  try {
    const balRes = await nodeProvider.addresses.getAddressesAddressBalance(deployerWallet.address)
    balanceBig = BigInt(balRes.balance)
    const alphAmount = Number(balanceBig) / 1e18
    console.log(`        Available Balance: ${alphAmount} ALPH (${balRes.balance} attoALPH)`)
  } catch (err: any) {
    console.error(`❌ Failed to query balance for ${deployerWallet.address}: ${err.message || err}`)
    process.exit(1)
  }

  const minRequired = 50000000000000000n // 0.05 ALPH minimum for deployment
  if (balanceBig < minRequired) {
    console.error('')
    console.error('❌ Insufficient balance to deploy contract!')
    console.error('   Please fund the deployer address using the Alephium Testnet Faucet:')
    console.error(`   👉 https://faucet.testnet.alephium.org`)
    console.error(`   Target Address: ${deployerWallet.address}`)
    console.error('')
    process.exit(1)
  }

  // 3. Execute on-chain deployment
  console.log('\n  [2/3] Broadcasting AdminCounter deployment transaction...')
  let deployResult: any
  try {
    deployResult = await AdminCounter.deploy(deployerWallet, {
      initialFields: {
        admin: multisigConfig.address,
        value: 0n
      }
    })
  } catch (err: any) {
    console.error(`❌ Deployment transaction failed: ${err.message || err}`)
    process.exit(1)
  }

  const contractInstance = deployResult.contractInstance
  const deploymentTxId = deployResult.txId
  const contractId = contractInstance.contractId
  const contractAddress = contractInstance.address

  console.log(`        Transaction ID: ${deploymentTxId}`)
  console.log(`        Contract ID   : ${contractId}`)
  console.log(`        Address       : ${contractAddress}`)

  // 4. Poll for block confirmation
  console.log('\n  [3/3] Polling transaction confirmation on Alephium Testnet...')
  let confirmed = false
  const maxAttempts = 30
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const status = await nodeProvider.transactions.getTransactionsStatus({ txId: deploymentTxId })
      if (status.type === 'Confirmed') {
        confirmed = true
        console.log(`        ✅ Confirmed in block ${status.blockHash} (${status.chainConfirmations} confirmations)`)
        break
      } else if (status.type === 'TxNotFound') {
        process.stdout.write(`        Waiting for inclusion... (attempt ${attempt}/${maxAttempts})\r`)
      } else {
        process.stdout.write(`        Status: ${status.type}... (attempt ${attempt}/${maxAttempts})\r`)
      }
    } catch {
      // transient network poll error
    }
    await sleep(2000)
  }

  if (!confirmed) {
    console.log(`\n        ⚠️ Transaction submitted (${deploymentTxId}), pending full confirmation.`)
  }

  const deploymentData = {
    contractName: 'AdminCounter',
    contractId,
    contractAddress,
    group: contractInstance.groupIndex,
    admin: multisigConfig.address,
    initialValue: '0',
    deploymentTxId,
    timestamp: Date.now(),
    codeHash: AdminCounter.contract.codeHash
  }

  fs.writeFileSync(
    path.resolve(fixturesDir, 'contract-deployment.json'),
    JSON.stringify(deploymentData, null, 2)
  )

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('  ✅  AdminCounter Live Testnet Deployment Successful!')
  console.log('  ─────────────────────────────────────────────────────────')
  console.log(`  Contract ID     : ${contractId}`)
  console.log(`  Contract Address: ${contractAddress}`)
  console.log(`  Admin Address   : ${deploymentData.admin}`)
  console.log(`  Initial Value   : ${deploymentData.initialValue}`)
  console.log(`  Deployment TxID : ${deploymentTxId}`)
  console.log(`  Explorer URL    : https://testnet.alephium.org/transactions/${deploymentTxId}`)
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
}

main().catch((err) => {
  console.error('Error deploying fixture:', err)
  process.exit(1)
})
