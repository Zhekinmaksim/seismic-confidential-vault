#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLI_DIR="$(dirname "$SCRIPT_DIR")"
CONTRACT_DIR="$CLI_DIR/../contracts"

echo "============================================"
echo "  ConfidentialVault — Interact via CLI"
echo "============================================"
echo ""

# Load contract .env
if [ -f "$CONTRACT_DIR/.env" ]; then
    source "$CONTRACT_DIR/.env"
else
    echo "ERROR: No .env found. Deploy the contract first!"
    echo "  cd packages/contracts && bash script/deploy.sh"
    exit 1
fi

# Check for CONTRACT_ADDRESS
if [ -z "$CONTRACT_ADDRESS" ]; then
    echo "Enter the deployed contract address (from deploy output):"
    read CONTRACT_ADDRESS
    echo "CONTRACT_ADDRESS=$CONTRACT_ADDRESS" >> "$CONTRACT_DIR/.env"
fi

export RPC_URL
export PRIVKEY
export CONTRACT_ADDRESS

cd "$CLI_DIR"
bun run interact.ts
