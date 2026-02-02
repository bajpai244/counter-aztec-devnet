# Aztec Counter Web App

A browser-based web application for deploying and interacting with the Aztec secret-proving counter contract.

## Features

- 🚀 **Deploy from Browser** - Deploy the counter contract directly from your browser
- 🔐 **Secret Proving** - Prove knowledge of the secret without revealing it
- 🔢 **View Counter** - See the current public counter value
- ⬆️ **Increment** - Increment the counter by proving you know the secret
- 📝 **Activity Log** - Real-time logs of all operations

## How It Works

1. **Account Creation** - The app creates a Schnorr account in your browser
2. **Contract Deployment** - Deploys the counter contract to Aztec devnet
3. **Secret Proving** - When you enter the secret (42), it's hashed locally in your browser
4. **Private Verification** - The proof is verified privately before updating public state
5. **Public Update** - The counter is incremented on-chain

## Running the Web App

### Development Mode

```bash
npm run web:dev
```

This will start a development server at `http://localhost:3000` with hot reload.

### Build for Production

```bash
npm run web:build
```

This creates a production build in the `dist/` directory.

### Preview Production Build

```bash
npm run web:preview
```

## Usage

1. Open the web app in your browser
2. Click "Deploy Contract" to create an account and deploy the contract
3. Wait for deployment (this takes 2-3 minutes for proving)
4. Once deployed, you'll see the contract info and counter display
5. Enter the secret value "42" in the input field
6. Click "Prove Secret & Increment"
7. The counter will increment if the secret is correct!

## Technical Details

- **Framework**: Vanilla TypeScript with Vite
- **Aztec SDK**: Uses `@aztec/aztec.js` and `@aztec/test-wallet`
- **Network**: Connects to Aztec Devnet
- **Proving**: Client-side proving in the browser
- **Privacy**: Secret is never sent to the network, only the proof

## Browser Compatibility

- Chrome/Edge 90+
- Firefox 90+
- Safari 15+

Requires WebAssembly support for proving.
