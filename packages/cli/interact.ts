import { createPublicClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  seismicTestnet,
  createShieldedWalletClient,
} from "seismic-viem";

const RPC_URL = process.env.RPC_URL || "https://node-2.seismicdev.net/rpc";
const PRIVKEY = process.env.PRIVKEY;
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS;

if (!PRIVKEY || !CONTRACT_ADDRESS) {
  console.error("ERROR: Set PRIVKEY and CONTRACT_ADDRESS environment variables");
  process.exit(1);
}

const VAULT_ABI = [
  {
    name: "storeSecret",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "_secret", type: "suint256" },
      { name: "_label",  type: "string"   },
    ],
    outputs: [],
  },
  {
    name: "updateSecret",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "_index",     type: "uint256"  },
      { name: "_newSecret", type: "suint256" },
    ],
    outputs: [],
  },
  {
    name: "deleteSecret",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "_index", type: "uint256" }],
    outputs: [],
  },
  {
    name: "getSecret",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "_index", type: "uint256" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "getLabel",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "_index", type: "uint256" }],
    outputs: [{ name: "", type: "string" }],
  },
  {
    name: "getEntryCount",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "getTotalOps",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

const account = privateKeyToAccount(PRIVKEY as `0x${string}`);

const walletClient = await createShieldedWalletClient({
  account,
  chain: seismicTestnet,
  transport: http(RPC_URL),
});

const publicClient = createPublicClient({
  chain: seismicTestnet,
  transport: http(RPC_URL),
});

// Хелпер для читающих вызовов — использует walletClient.readContract
// чтобы msg.sender был правильным (подписанный read)
const w = walletClient as any;

async function main() {
  console.log("=".repeat(50));
  console.log("  ConfidentialVault — CLI Interaction Demo");
  console.log("=".repeat(50));
  console.log(`  Wallet:   ${account.address}`);
  console.log(`  Contract: ${CONTRACT_ADDRESS}`);
  console.log("");

  console.log("[1/6] Storing secret #0 (label: 'gmail-password')...");
  let tx = await w.writeContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "storeSecret",
    args: [BigInt(123456), "gmail-password"],
  });
  await publicClient.waitForTransactionReceipt({ hash: tx });
  console.log("  -> tx:", tx);

  console.log("[2/6] Storing secret #1 (label: 'ssh-key-hash')...");
  tx = await w.writeContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "storeSecret",
    args: [BigInt(987654321), "ssh-key-hash"],
  });
  await publicClient.waitForTransactionReceipt({ hash: tx });
  console.log("  -> tx:", tx);

  // Для чтения используем walletClient.readContract — он подписывает запрос
  // чтобы контракт знал msg.sender и мог вернуть зашифрованные данные
  console.log("[3/6] Reading secret #0 (signed read)...");
  const secret0 = await w.readContract({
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

  console.log("[4/6] Updating secret #0...");
  tx = await w.writeContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "updateSecret",
    args: [BigInt(0), BigInt(999999)],
  });
  await publicClient.waitForTransactionReceipt({ hash: tx });
  console.log("  -> tx:", tx);

  console.log("[5/6] Reading updated secret #0 (signed read)...");
  const updatedSecret = await w.readContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    abi: VAULT_ABI,
    functionName: "getSecret",
    args: [BigInt(0)],
  });
  console.log(`  -> secret #0 = ${updatedSecret} (should be 999999)`);

  console.log("[6/6] Reading entry count (signed read)...");
  const count = await w.readContract({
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