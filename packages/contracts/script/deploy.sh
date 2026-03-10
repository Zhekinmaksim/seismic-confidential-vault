#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTRACT_DIR="$(dirname "$SCRIPT_DIR")"
COMMON_DIR="$CONTRACT_DIR/../../packages/common"

echo "============================================"
echo "  ConfidentialVault — Deploy to Seismic Devnet"
echo "============================================"
echo ""

# --- Generate or load wallet ---
if [ -f "$CONTRACT_DIR/.env" ]; then
    source "$CONTRACT_DIR/.env"
    echo "[+] Loaded existing wallet from .env"
else
    echo "[*] Generating new wallet..."
    PRIVKEY=$(openssl rand -hex 32)
    WALLET_ADDRESS=$(scast wallet address --private-key "0x$PRIVKEY" 2>/dev/null || echo "unknown")
    
    cat > "$CONTRACT_DIR/.env" << EOF
RPC_URL=https://node-2.seismicdev.net/rpc
PRIVKEY=0x$PRIVKEY
EOF
    source "$CONTRACT_DIR/.env"
    echo "[+] New wallet generated."
fi

WALLET_ADDRESS=$(scast wallet address --private-key "$PRIVKEY" 2>/dev/null || echo "unknown")
echo "[*] Wallet address: $WALLET_ADDRESS"
echo ""

# --- Check balance ---
BALANCE=$(scast balance "$WALLET_ADDRESS" --rpc-url "$RPC_URL" 2>/dev/null || echo "0")

if [ "$BALANCE" = "0" ] || [ "$BALANCE" = "0x0" ]; then
    echo "============================================"
    echo "  Your wallet needs testnet ETH!"
    echo ""
    echo "  1. Go to: https://faucet-2.seismicdev.net/"
    echo "  2. Paste this address: $WALLET_ADDRESS"
    echo "  3. Wait for the green confirmation"
    echo "============================================"
    echo ""
    read -p "Press Enter after funding your wallet..."
fi

echo ""
echo "[*] Deploying ConfidentialVault..."
echo ""

cd "$CONTRACT_DIR"
source .env

sforge script script/DeployVault.s.sol:DeployVault \
    --rpc-url "$RPC_URL" \
    --broadcast \
    --private-key "$PRIVKEY"

echo ""
echo "============================================"
echo "  ConfidentialVault deployed successfully!"
echo "  Explorer: https://explorer-2.seismicdev.net/"
echo "============================================"
