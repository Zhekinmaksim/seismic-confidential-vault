# 🔐 ConfidentialVault — Encrypted On-Chain Secret Storage on Seismic

> A fully encrypted secret/password vault smart contract built on [Seismic](https://seismic.systems/), the privacy-enabled L1 blockchain. All sensitive data uses **shielded types** (`suint256`, `sbool`) — on-chain observers see only `0x000...`, while only the wallet owner can decrypt their secrets.

## What is this?

**ConfidentialVault** is an example dApp for Seismic Devnet that demonstrates:

- **`suint256`** — encrypted integer storage (secret values, counters)
- **`sbool`** — encrypted boolean flags (active/deleted status)
- **Shielded writes** — transactions that store encrypted data
- **Shielded reads** — only the tx signer can decrypt returned values
- **Per-user isolation** — each wallet has its own encrypted entry space

Users can **store**, **update**, **delete**, and **retrieve** encrypted secrets, each associated with a plaintext label (e.g. "gmail", "ssh-key"). The secret values themselves are never visible on-chain to anyone except the owner.

## Project Structure

```
seismic-confidential-vault/
├── packages/
│   ├── contracts/                # Solidity smart contract
│   │   ├── src/
│   │   │   └── ConfidentialVault.sol   # Main contract
│   │   ├── script/
│   │   │   ├── DeployVault.s.sol       # Deployment script
│   │   │   └── deploy.sh              # One-click deploy
│   │   ├── test/
│   │   │   └── ConfidentialVault.t.sol # Unit tests
│   │   ├── foundry.toml
│   │   └── .env.example
│   └── cli/                      # TypeScript CLI
│       ├── interact.ts                 # Interaction demo
│       ├── script/
│       │   └── interact.sh             # One-click interact
│       └── package.json
├── .gitignore
├── LICENSE
└── README.md
```

---

## Prerequisites

| Tool | Purpose | Install |
|------|---------|---------|
| **Rust** | Compilation toolchain | `curl https://sh.rustup.rs -sSf \| sh` |
| **jq** | JSON processing | `brew install jq` (Mac) / `sudo apt-get install jq` (Linux) |
| **Seismic Foundry** | `sforge`, `scast`, `ssolc` | See Step 2 below |
| **Bun** | JS runtime for CLI | `curl -fsSL https://bun.sh/install \| bash` |
| **Git** | Version control | Usually pre-installed |

---

## Step-by-Step Guide

### Step 0: Install Rust

```bash
curl https://sh.rustup.rs -sSf | sh
# Choose default (just press Enter)
. "$HOME/.cargo/env"
```

### Step 1: Install jq

**Mac:**
```bash
brew install jq
```

**Linux (Ubuntu/Debian):**
```bash
sudo apt-get install -y jq
```

### Step 2: Install Seismic Foundry (sforge, scast, ssolc)

```bash
curl -L \
     -H "Accept: application/vnd.github.v3.raw" \
     "https://api.github.com/repos/SeismicSystems/seismic-foundry/contents/sfoundryup/install?ref=seismic" | bash
source ~/.bashrc   # or ~/.zshrc on Mac
```

Then run `sfoundryup` to install the tools:

```bash
sfoundryup
```

> ⏳ This takes 5–60 minutes depending on your machine. Stalling at 98% is normal.

### Step 3: Install Bun

```bash
curl -fsSL https://bun.sh/install | bash
source ~/.bashrc
```

### Step 4: Clone this repository

```bash
git clone https://github.com/YOUR_USERNAME/seismic-confidential-vault.git
cd seismic-confidential-vault
```

### Step 5: Run tests locally

```bash
cd packages/contracts
sforge test -vv
```

You should see output like:
```
[PASS] test_StoreAndRetrieveSecret()
[PASS] test_EntryCountIncrements()
[PASS] test_UpdateSecret()
[PASS] test_DeleteSecret()
[PASS] test_IsolationBetweenUsers()
[PASS] test_TotalOpsCounter()
```

### Step 6: Deploy to Seismic Devnet

```bash
cd packages/contracts
bash script/deploy.sh
```

The script will:
1. Generate a new wallet (or load existing from `.env`)
2. Show your wallet address
3. Ask you to fund it via the [Seismic Faucet](https://faucet-2.seismicdev.net/)
4. Deploy `ConfidentialVault` to devnet
5. Print the deployed contract address

**Save the contract address** — you need it for the next step.

### Step 7: Interact with the contract via CLI

```bash
cd packages/cli
bun install

# Set the contract address from the deploy output
export CONTRACT_ADDRESS=0xYourDeployedAddress

bash script/interact.sh
```

The CLI will:
1. Store two encrypted secrets with labels
2. Read them back via shielded reads
3. Update a secret
4. Verify the update
5. Display entry count

---

## How Seismic Encryption Works Here

| What | On-chain visibility | Who can read |
|------|-------------------|--------------|
| Secret values (`suint256`) | `0x000...000` | Only the wallet owner |
| Active flags (`sbool`) | `0x000...000` | Only the wallet owner |
| Entry count (`suint256`) | `0x000...000` | Only the wallet owner |
| Labels (`string`) | Visible | Anyone |
| Events (store/update/delete) | Visible | Anyone |

The key insight: **all `stype` variables are stored encrypted on-chain** using Seismic's CSTORE/CLOAD instructions. When you call `getSecret()`, only your wallet's TEE-signed request can decrypt the response. Observers on the block explorer see zeros.

---

## Publishing to GitHub

```bash
# 1. Create a new repo on GitHub (do NOT initialize with README)
# 2. In your project root:

cd seismic-confidential-vault
git init
git add .
git commit -m "feat: ConfidentialVault — encrypted secret storage on Seismic"

git remote add origin https://github.com/YOUR_USERNAME/seismic-confidential-vault.git
git branch -M main
git push -u origin main
```

### Recommended GitHub settings:
- **Description:** "🔐 Encrypted on-chain secret vault built on Seismic (suint256, sbool). All secrets invisible on-chain."
- **Topics:** `seismic`, `blockchain`, `privacy`, `encrypted-smart-contract`, `solidity`, `devnet`
- **License:** MIT

---

## Seismic Devnet Info

| Parameter | Value |
|-----------|-------|
| Network Name | Seismic devnet |
| Chain ID | 5124 |
| RPC (HTTP) | https://node-2.seismicdev.net/rpc |
| RPC (WS) | wss://node-2.seismicdev.net/ws |
| Explorer | https://explorer-2.seismicdev.net/ |
| Faucet | https://faucet-2.seismicdev.net/ |
| Currency | ETH (testnet) |

> ⚠️ This is a testnet with known decryption keys. Do NOT store real sensitive data!

---

## Troubleshooting

| Error | Fix |
|-------|-----|
| `command not found: sfoundryup` | Restart terminal after installing |
| `command not found: sforge` | Run `sfoundryup` first |
| `Address not funded` | Go to [faucet](https://faucet-2.seismicdev.net/) and fund your address |
| `Command 'bun' not found` | `export PATH="/home/$(whoami)/.bun/bin:$PATH"` |
| `linker 'cc' not found` | `sudo apt update && sudo apt install -y build-essential` |
| `cargo not found` | `sudo apt install cargo -y` |

---

## Links

- [Seismic Docs](https://docs.seismic.systems/)
- [Seismic Devnet Guide](https://docs.seismic.systems/appendix/devnet)
- [Seismic Solidity Reference](https://github.com/SeismicSystems/seismic-solidity)
- [Seismic Discord](https://discord.com/invite/seismic)

---

## License

MIT
