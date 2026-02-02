# Deploy Counter Contract to Aztec Devnet

## Prerequisites

1. **Node.js 18+** installed
2. **Aztec CLI** installed and contract compiled

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Generate TypeScript Bindings

```bash
npm run codegen
```

This creates the TypeScript interface from the compiled contract artifact at `target/counter-Counter.json`.

## Deploy

### Run the Deployment Script

```bash
npm run deploy
```

The script will:
1. Connect to the Aztec devnet (`https://devnet-6.aztec-labs.com`)
2. Create a new random account (Schnorr account)
3. Deploy the account contract (required on devnet)
4. Deploy the Counter contract using sponsored fees (no fee juice needed)
5. Test the contract by calling `get_count()` and `increment()`

### Expected Output

```
🚀 Counter Contract Deployment to Aztec Devnet
==================================================

📡 Connecting to devnet at https://devnet-6.aztec-labs.com...

👤 Creating new account...
   Account address: 0x...

🔑 Deploying account...
   (This may take a few minutes for proving on first run)
   Account deployed in block 12345

📦 Deploying Counter contract...

⏳ Deployment transaction sent: 0x...
   Waiting for transaction to be mined...

✅ Contract deployed successfully!
==================================================
📍 Contract Address: 0x...
🔗 View on Explorer: https://aztecscan.xyz/address/0x...
==================================================

🧪 Testing contract...
   Initial count: 0

⬆️  Incrementing counter...
   Incremented in block 12346
   New count: 1

✨ Deployment and test complete!
```

## Devnet Information

- **Node URL**: `https://devnet-6.aztec-labs.com`
- **Explorer**: https://aztecscan.xyz
- **Version**: `3.0.0-devnet.6-patch.1`
- **Block Time**: ~36 seconds
- **Sponsored FPC**: `0x1586f476995be97f07ebd415340a14be48dc28c6c661cc6bdddb80ae790caa4e`

## Project Structure

```
.
├── artifacts/
│   └── Counter.ts          # Generated TypeScript bindings
├── target/
│   └── counter-Counter.json # Compiled contract artifact
├── deploy.ts               # Deployment script
├── package.json            # Node.js dependencies
├── tsconfig.json           # TypeScript configuration
└── DEPLOY.md               # This file
```

## Troubleshooting

### Timeout Errors
Devnet transactions take longer than local development. If you see:
```
Timeout awaiting isMined
```
This is normal - the transaction is still being processed. Check the explorer for status.

### First Run is Slow
The first deployment downloads proving keys, which can take several minutes. Subsequent runs will be faster.

### Re-generating Artifacts
If you modify the contract, recompile and regenerate TypeScript bindings:
```bash
aztec compile
npm run codegen
```

### Type Errors
If you encounter type errors, ensure you're using the correct package versions:
```bash
npm install
```

## Environment Variables

You can optionally create a `.env` file to customize the deployment:

```bash
cp .env.example .env
# Edit .env with your preferred settings
```

## Using the Deployed Contract

After deployment, you can interact with the contract using the Aztec CLI:

```bash
# Get current count
aztec-wallet simulate get_count \
  --node-url https://devnet-6.aztec-labs.com \
  --from accounts:my-wallet \
  --contract-address <CONTRACT_ADDRESS>

# Increment
aztec-wallet send increment \
  --node-url https://devnet-6.aztec-labs.com \
  --from accounts:my-wallet \
  --payment method=fpc-sponsored,fpc=0x1586f476995be97f07ebd415340a14be48dc28c6c661cc6bdddb80ae790caa4e \
  --contract-address <CONTRACT_ADDRESS>
```
