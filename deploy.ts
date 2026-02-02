#!/usr/bin/env node
/**
 * Counter Contract Deployment Script for Aztec Devnet
 * 
 * This script deploys the Counter contract to the Aztec devnet using
 * the sponsored fee payment method (no need for fee juice).
 */

import { createAztecNodeClient } from "@aztec/aztec.js/node";
import { TestWallet } from "@aztec/test-wallet/server";
import { AztecAddress } from "@aztec/stdlib/aztec-address";
import { SponsoredFeePaymentMethod } from "@aztec/aztec.js/fee";
import { Fr } from "@aztec/foundation/curves/bn254";
import { GrumpkinScalar } from "@aztec/foundation/curves/grumpkin";
import { CounterContract } from "./artifacts/Counter.js";
import { SponsoredFPCContract } from "@aztec/noir-contracts.js/SponsoredFPC";

// Devnet configuration
const DEVNET_NODE_URL = "https://devnet-6.aztec-labs.com";
const SPONSORED_FPC_ADDRESS = "0x1586f476995be97f07ebd415340a14be48dc28c6c661cc6bdddb80ae790caa4e";

async function main() {
  console.log("🚀 Counter Contract Deployment to Aztec Devnet");
  console.log("=" .repeat(50));

  // Connect to devnet node
  console.log(`\n📡 Connecting to devnet at ${DEVNET_NODE_URL}...`);
  const node = createAztecNodeClient(DEVNET_NODE_URL);
  
  // Create a test wallet (this creates a PXE that connects to the node)
  // Note: proverEnabled must be true for devnet as it requires valid proofs
  console.log("\n👤 Creating new Schnorr account...");
  const wallet = await TestWallet.create(node, { proverEnabled: true });
  
  // Create account credentials
  const secretKey = Fr.random();
  const salt = Fr.random();
  const signingKey = GrumpkinScalar.random();
  
  // Use the wallet's built-in method to create a Schnorr account
  const accountManager = await wallet.createSchnorrAccount(secretKey, salt, signingKey);
  
  const accountAddress = accountManager.address;
  console.log(`   Account address: ${accountAddress}`);

  // Get sponsored FPC address and register it
  const sponsoredFpcAddress = AztecAddress.fromString(SPONSORED_FPC_ADDRESS);
  console.log("\n💰 Fetching and registering SponsoredFPC contract...");
  
  // Get the contract instance from the node
  const sponsoredFpcInstance = await node.getContract(sponsoredFpcAddress);
  if (!sponsoredFpcInstance) {
    throw new Error(`SponsoredFPC contract not found at ${sponsoredFpcAddress}`);
  }
  
  // Register the contract with the wallet
  await wallet.registerContract(sponsoredFpcInstance, SponsoredFPCContract.artifact);
  console.log("   SponsoredFPC contract registered");
  
  // Create sponsored fee payment method
  const sponsoredPaymentMethod = new SponsoredFeePaymentMethod(sponsoredFpcAddress);

  // Deploy the account contract using the AccountManager's deploy method
  // Note: Account contracts must be deployed from AztecAddress.ZERO with sponsored fees
  console.log("\n🔑 Deploying account...");
  console.log("   (This may take a few minutes for proving on first run)");
  
  const deployAccountMethod = await accountManager.getDeployMethod();
  const accountTx = await deployAccountMethod
    .send({ from: AztecAddress.ZERO, fee: { paymentMethod: sponsoredPaymentMethod } })
    .wait();
  console.log(`   Account deployed in block ${accountTx.blockNumber}`);

  // Deploy the Counter contract
  console.log("\n📦 Deploying Counter contract...");
  
  try {
    const deployTx = CounterContract.deploy(wallet)
      .send({
        from: accountAddress,
        fee: { paymentMethod: sponsoredPaymentMethod },
      });

    // Get transaction hash
    const txHash = await deployTx.getTxHash();
    console.log(`\n⏳ Deployment transaction sent: ${txHash}`);
    console.log("   Waiting for transaction to be mined...");

    // Wait for deployment (devnet has ~36 second block times)
    const contract = await deployTx.deployed();
    
    console.log("\n✅ Contract deployed successfully!");
    console.log("=".repeat(50));
    console.log(`📍 Contract Address: ${contract.address}`);
    console.log(`🔗 View on Explorer: https://aztecscan.xyz/address/${contract.address}`);
    console.log("=".repeat(50));

    // Test the contract - get initial count
    console.log("\n🧪 Testing contract...");
    const initialCount = await contract.methods.get_count().simulate({ from: accountAddress });
    console.log(`   Initial count: ${initialCount}`);

    // Increment the counter
    console.log("\n⬆️  Incrementing counter...");
    const incrementTx = await contract.methods.increment()
      .send({ 
        from: accountAddress, 
        fee: { paymentMethod: sponsoredPaymentMethod } 
      })
      .wait();
    console.log(`   Incremented in block ${incrementTx.blockNumber}`);

    // Get updated count
    const newCount = await contract.methods.get_count().simulate({ from: accountAddress });
    console.log(`   New count: ${newCount}`);

    console.log("\n✨ Deployment and test complete!");
    
  } catch (error: any) {
    if (error.message?.includes("Timeout awaiting isMined")) {
      console.log("\n⏱️  Transaction is still being mined (this is normal on devnet).");
      console.log("   Check the explorer in a few minutes for the deployment status.");
    } else {
      console.error("\n❌ Deployment failed:", error.message || error);
      process.exit(1);
    }
  }
}

// Run the deployment
main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
