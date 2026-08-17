export const DEFAULT_CONFIG = {
  network: process.env.ALEPHIUM_NETWORK || 'testnet',
  nodeUrl: process.env.ALEPHIUM_NODE_URL || 'https://wallet-v20.testnet.alephium.org',
  defaultGroup: 0,
  defaultThreshold: 2,
  defaultTotalSigners: 3,
  defaultGasAmount: 200000,
  defaultGasPrice: '1000000000000', // 1000 GWEI / 1e12 attoALPH
  multisigStoragePath: './fixtures/multisig-config.json',
  fixtureDeploymentPath: './fixtures/contract-deployment.json',
  defaultIntentPath: './fixtures/example-intent.json'
}
