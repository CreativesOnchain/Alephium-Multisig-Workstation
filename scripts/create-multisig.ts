/**
 * create-multisig.ts
 *
 * Derives the 2-of-3 P2MPKH multisig address and writes fixtures/multisig-config.json.
 *
 * Key resolution order (first match wins):
 *  1. fixtures/signer-keys.json already exists  →  reuse those keys (stable address)
 *  2. File does not exist                        →  generate fresh keys and save them
 *
 * This means running `npm run generate-keys` before this script locks in a
 * persistent key set. The multisig address will be the same every run, so you
 * only need to fund it from the faucet once.
 */

import fs from "fs";
import path from "path";
import {
  generateGroupAlignedMultisig,
  deriveP2MPKHAddress,
  getPublicKeyFromPrivateKey,
} from "./common/multisig";
import { DEFAULT_CONFIG } from "./common/config";
import type { MultisigConfig, MultisigSignerConfig } from "./common/types";

// ── paths ─────────────────────────────────────────────────────────────────────

const FIXTURES_DIR = path.resolve(process.cwd(), "fixtures");
const KEYS_PATH = path.resolve(FIXTURES_DIR, "signer-keys.json");
const CONFIG_PATH = path.resolve(FIXTURES_DIR, "multisig-config.json");

// ── helpers ───────────────────────────────────────────────────────────────────

interface SignerKeysFile {
  targetGroup: number;
  quorum: { m: number; n: number };
  signers: Array<{
    index: number;
    privateKey: string;
    publicKey: string;
    address: string;
    group: number;
  }>;
}

function loadExistingKeys(): SignerKeysFile | null {
  if (!fs.existsSync(KEYS_PATH)) return null;
  try {
    const raw = fs.readFileSync(KEYS_PATH, "utf8");
    const parsed = JSON.parse(raw) as SignerKeysFile;
    // basic sanity check
    if (
      !Array.isArray(parsed.signers) ||
      parsed.signers.length === 0 ||
      !parsed.signers[0].privateKey
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// ── main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  Alephium Multisig Account Creator");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  const targetGroup = parseInt(
    process.env.TARGET_GROUP || `${DEFAULT_CONFIG.defaultGroup}`,
    10
  );
  const threshold = parseInt(
    process.env.THRESHOLD || `${DEFAULT_CONFIG.defaultThreshold}`,
    10
  );
  const totalSigners = parseInt(
    process.env.TOTAL_SIGNERS || `${DEFAULT_CONFIG.defaultTotalSigners}`,
    10
  );

  let privateKeys: string[];
  let config: MultisigConfig;
  let source: "existing" | "generated";

  // ── 1. Try to reuse existing signer-keys.json ────────────────────────────
  const existing = loadExistingKeys();

  if (existing) {
    source = "existing";
    console.log("  📂  Found fixtures/signer-keys.json — reusing existing keys.");
    console.log(`      (Delete that file and rerun to generate fresh keys)\n`);

    privateKeys = existing.signers.map((s) => s.privateKey);
    const publicKeysHex = existing.signers.map((s) => s.publicKey);

    const { address, group } = deriveP2MPKHAddress(publicKeysHex, threshold);

    const signers: MultisigSignerConfig[] = existing.signers.map((s) => ({
      index: s.index,
      publicKey: s.publicKey,
      address: s.address,
    }));

    config = { threshold, totalSigners, group, address, signers };
  } else {
    // ── 2. Generate fresh keys ──────────────────────────────────────────────
    source = "generated";
    console.log(
      `  🔑  No signer-keys.json found — generating fresh ${threshold}-of-${totalSigners} keys.\n`
    );

    const result = generateGroupAlignedMultisig(
      targetGroup,
      threshold,
      totalSigners
    );
    config = result.config;
    privateKeys = result.privateKeys;

    // Persist keys in the standard schema so future runs are stable
    fs.mkdirSync(FIXTURES_DIR, { recursive: true });
    const keysOutput = {
      _warning:
        "PRIVATE KEYS — never commit this file. It is listed in .gitignore.",
      generatedAt: new Date().toISOString(),
      targetGroup: config.group,
      quorum: { m: threshold, n: totalSigners },
      signers: config.signers.map((s, i) => ({
        index: s.index,
        privateKey: privateKeys[i],
        publicKey: s.publicKey,
        address: s.address,
        group: config.group,
      })),
    };
    fs.writeFileSync(KEYS_PATH, JSON.stringify(keysOutput, null, 2));
    console.log("  💾  Saved new signer keys → fixtures/signer-keys.json");
  }

  // ── 3. Write public multisig config ────────────────────────────────────────
  fs.mkdirSync(FIXTURES_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));

  // ── 4. Print summary ───────────────────────────────────────────────────────
  console.log("");
  console.log("  ✅  Multisig Account Ready");
  console.log("  ─────────────────────────────────────────────────────────");
  console.log(`  P2MPKH Address : ${config.address}`);
  console.log(`  Group          : ${config.group}`);
  console.log(`  Threshold      : ${config.threshold}-of-${config.totalSigners}`);
  console.log(`  Keys source    : ${source}`);
  console.log("  Signers:");
  config.signers.forEach((s) => {
    console.log(`    [${s.index}] ${s.publicKey}`);
  });
  console.log("");
  console.log("  📄  Saved → fixtures/multisig-config.json");
  console.log("");
  console.log("  ⛽  Fund the multisig address on Testnet:");
  console.log(`      https://faucet.testnet.alephium.org`);
  console.log(`      Address: ${config.address}`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main().catch((err) => {
  console.error("Error creating multisig account:", err);
  process.exit(1);
});
