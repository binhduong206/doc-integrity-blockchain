import { BrowserProvider, Contract, getAddress, isAddress, ZeroAddress } from "ethers";
import abi from "../abi/DocumentRegistry.json";
import { CHAIN_ID, NETWORK_NAME, readProvider, registryAddress } from "../config/web3";
import { normalizeHash } from "./hashService";

export type DocumentInfo = { ipfsCid: string; issuer: string; issuedAt: bigint; status: 0 | 1 | 2 };
export type Roles = { admin: boolean; issuer: boolean };

async function reader(): Promise<Contract> {
  const provider = readProvider();
  const address = registryAddress();
  if ((await provider.getNetwork()).chainId !== BigInt(CHAIN_ID)) throw new Error(`RPC không đúng mạng ${NETWORK_NAME}.`);
  if (await provider.getCode(address) === "0x") throw new Error("Không tìm thấy Smart Contract. Hãy khởi động node và deploy lại.");
  return new Contract(address, abi, provider);
}

export async function getDocument(hash: string): Promise<DocumentInfo> {
  const data = await (await reader()).getDocument(normalizeHash(hash));
  const status = Number(data.status);
  if (status !== 0 && status !== 1 && status !== 2) throw new Error("Trạng thái tài liệu không hợp lệ.");
  return { ipfsCid: data.ipfsCid, issuer: data.issuer, issuedAt: data.issuedAt, status };
}

export async function getRoles(address: string): Promise<Roles> {
  const contract = await reader();
  const [adminRole, issuerRole] = await Promise.all([contract.DEFAULT_ADMIN_ROLE(), contract.ISSUER_ROLE()]);
  const [admin, issuer] = await Promise.all([contract.hasRole(adminRole, address), contract.hasRole(issuerRole, address)]);
  return { admin, issuer };
}

export async function walletSigner(expectedAccount: string) {
  if (!window.ethereum) throw new Error("Vui lòng cài đặt MetaMask.");
  const provider = new BrowserProvider(window.ethereum);
  if ((await provider.getNetwork()).chainId !== BigInt(CHAIN_ID)) throw new Error(`Hãy chuyển MetaMask sang ${NETWORK_NAME}.`);
  const signer = await provider.getSigner();
  if (getAddress(await signer.getAddress()) !== getAddress(expectedAccount)) throw new Error("Tài khoản ví đã thay đổi; hãy thử lại.");
  if (await provider.getCode(registryAddress()) === "0x") throw new Error("Không tìm thấy Smart Contract trên mạng ví.");
  return signer;
}

async function writer(account: string): Promise<Contract> {
  return new Contract(registryAddress(), abi, await walletSigner(account));
}

export async function registerDocument(account: string, hash: string, cid: string): Promise<string> {
  const contract = await writer(account);
  const tx = await contract.registerDocument(normalizeHash(hash), cid);
  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) throw new Error("Giao dịch phát hành thất bại.");
  return receipt.hash;
}

export async function changeIssuerRole(account: string, address: string, grant: boolean): Promise<string> {
  if (!isAddress(address) || getAddress(address) === ZeroAddress) throw new Error("Địa chỉ ví không hợp lệ.");
  const contract = await writer(account);
  const role = await contract.ISSUER_ROLE();
  const tx = grant ? await contract.grantRole(role, getAddress(address)) : await contract.revokeRole(role, getAddress(address));
  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) throw new Error("Giao dịch phân quyền thất bại.");
  return receipt.hash;
}

export async function revokeDocument(account: string, hash: string): Promise<string> {
  const tx = await (await writer(account)).revokeDocument(normalizeHash(hash));
  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) throw new Error("Giao dịch thu hồi thất bại.");
  return receipt.hash;
}

export function errorMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  if (/ACTION_REJECTED|user rejected|4001/i.test(text)) return "Bạn đã từ chối yêu cầu trong ví.";
  if (/DocumentAlreadyRegistered/i.test(text)) return "Mã SHA-256 này đã được đăng ký hoặc thu hồi.";
  if (/UnauthorizedRevocation|AccessControlUnauthorizedAccount/i.test(text)) return "Tài khoản không có quyền thực hiện thao tác này.";
  if (/failed to fetch|ECONNREFUSED|NETWORK_ERROR|could not detect network|SERVER_ERROR/i.test(text)) return `Không kết nối được dịch vụ hoặc Blockchain ${NETWORK_NAME}.`;
  if (/execution reverted|CALL_EXCEPTION/i.test(text)) return "Smart Contract đã từ chối giao dịch. Hãy kiểm tra quyền và trạng thái tài liệu.";
  return text.length > 240 ? "Đã xảy ra lỗi khi xử lý. Hãy kiểm tra cấu hình và thử lại." : text;
}

export function formatDate(timestamp: bigint): string {
  return new Date(Number(timestamp) * 1000).toLocaleString("vi-VN");
}
