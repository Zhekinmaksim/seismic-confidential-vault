import { createWalletClient, createPublicClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { seismicDevnet } from "seismic-viem/chains";
import { walletActionsSeismic } from "seismic-viem";

// -----------------------------------------------------------------------
//  Configuration
// -----------------------------------------------------------------------

const RPC_URL = process.env.RPC_URL || "https://node-2.seismicdev.net/rpc";
const PRIVKEY = process.env.PRIVKEY;
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS;

if (!PRIVKEY || !CONTRACT_ADDRESS) {
  console.error("ERROR: Set PRIVKEY and CONTRACT_ADDRESS environment variables");
  console.error("  export PRIVKEY=0x...");
  console.error("  export CONTRACT_ADDRESS=0x...");
  process.exit(1);
}

// -----------------------------------------------------------------------
//  ABI (only the functions we use)
// -----------------------------------------------------------------------

const VAULT_ABI = parseAbi([
  "function storeSecret(suint256 _secret, string _label) external",
  "function updateSecret(uint256 _index, suint256 _newSecret) external",
  "function deleteSecret(uint256 _index) external",
  "function getSecret(uint256 _index) external view returns (suint256)",
  "function getLabel(uint256 _index) external view returns (string)",
  "function getEntryCount() external view returns (suint256)",
  "function getTotalOps() external view returns (suint256)",
]);

// -----------------------------------------------------------------------
//  Setup clients
// -----------------------------------------------------------------------

const account = privateKeyToAccount(PRIVKEY as `0x${string}`);

const walletClient = createWalletClient({
  account,
  chain: seismicDevnet,
  transport: http(RPC_URL),
}).extend(walletActionsSeismic());

const publicClient = createPublicClient({
  chain: seismicDevnet,
  transport: http(RPC_URL),
});

// -----------------------------------------------------------------------
//  Main interaction flow
// -----------------------------------------------------------------------

async function main() {
  console.log("=".repeat(50));
  console.log("  ConfidentialVault — CLI Interaction Demo");
  console.log("=".repeat(50));
  console.log(`  Wallet:   ${account.address}`);
  console.log(`  Contract: ${CONTRACT_ADDRESS}`);
  console.log("");

  // 1. Store three encrypted secrets
  console.log("[1/6] Storing secret #0 (label: 'gmail-password')...");
  let tx = await walletClient.writeContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "storeSecret",
    args: [BigInt(123456), "gmail-password"],
  });
  await publicClient.waitForTransactionReceipt({ hash: tx });
  console.log("  -> tx:", tx);

  console.log("[2/6] Storing secret #1 (label: 'ssh-key-hash')...");
  tx = await walletClient.writeContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "storeSecret",
    args: [BigInt(987654321), "ssh-key-hash"],
  });
  await publicClient.waitForTransactionReceipt({ hash: tx });
  console.log("  -> tx:", tx);

  // 2. Read back the secrets (shielded reads)
  console.log("[3/6] Reading secret #0 (shielded read)...");
  const secret0 = await publicClient.readContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "getSecret",
    args: [BigInt(0)],
  });
  console.log(`  -> secret #0 = ${secret0} (should be 123456)`);

  const label0 = await publicClient.readContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "getLabel",
    args: [BigInt(0)],
  });
  console.log(`  -> label  #0 = "${label0}"`);

  // 3. Update a secret
  console.log("[4/6] Updating secret #0 to new value...");
  tx = await walletClient.writeContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "updateSecret",
    args: [BigInt(0), BigInt(999999)],
  });
  await publicClient.waitForTransactionReceipt({ hash: tx });
  console.log("  -> tx:", tx);

  // 4. Verify updated value
  console.log("[5/6] Reading updated secret #0...");
  const updatedSecret = await publicClient.readContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "getSecret",
    args: [BigInt(0)],
  });
  console.log(`  -> secret #0 = ${updatedSecret} (should be 999999)`);

  // 5. Check entry count
  console.log("[6/6] Reading entry count (shielded)...");
  const count = await publicClient.readContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "getEntryCount",
  });
  console.log(`  -> entry count = ${count} (should be 2)`);

  console.log("");
  console.log("=".repeat(50));
  console.log("  All interactions complete!");
  console.log("  On-chain observers see ONLY encrypted data (0x000...)");
  console.log("  Only YOU can decrypt your secrets via Seismic reads.");
  console.log("=".repeat(50));
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
