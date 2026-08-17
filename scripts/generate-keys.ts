/**
 * generate-keys.ts
 *
 * Generates 3 fresh Alephium key pairs suitable for forming a 2-of-3 P2MPKH
 * multisig in Group 0. Saves them to fixtures/signer-keys.json (gitignored).
 *
 * Usage:  npm run generate-keys
 *
 * SECURITY: The output file contains raw private keys. Never commit it to git,
 * never share it publicly. It is already listed in .gitignore.
 */

import { randomBytes } from "crypto";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import {
  publicKeyFromPrivateKey,
  addressFromPublicKey,
  groupOfPrivateKey,
} from "@alephium/web3";

// ── helpers ──────────────────────────────────────────────────────────────────

/**
 * Generate a cryptographically random 32-byte private key (hex string).
 * Retries until the key belongs to the requested group (brute-force is fast
 * because 1-in-4 keys hit any given group on Alephium).
 */
function generateKeyForGroup(targetGroup: number): {
  privateKey: string;
  publicKey: string;
  address: string;
  group: number;
} {
  let attempts = 0;
  while (true) {
    attempts++;
    const privateKey = randomBytes(32).toString("hex");
    const group = groupOfPrivateKey(privateKey);
    if (group === targetGroup) {
      const publicKey = publicKeyFromPrivateKey(privateKey, "default");
      const address = addressFromPublicKey(publicKey, "default");
      return { privateKey, publicKey, address, group };
    }
  }
}

// ── main ─────────────────────────────────────────────────────────────────────

const TARGET_GROUP = 0; // must match the group used in multisig-config.json
const SIGNER_COUNT = 3;
const OUTPUT_PATH = join(__dirname, "../fixtures/signer-keys.json");

console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log("  Alephium Multisig Key Generator");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log(`  Target group : ${TARGET_GROUP}`);
console.log(`  Signer count : ${SIGNER_COUNT}`);
console.log("");

const signers: Array<{
  index: number;
  privateKey: string;
  publicKey: string;
  address: string;
  group: number;
}> = [];

for (let i = 0; i < SIGNER_COUNT; i++) {
  const { privateKey, publicKey, address, group } =
    generateKeyForGroup(TARGET_GROUP);

  signers.push({ index: i, privateKey, publicKey, address, group });

  console.log(`  Signer ${i + 1}`);
  console.log(`  ├─ Public key : ${publicKey}`);
  console.log(`  ├─ Address    : ${address}`);
  console.log(`  ├─ Group      : ${group}`);
  console.log(
    `  └─ Private key: ${privateKey.slice(0, 8)}…${privateKey.slice(-8)}  ⚠ keep secret`
  );
  console.log("");
}

// ── persist ──────────────────────────────────────────────────────────────────

mkdirSync(join(__dirname, "../fixtures"), { recursive: true });

const output = {
  _warning:
    "PRIVATE KEYS — never commit this file. It is listed in .gitignore.",
  generatedAt: new Date().toISOString(),
  targetGroup: TARGET_GROUP,
  quorum: { m: 2, n: SIGNER_COUNT },
  signers,
};

writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2));

console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log(`  ✅  Keys saved to: fixtures/signer-keys.json`);
console.log("");
console.log("  Next steps:");
console.log("  1. Run:  npm run create-multisig");
console.log("     This derives the shared multisig address from these keys.");
console.log("");
console.log("  2. Fund the multisig address with testnet ALPH:");
console.log("     https://faucet.testnet.alephium.org");
console.log("");
console.log("  3. Run the full workflow:");
console.log("     npm run e2e");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
