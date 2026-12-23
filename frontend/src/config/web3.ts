import { getAddress, JsonRpcProvider, isAddress } from "ethers";
import type { Eip1193Provider } from "ethers";

export interface InjectedWallet extends Eip1193Provider {
  on?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
}

declare global { interface Window { ethereum?: InjectedWallet } }

export const RPC_URL = String(import.meta.env.VITE_RPC_URL || "").trim();
export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 31337);
export const NETWORK_NAME = CHAIN_ID === 11155111 ? "Sepolia" : "Hardhat Local";
const expectedChain = import.meta.env.MODE === "sepolia" ? 11155111 : 31337;
export const CONTRACT_ADDRESS = String(import.meta.env.VITE_CONTRACT_ADDRESS || "").trim();
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const FILE_ACCEPT = ".pdf,.docx,.txt,.png,.jpg,.jpeg,.gif,.webp";
export const configReady = Boolean(RPC_URL && isAddress(CONTRACT_ADDRESS) && CHAIN_ID === expectedChain);

let provider: JsonRpcProvider | undefined;
export function readProvider(): JsonRpcProvider {
  if (!RPC_URL || CHAIN_ID !== expectedChain) throw new Error(`Chưa cấu hình RPC ${NETWORK_NAME}.`);
  return provider ??= new JsonRpcProvider(RPC_URL);
}

export function registryAddress(): string {
  if (!configReady) throw new Error(`Chưa cấu hình địa chỉ hợp đồng cho ${NETWORK_NAME}.`);
  return getAddress(CONTRACT_ADDRESS);
}

export function verificationUrl(hash: string): string {
  const origin = String(import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin);
  const url = new URL("/verify", origin);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Địa chỉ xác minh không hợp lệ.");
  url.searchParams.set("hash", hash);
  url.searchParams.set("chainId", String(CHAIN_ID));
  url.searchParams.set("contract", registryAddress());
  return url.toString();
}

export function checkVerificationTarget(chain: string | null, contract: string | null): void {
  if (chain === null && contract === null) return; // legacy hash-only QR
  if (chain !== String(CHAIN_ID) || !contract || !isAddress(contract) || getAddress(contract) !== registryAddress()) {
    throw new Error("Mã QR thuộc mạng hoặc hợp đồng khác. Hãy mở đúng cấu hình DApp.");
  }
}
