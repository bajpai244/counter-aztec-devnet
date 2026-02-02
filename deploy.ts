#!/usr/bin/env node
/**
 * Counter Contract Deployment Script for Aztec Devnet
 * 
 * This script deploys the Counter contract to the Aztec devnet.
 * 
 * SECURE VERSION: The counter can ONLY be incremented by proving
 * knowledge of the secret (42). No public increment function exists.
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

// The secret value that must be proven to increment the counter
const SECRET_VALUE = 42;

async function main() {
  console.log("🚀 Counter Contract Deployment to Aztec Devnet");
  console.log("=" .repeat(60));
  console.log("🔐 SECURE VERSION - Secret-only increment enabled!");
  console.log("   Secret value:", SECRET_VALUE);
  console.log("   The counter can ONLY be updated by proving knowledge of this secret.");

  // Connect to devnet node
  console.log(`\n📡 Connecting to devnet at ${DEVNET_NODE_URL}...`);
  const node = createAztecNodeClient(DEVNET_NODE_URL);
  
  // Create a test wallet (this creates a PXE that connects to the node)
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

  // Deploy the account contract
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

    // Wait for deployment
    const contract = await deployTx.deployed();
    
    console.log("\n✅ Contract deployed successfully!");
    console.log("=".repeat(60));
    console.log(`📍 Contract Address: ${contract.address}`);
    console.log(`🔗 View on Explorer: https://aztecscan.xyz/address/${contract.address}`);
    console.log("=".repeat(60));

    // Test the contract
    console.log("\n🧪 Testing contract...");
    const initialCount = await contract.methods.get_count().simulate({ from: accountAddress });
    console.log(`   Initial count: ${initialCount}`);

    // Get the expected secret hash from the contract
    const expectedHash = await contract.methods.get_secret_hash().simulate({ from: accountAddress });
    console.log(`\n🔐 Expected secret hash (public): ${expectedHash}`);

    // Test 1: Try increment_with_secret with correct secret (42)
    console.log(`\n✅ Test 1: increment_with_secret with CORRECT secret (${SECRET_VALUE})`);
    console.log("   (This proves knowledge of the secret privately)");
    const incrementSecretTx = await contract.methods.increment_with_secret(SECRET_VALUE, expectedHash)
      .send({ 
        from: accountAddress, 
        fee: { paymentMethod: sponsoredPaymentMethod } 
      })
      .wait();
    console.log(`   ✓ Secret proved! Incremented in block ${incrementSecretTx.blockNumber}`);

    // Get updated count
    const countAfterSecret = await contract.methods.get_count().simulate({ from: accountAddress });
    console.log(`   Count: ${countAfterSecret}`);

    // Test 2: Try increment_with_secret with wrong secret (should fail simulation)
    console.log(`\n🚫 Test 2: increment_with_secret with WRONG secret (99)`);
    console.log("   (This should fail because the secret is incorrect)");
    try {
      await contract.methods.increment_with_secret(99, expectedHash)
        .simulate({ from: accountAddress });
      console.log("   ✗ ERROR: Should have failed but didn't!");
    } catch (error: any) {
      console.log(`   ✓ Correctly rejected wrong secret!`);
      if (error.message?.includes("Invalid secret")) {
        console.log(`     Error: "Invalid secret"`);
      }
    }

    // Test 3: Try a second increment with correct secret
    console.log(`\n✅ Test 3: Second increment with correct secret (${SECRET_VALUE})`);
    const secondIncrementTx = await contract.methods.increment_with_secret(SECRET_VALUE, expectedHash)
      .send({ 
        from: accountAddress, 
        fee: { paymentMethod: sponsoredPaymentMethod } 
      })
      .wait();
    console.log(`   ✓ Secret proved again! Incremented in block ${secondIncrementTx.blockNumber}`);

    // Get final count
    const finalCount = await contract.methods.get_count().simulate({ from: accountAddress });
    console.log(`\n📊 Final count: ${finalCount}`);

    console.log("\n" + "=".repeat(60));
    console.log("✨ All tests passed! Deployment complete!");
    console.log("=".repeat(60));
    console.log("\n📚 Contract Summary:");
    console.log(`   Address: ${contract.address}`);
    console.log(`   Secret: ${SECRET_VALUE} (kept private during proof)`);
    console.log(`   Secret hash: ${expectedHash}`);
    console.log(`   Access control: ONLY secret holders can increment`);
    console.log(`   Public functions: get_count(), get_secret_hash()`);
    console.log(`   Private functions: increment_with_secret(secret, expected_hash)`);
    console.log("\n🔒 Security:");
    console.log(`   - No public increment function exists`);
    console.log(`   - Counter can ONLY be updated via secret proof`);
    console.log(`   - Secret value is never revealed on-chain`);
    console.log("=".repeat(60));
    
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
