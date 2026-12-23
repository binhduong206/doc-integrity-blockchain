import { walletSigner } from "./contractService";
import { validateFile } from "./hashService";
import { CHAIN_ID, registryAddress } from "../config/web3";

async function readJson(response: Response) {
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof value.error === "string" ? value.error : "Dịch vụ IPFS chưa sẵn sàng.");
  return value;
}

export async function uploadPublicSample(file: File, hash: string, account: string): Promise<string> {
  validateFile(file);
  const signer = await walletSigner(account);
  const challenge = await readJson(await fetch("/api/challenge", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address: account, hash, name: file.name, size: file.size }),
  }));
  if (challenge.chainId !== CHAIN_ID || challenge.contract !== registryAddress()) throw new Error("API không cùng mạng hoặc hợp đồng với DApp.");
  const signature = await signer.signMessage(challenge.message);
  const result = await readJson(await fetch("/api/upload", {
    method: "POST", headers: { "Content-Type": "application/octet-stream", "X-Challenge-Id": challenge.id, "X-Wallet-Signature": signature },
    body: file,
  }));
  if (typeof result.cid !== "string" || !/^[A-Za-z0-9]{20,150}$/.test(result.cid)) throw new Error("Pinata không trả về CID hợp lệ.");
  return result.cid;
}
