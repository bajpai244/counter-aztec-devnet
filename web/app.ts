/**
 * Aztec Counter Web App
 * 
 * Browser-based deployment and interaction with the secret-proving counter contract.
 */

import { createAztecNodeClient } from "@aztec/aztec.js/node";
import { AztecAddress } from "@aztec/stdlib/aztec-address";
import { SponsoredFeePaymentMethod } from "@aztec/aztec.js/fee";
import { Fr } from "@aztec/foundation/curves/bn254";
import { GrumpkinScalar } from "@aztec/foundation/curves/grumpkin";
import { CounterContract } from "../artifacts/Counter";  
import { SponsoredFPCContract } from "@aztec/noir-contracts.js/SponsoredFPC";

// Configuration
const DEVNET_NODE_URL = "https://devnet-6.aztec-labs.com";
const SPONSORED_FPC_ADDRESS = "0x1586f476995be97f07ebd415340a14be48dc28c6c661cc6bdddb80ae790caa4e";

// State
let wallet: any = null;
let node: any = null;
let accountAddress: AztecAddress | null = null;
let contract: CounterContract | null = null;
let secretHash: string = "";

// DOM Elements - will be initialized after DOM is ready
let setupSection: HTMLDivElement;
let setupStatus: HTMLDivElement;
let deployBtn: HTMLButtonElement;
let contractSection: HTMLDivElement;
let counterSection: HTMLDivElement;
let incrementSection: HTMLDivElement;
let contractAddressEl: HTMLDivElement;
let accountAddressEl: HTMLDivElement;
let secretHashEl: HTMLDivElement;
let counterValueEl: HTMLDivElement;
let secretInput: HTMLInputElement;
let incrementBtn: HTMLButtonElement;
let refreshBtn: HTMLButtonElement;
let incrementStatus: HTMLDivElement;
let logEl: HTMLDivElement;

// Initialize DOM elements
function initDomElements() {
  setupSection = document.getElementById("setup-section") as HTMLDivElement;
  setupStatus = document.getElementById("setup-status") as HTMLDivElement;
  deployBtn = document.getElementById("deploy-btn") as HTMLButtonElement;
  contractSection = document.getElementById("contract-section") as HTMLDivElement;
  counterSection = document.getElementById("counter-section") as HTMLDivElement;
  incrementSection = document.getElementById("increment-section") as HTMLDivElement;
  contractAddressEl = document.getElementById("contract-address") as HTMLDivElement;
  accountAddressEl = document.getElementById("account-address") as HTMLDivElement;
  secretHashEl = document.getElementById("secret-hash") as HTMLDivElement;
  counterValueEl = document.getElementById("counter-value") as HTMLDivElement;
  secretInput = document.getElementById("secret-input") as HTMLInputElement;
  incrementBtn = document.getElementById("increment-btn") as HTMLButtonElement;
  refreshBtn = document.getElementById("refresh-btn") as HTMLButtonElement;
  incrementStatus = document.getElementById("increment-status") as HTMLDivElement;
  logEl = document.getElementById("log") as HTMLDivElement;
}

// Logger
function log(message: string, type: "info" | "success" | "error" = "info") {
  const time = new Date().toLocaleTimeString();
  const entry = document.createElement("div");
  entry.className = "log-entry";
  entry.innerHTML = `<span class="log-time">[${time}]</span> ${message}`;
  
  if (type === "error") {
    entry.style.color = "#f44336";
  } else if (type === "success") {
    entry.style.color = "#4caf50";
  }
  
  logEl.appendChild(entry);
  logEl.scrollTop = logEl.scrollHeight;
  console.log(`[${type}] ${message}`);
}

// Update status display
function updateStatus(element: HTMLDivElement, message: string, state: "pending" | "success" | "error") {
  element.className = `status ${state}`;
  const icon = state === "pending" ? '<div class="spinner"></div>' : 
               state === "success" ? "✅" : "❌";
  element.innerHTML = `${icon} <span>${message}</span>`;
}

// Initialize the app
async function init() {
  log("Initializing Aztec client...");
  
  try {
    // Create node client
    node = createAztecNodeClient(DEVNET_NODE_URL);
    log("Connected to devnet node");
    
    // Create wallet with proving enabled (dynamically import to handle WASM)
    log("Creating TestWallet (this may take a moment)...");
    const { TestWallet } = await import("@aztec/test-wallet/client/lazy");
    wallet = await TestWallet.create(node, { proverEnabled: true });
    log("Wallet created successfully", "success");
    
    // Show deploy button
    setupStatus.classList.add("hidden");
    deployBtn.classList.remove("hidden");
    
  } catch (error: any) {
    log(`Initialization failed: ${error.message}`, "error");
    updateStatus(setupStatus, `Failed: ${error.message}`, "error");
  }
}

// Deploy contract
async function deployContract() {
  if (!wallet) return;
  
  deployBtn.disabled = true;
  deployBtn.textContent = "Deploying...";
  setupStatus.classList.remove("hidden");
  updateStatus(setupStatus, "Creating account and deploying contract...", "pending");
  
  try {
    // Create account
    log("Creating Schnorr account...");
    const secretKey = Fr.random();
    const salt = Fr.random();
    const signingKey = GrumpkinScalar.random();
    
    const accountManager = await wallet.createSchnorrAccount(secretKey, salt, signingKey);
    accountAddress = accountManager.address;
    log(`Account created: ${accountAddress.toString().slice(0, 20)}...`, "success");
    
    // Register SponsoredFPC
    log("Registering SponsoredFPC...");
    const sponsoredFpcAddress = AztecAddress.fromString(SPONSORED_FPC_ADDRESS);
    const sponsoredFpcInstance = await node.getContract(sponsoredFpcAddress);
    
    if (!sponsoredFpcInstance) {
      throw new Error("SponsoredFPC not found");
    }
    
    await wallet.registerContract(sponsoredFpcInstance, SponsoredFPCContract.artifact);
    log("SponsoredFPC registered", "success");
    
    const sponsoredPaymentMethod = new SponsoredFeePaymentMethod(sponsoredFpcAddress);
    
    // Deploy account
    log("Deploying account (this may take 1-2 minutes for proving)...");
    const deployAccountMethod = await accountManager.getDeployMethod();
    await deployAccountMethod
      .send({ from: AztecAddress.ZERO, fee: { paymentMethod: sponsoredPaymentMethod } })
      .wait();
    log("Account deployed", "success");
    
    // Deploy contract
    log("Deploying Counter contract (this may take 1-2 minutes for proving)...");
    contract = await CounterContract.deploy(wallet)
      .send({
        from: accountAddress,
        fee: { paymentMethod: sponsoredPaymentMethod },
      })
      .deployed();
    
    log(`Contract deployed: ${contract.address.toString().slice(0, 20)}...`, "success");
    
    // Get secret hash
    const hash = await contract.methods.get_secret_hash().simulate({ from: accountAddress });
    secretHash = hash.toString();
    
    // Update UI
    contractAddressEl.textContent = contract.address.toString();
    accountAddressEl.textContent = accountAddress.toString();
    secretHashEl.textContent = secretHash.slice(0, 30) + "...";
    
    // Show sections
    setupSection.classList.add("hidden");
    contractSection.classList.remove("hidden");
    counterSection.classList.remove("hidden");
    incrementSection.classList.remove("hidden");
    
    // Load initial counter value
    await refreshCounter();
    
    log("Setup complete! You can now interact with the contract.", "success");
    
  } catch (error: any) {
    log(`Deployment failed: ${error.message}`, "error");
    updateStatus(setupStatus, `Failed: ${error.message}`, "error");
    deployBtn.disabled = false;
    deployBtn.textContent = "Deploy Contract";
  }
}

// Refresh counter value
async function refreshCounter() {
  if (!contract || !accountAddress) return;
  
  refreshBtn.disabled = true;
  refreshBtn.textContent = "Refreshing...";
  
  try {
    const count = await contract.methods.get_count().simulate({ from: accountAddress });
    counterValueEl.textContent = count.toString();
    log(`Counter refreshed: ${count}`);
  } catch (error: any) {
    log(`Failed to refresh counter: ${error.message}`, "error");
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.textContent = "🔄 Refresh";
  }
}

// Increment with secret
async function incrementWithSecret() {
  if (!contract || !accountAddress || !wallet) return;
  
  const secretValue = secretInput.value.trim();
  if (!secretValue) {
    alert("Please enter the secret value");
    return;
  }
  
  incrementBtn.disabled = true;
  incrementBtn.textContent = "Proving... (this may take 1-2 minutes)";
  incrementStatus.classList.remove("hidden");
  updateStatus(incrementStatus, "Generating proof...", "pending");
  
  try {
    const secret = parseInt(secretValue);
    if (isNaN(secret)) {
      throw new Error("Secret must be a number");
    }
    
    log(`Proving knowledge of secret: ${secret}...`);
    
    // Get sponsored payment method
    const sponsoredFpcAddress = AztecAddress.fromString(SPONSORED_FPC_ADDRESS);
    const sponsoredPaymentMethod = new SponsoredFeePaymentMethod(sponsoredFpcAddress);
    
    // Call increment_with_secret
    const tx = await contract.methods.increment_with_secret(secret, BigInt(secretHash))
      .send({ 
        from: accountAddress, 
        fee: { paymentMethod: sponsoredPaymentMethod } 
      })
      .wait();
    
    updateStatus(incrementStatus, `Success! Block ${tx.blockNumber}`, "success");
    log(`Secret proved! Counter incremented in block ${tx.blockNumber}`, "success");
    
    // Clear input
    secretInput.value = "";
    
    // Refresh counter
    await refreshCounter();
    
  } catch (error: any) {
    const errorMsg = error.message || String(error);
    
    if (errorMsg.includes("Invalid secret")) {
      updateStatus(incrementStatus, "❌ Invalid secret! Try again.", "error");
      log("Invalid secret provided", "error");
    } else {
      updateStatus(incrementStatus, `Failed: ${errorMsg.slice(0, 100)}...`, "error");
      log(`Increment failed: ${errorMsg}`, "error");
    }
  } finally {
    incrementBtn.disabled = false;
    incrementBtn.textContent = "Prove Secret & Increment";
  }
}

// Initialize when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  initDomElements();
  
  // Event listeners
  deployBtn.addEventListener("click", deployContract);
  refreshBtn.addEventListener("click", refreshCounter);
  incrementBtn.addEventListener("click", incrementWithSecret);
  
  // Enter key on secret input
  secretInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      incrementWithSecret();
    }
  });
  
  // Start initialization
  log("Starting Aztec Counter Web App...");
  init();
});
