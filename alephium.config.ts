import { Configuration } from '@alephium/cli'

const configuration: Configuration = {
  networks: {
    devnet: {
      nodeUrl: 'http://127.0.0.1:22973',
      privateKeys: [
        'a642942e67258589594b16823376aa67c49021286393e29f5d641819e26460cf'
      ],
      settings: {}
    },
    testnet: {
      nodeUrl: process.env.ALEPHIUM_NODE_URL || 'https://wallet-v20.testnet.alephium.org',
      privateKeys: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : [],
      settings: {}
    },
    mainnet: {
      nodeUrl: process.env.ALEPHIUM_NODE_URL || 'https://node.mainnet.alephium.org',
      privateKeys: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : [],
      settings: {}
    }
  }
}

export default configuration
