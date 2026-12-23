import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-ethers";
import "hardhat-gas-reporter";
import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(__dirname, ".env") });
const sepoliaRpc = process.env.SEPOLIA_RPC_URL?.trim();
const sepoliaKey = process.env.SEPOLIA_PRIVATE_KEY?.trim();

const config: HardhatUserConfig = {
    solidity: {
        version: "0.8.28",
        settings: {
            optimizer: { enabled: true, runs: 200 },
        },
    },
    defaultNetwork: "hardhat",
    gasReporter: {
        enabled: true,
        offline: true,
        noColors: true,
        showMethodSig: true,
    },
    networks: {
        hardhat: { chainId: 31337 },
        ...(process.env.LOCAL_RPC_URL
            ? { localhost: { url: process.env.LOCAL_RPC_URL, chainId: 31337 } }
            : {}),
        ...(sepoliaRpc && sepoliaKey && /^0x[0-9a-fA-F]{64}$/.test(sepoliaKey)
            ? { sepolia: { url: sepoliaRpc, chainId: 11155111, accounts: [sepoliaKey] } }
            : {}),
    },
};

export default config;
