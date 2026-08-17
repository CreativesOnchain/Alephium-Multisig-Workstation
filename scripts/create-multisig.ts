import fs from 'fs'
import path from 'path'
import { generateGroupAlignedMultisig } from './common/multisig'
import { DEFAULT_CONFIG } from './common/config'

async function main() {
  console.log('--- Alephium Multisig Account Generator ---')
  const targetGroup = parseInt(process.env.TARGET_GROUP || `${DEFAULT_CONFIG.defaultGroup}`, 10)
  const threshold = parseInt(process.env.THRESHOLD || `${DEFAULT_CONFIG.defaultThreshold}`, 10)
  const totalSigners = parseInt(process.env.TOTAL_SIGNERS || `${DEFAULT_CONFIG.defaultTotalSigners}`, 10)

  console.log(`Generating ${threshold}-of-${totalSigners} P2MPKH multisig targeting Group ${targetGroup}...`)

  const { config, privateKeys } = generateGroupAlignedMultisig(targetGroup, threshold, totalSigners)

  console.log('\n✅ Multisig Account Created Successfully!')
  console.log('---------------------------------------------')
  console.log(`P2MPKH Address : ${config.address}`)
  console.log(`Group          : ${config.group}`)
  console.log(`Threshold      : ${config.threshold}-of-${config.totalSigners}`)
  console.log('Signers:')
  config.signers.forEach((s, i) => {
    console.log(`  [Signer ${s.index}] Public Key: ${s.publicKey}`)
  })
  console.log('---------------------------------------------')

  // Ensure fixtures directory exists
  const fixturesDir = path.resolve(process.cwd(), 'fixtures')
  if (!fs.existsSync(fixturesDir)) {
    fs.mkdirSync(fixturesDir, { recursive: true })
  }

  // Save public multisig config
  fs.writeFileSync(
    path.resolve(fixturesDir, 'multisig-config.json'),
    JSON.stringify(config, null, 2)
  )
  console.log('Saved multisig configuration to fixtures/multisig-config.json')

  // Save private keys for test/demo purposes
  const keysPayload = {
    address: config.address,
    group: config.group,
    signers: config.signers.map((s, i) => ({
      index: s.index,
      publicKey: s.publicKey,
      privateKey: privateKeys[i]
    }))
  }
  fs.writeFileSync(
    path.resolve(fixturesDir, 'signer-keys.json'),
    JSON.stringify(keysPayload, null, 2)
  )
  console.log('Saved signer test keys to fixtures/signer-keys.json')
  console.log('\nTo fund this account on Testnet, use the Alephium Testnet Faucet:')
  console.log(`https://faucet.testnet.alephium.org -> ${config.address}`)
}

main().catch((err) => {
  console.error('Error creating multisig account:', err)
  process.exit(1)
})
