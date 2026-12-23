import express from "express";
import dotenv from "dotenv";
import { createHash, randomUUID } from "node:crypto";
import { Contract, JsonRpcProvider, getAddress, isAddress, verifyMessage } from "ethers";
import abi from "../src/abi/DocumentRegistry.json";

const sepolia = process.argv.includes("--sepolia");
if (sepolia) {
  const profile = dotenv.config({ path: ".env.sepolia" });
  if (profile.error) throw new Error("Missing frontend/.env.sepolia; copy the example first.");
}
dotenv.config();
const PORT = Number(process.env.API_PORT || 3001);
const MAX = 10 * 1024 * 1024;
const CHAIN = sepolia ? 11155111n : 31337n;
if (Number(process.env.VITE_CHAIN_ID || 31337) !== Number(CHAIN)) throw new Error("VITE_CHAIN_ID does not match selected API profile");
if (sepolia && PORT === 3001) throw new Error("Sepolia API must use a separate port");
const RPC = process.env.VITE_RPC_URL?.trim() || "";
const ADDRESS = process.env.VITE_CONTRACT_ADDRESS?.trim() || "";
const JWT = process.env.PINATA_JWT?.trim() || "";
const EXTENSIONS = new Set(["pdf", "docx", "txt", "png", "jpg", "jpeg", "gif", "webp"]);
const app = express();
app.disable("x-powered-by");

type Challenge = { address: string; hash: string; name: string; size: number; expires: number; message: string };
const challenges = new Map<string, Challenge>();
const provider = RPC ? new JsonRpcProvider(RPC) : null;

function checkConfig() {
  if (!provider || !isAddress(ADDRESS)) throw new Error("Chưa cấu hình RPC và địa chỉ Smart Contract.");
  if (!JWT) throw new Error("Chưa cấu hình PINATA_JWT phía server.");
  return provider;
}

app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  const origin = req.get("Origin");
  try { if (origin && new URL(origin).host !== req.get("Host")) { res.status(403).json({ error: "Nguồn yêu cầu không hợp lệ." }); return; } }
  catch { res.status(403).json({ error: "Nguồn yêu cầu không hợp lệ." }); return; }
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, chainId: Number(CHAIN), blockchainConfigured: Boolean(provider && isAddress(ADDRESS)), pinataConfigured: Boolean(JWT) });
});

function validName(name: unknown): name is string {
  return typeof name === "string" && name.length > 0 && name.length <= 180 && !/[\\/\u0000-\u001f\u007f]/.test(name)
    && EXTENSIONS.has(name.split(".").pop()?.toLowerCase() || "");
}

function validFileBytes(name: string, data: Buffer): boolean {
  const ext = name.split(".").pop()?.toLowerCase();
  const start = (text: string) => data.subarray(0, text.length).equals(Buffer.from(text));
  switch (ext) {
    case "pdf": return start("%PDF-");
    case "docx": return data.length >= 4 && data.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    case "png": return data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    case "jpeg": case "jpg": return data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255;
    case "gif": return start("GIF87a") || start("GIF89a");
    case "webp": return start("RIFF") && data.subarray(8, 12).toString() === "WEBP";
    case "txt": try { return !new TextDecoder("utf-8", { fatal: true }).decode(data).includes("\0"); } catch { return false; }
    default: return false;
  }
}

app.post("/api/challenge", express.json({ limit: "8kb" }), (req, res) => {
  const { address, hash, name, size } = req.body || {};
  if (typeof address !== "string" || !isAddress(address) || typeof hash !== "string" || !/^0x[0-9a-f]{64}$/.test(hash)
      || !validName(name) || !Number.isInteger(size) || size < 1 || size > MAX) {
    res.status(400).json({ error: "Thông tin file hoặc địa chỉ ví không hợp lệ." }); return;
  }
  try { checkConfig(); } catch (error) { res.status(503).json({ error: (error as Error).message }); return; }
  const now = Date.now();
  for (const [id, c] of challenges) if (c.expires <= now) challenges.delete(id);
  if (challenges.size >= 1000) { res.status(429).json({ error: "Quá nhiều yêu cầu. Hãy thử lại sau." }); return; }
  const id = randomUUID();
  const expires = now + 120_000;
  const account = getAddress(address);
  const message = ["DocVerify: authorize one public sample upload", `Contract: ${getAddress(ADDRESS)}`, `Chain: ${CHAIN}`, `Wallet: ${account}`, `SHA-256: ${hash}`, `File: ${name}`, `Bytes: ${size}`, `Nonce: ${id}`, `Expires: ${new Date(expires).toISOString()}`].join("\n");
  challenges.set(id, { address: account, hash, name, size, expires, message });
  res.json({ id, message, chainId: Number(CHAIN), contract: getAddress(ADDRESS) });
});

app.post("/api/upload", express.raw({ type: "application/octet-stream", limit: MAX }), async (req, res) => {
  const id = req.get("X-Challenge-Id") || "";
  const signature = req.get("X-Wallet-Signature") || "";
  const challenge = challenges.get(id);
  if (!challenge || challenge.expires <= Date.now()) { challenges.delete(id); res.status(401).json({ error: "Yêu cầu ký không hợp lệ hoặc đã hết hạn." }); return; }
  // Each challenge is single-use, including failed attempts.
  challenges.delete(id);
  try {
    if (verifyMessage(challenge.message, signature) !== challenge.address) throw new Error("signature");
  } catch { res.status(401).json({ error: "Chữ ký ví không hợp lệ." }); return; }
  const data = req.body;
  if (!Buffer.isBuffer(data) || data.length !== challenge.size || data.length > MAX || !validFileBytes(challenge.name, data)
      || "0x" + createHash("sha256").update(data).digest("hex") !== challenge.hash) {
    res.status(400).json({ error: "File không khớp mã SHA-256, dung lượng hoặc định dạng đã ký." }); return;
  }
  try {
    const rpc = checkConfig();
    if ((await rpc.getNetwork()).chainId !== CHAIN || await rpc.getCode(ADDRESS) === "0x") {
      res.status(503).json({ error: "Không tìm thấy hợp đồng trên mạng Blockchain đã cấu hình." }); return;
    }
    const contract = new Contract(ADDRESS, abi, rpc);
    if (!await contract.hasRole(await contract.ISSUER_ROLE(), challenge.address)) {
      res.status(403).json({ error: "Ví không có quyền Issuer." }); return;
    }
    const document = await contract.getDocument(challenge.hash);
    if (Number(document.status) !== 0) { res.status(409).json({ error: "Mã Hash đã được đăng ký." }); return; }
    const body = new FormData();
    body.append("network", "public");
    body.append("file", new Blob([new Uint8Array(data)]), challenge.name);
    const response = await fetch("https://uploads.pinata.cloud/v3/files", {
      method: "POST", headers: { Authorization: `Bearer ${JWT}` }, body, signal: AbortSignal.timeout(90_000),
    });
    if (!response.ok) { res.status(502).json({ error: `Pinata từ chối upload (HTTP ${response.status}).` }); return; }
    const payload = await response.json() as { data?: { cid?: string } };
    const cid = payload.data?.cid;
    if (!cid || !/^[A-Za-z0-9]{20,150}$/.test(cid)) { res.status(502).json({ error: "Pinata không trả CID hợp lệ." }); return; }
    res.json({ cid });
  } catch { res.status(502).json({ error: "Không kết nối được Blockchain hoặc Pinata." }); }
});

app.use("/api", (_req, res) => { res.status(404).json({ error: "API không tồn tại." }); });
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = (error as { status?: number })?.status;
  res.status(status === 413 ? 413 : 400).json({ error: status === 413 ? "File vượt quá giới hạn 10 MB." : "Yêu cầu không hợp lệ." });
});

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error("API_PORT invalid");
app.listen(PORT, "127.0.0.1", () => console.log(`DocVerify API listening on port ${PORT}`));
