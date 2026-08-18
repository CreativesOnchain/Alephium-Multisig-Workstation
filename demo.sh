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
# Give each command a moment so viewers can follow along

pv_sleep() { sleep "$1"; }

clear
echo "╔════════════════════════════════════════════════════════╗"
echo "║   Alephium Native Multisig Contract Operations         ║"
echo "║   Workstation — Live Demo                              ║"
echo "╚════════════════════════════════════════════════════════╝"
echo ""
echo "  GitHub: github.com/CreativesOnchain/Alephium-Multisig-Workstation"
echo "  Stack : TypeScript · @alephium/web3 3.0.5 · Vitest"
echo ""
pv_sleep 3

# ── Step 0: Show the project structure ───────────────────────────────────────
echo "━━━  Project structure  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
find . -not -path '*/node_modules/*' -not -path '*/.git/*' \
       -not -path '*/artifacts/ts/*' \
  | sort | head -40
echo ""
pv_sleep 3

# ── Step 1: Run the automated test suite ─────────────────────────────────────
echo "━━━  Step 1 of 4: Automated tests (no network required)  ━━"
echo ""
echo "$ npm test"
echo ""
pv_sleep 1
npm test --silent 2>&1
echo ""
pv_sleep 3

# ── Step 2: Generate key pairs ───────────────────────────────────────────────
echo "━━━  Step 2 of 4: Generate 3 Group-0 key pairs  ━━━━━━━━━━"
echo ""
echo "$ npm run generate-keys"
echo ""
pv_sleep 1
# Delete existing keys so we demo fresh generation
rm -f fixtures/signer-keys.json
npm run generate-keys --silent 2>&1
echo ""
pv_sleep 3

# ── Step 3: Derive the multisig address ──────────────────────────────────────
echo "━━━  Step 3 of 4: Derive 2-of-3 P2MPKH multisig address  ━━"
echo ""
echo "$ npm run create-multisig"
echo ""
pv_sleep 1
npm run create-multisig --silent 2>&1
echo ""
pv_sleep 4

# ── Step 4: Show the output fixtures ─────────────────────────────────────────
echo "━━━  Step 4 of 4: Output artifacts  ━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "$ cat fixtures/multisig-config.json"
echo ""
pv_sleep 1
cat fixtures/multisig-config.json
echo ""
pv_sleep 3

# ── Wrap up ───────────────────────────────────────────────────────────────────
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  ✅  To run the full end-to-end flow (requires testnet ALPH):"
echo ""
echo "      npm run e2e"
echo ""
echo "  ⛽  Fund the multisig address at:"
echo "      https://faucet.testnet.alephium.org"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
pv_sleep 4
DEMO

chmod +x "$DEMO_SCRIPT"

# Launch recording
cd "$PROJECT_DIR"
asciinema rec "$CAST_OUTPUT" \
  --title "Alephium Multisig Workstation Demo" \
  --cols 100 \
  --rows 35 \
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
