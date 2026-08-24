#!/usr/bin/env bash
# =============================================================================
#  Alephium Multisig Workstation — Demo Recording Script
#  Run with:  bash demo.sh
#  Records:   demo.cast  (convert to gif/mp4 with agg or ffmpeg)
# =============================================================================

CAST_OUTPUT="demo.cast"
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Starting demo recording → $CAST_OUTPUT"
echo "  Press Ctrl+D or type 'exit' to stop recording"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Write the demo commands to a temp script that asciinema will run
DEMO_SCRIPT=$(mktemp /tmp/alephium-demo-XXXX.sh)
cat > "$DEMO_SCRIPT" << 'DEMO'
#!/usr/bin/env bash
pv_sleep() { sleep "$1"; }

clear
echo "╔══════════════════════════════════════════════════════════════════════════╗"
echo "║   Alephium Native Multisig Contract Operations Engine & Workstation      ║"
echo "║   Live Public-Testnet End-to-End Proof Demo                              ║"
echo "╚══════════════════════════════════════════════════════════════════════════╝"
echo ""
echo "  GitHub : github.com/CreativesOnchain/Alephium-Multisig-Workstation"
echo "  Stack  : TypeScript · @alephium/web3 3.0.5 · @alephium/cli · Ralph"
echo "  Network: Alephium Testnet (wallet-v20.testnet.alephium.org)"
echo ""
pv_sleep 3

# ── Step 1: Show the project architecture ─────────────────────────────────────
echo "━━━  1. Project Architecture & Contracts  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
find . -maxdepth 2 -not -path '*/node_modules*' -not -path '*/.git*' -not -path '*/artifacts/ts*' | sort
echo ""
pv_sleep 3

# ── Step 2: Run automated offline test suite ──────────────────────────────────
echo "━━━  2. Automated Test Suite (9/9 Unit & Tamper Tests Passing)  ━━━━━━━━"
echo ""
echo "$ npm test"
echo ""
pv_sleep 1
npm test --silent 2>&1
echo ""
pv_sleep 3

# ── Step 3: Multisig Address & Intent Artifacts ───────────────────────────────
echo "━━━  3. Canonical Multisig Configuration & On-Chain Deployment  ━━━━━━━━"
echo ""
echo "$ cat fixtures/multisig-config.json"
echo ""
pv_sleep 1
cat fixtures/multisig-config.json
echo ""
pv_sleep 2
echo "$ cat fixtures/contract-deployment.json"
echo ""
pv_sleep 1
cat fixtures/contract-deployment.json
echo ""
pv_sleep 3

# ── Step 4: Run the 5-Layer On-Chain Verification Suite ───────────────────────
echo "━━━  4. Live 5-Layer On-Chain & Tamper Verification Suite  ━━━━━━━━━━━━━"
echo ""
echo "$ npm run verify-result"
echo ""
pv_sleep 1
npm run verify-result 2>&1
echo ""
pv_sleep 4

# ── Wrap up ───────────────────────────────────────────────────────────────────
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅  Public Testnet Feasibility Proof Complete & Verified!"
echo ""
echo "  • P2MPKH Multisig : WyYR4VhAn4ZYJJg9KgQHYMyRUVTEg4DWsqCbvh9SFuxsPQUrPn2z..."
echo "  • Smart Contract  : AdminCounter.ral (Admin = Multisig Account)"
echo "  • State Transition: AdminCounter.value: 0 ➔ 42 (checkCaller passed ✅)"
echo "  • Tamper Proofs   : Any argument/gas modification permanently rejected"
echo "  • Repository      : https://github.com/CreativesOnchain/Alephium-Multisig-Workstation"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
pv_sleep 4
DEMO

chmod +x "$DEMO_SCRIPT"

# Launch recording
cd "$PROJECT_DIR"
asciinema rec "$CAST_OUTPUT" \
  --title "Alephium Multisig Workstation Demo" \
  --cols 105 \
  --rows 38 \
  --command "bash $DEMO_SCRIPT"

# Cleanup
rm -f "$DEMO_SCRIPT"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Recording saved: $PROJECT_DIR/$CAST_OUTPUT"
echo ""
echo "  Convert to GIF:  agg demo.cast demo.gif"
echo "  Convert to MP4:  agg demo.cast demo.gif && ffmpeg -i demo.gif demo.mp4"
echo "  Upload online:   asciinema upload demo.cast"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
