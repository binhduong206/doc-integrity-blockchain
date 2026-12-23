import { FILE_ACCEPT, MAX_FILE_BYTES } from "../config/web3";

export function validateFile(file: File): void {
  if (!file.size) throw new Error("Tài liệu rỗng không được hỗ trợ.");
  if (file.size > MAX_FILE_BYTES) throw new Error("Dung lượng tài liệu vượt quá 10 MB.");
  const ext = "." + (file.name.split(".").pop() ?? "").toLowerCase();
  if (!FILE_ACCEPT.split(",").includes(ext)) throw new Error("Chỉ hỗ trợ PDF, DOCX, TXT, PNG, JPG, GIF và WebP.");
}

export async function sha256File(file: File): Promise<string> {
  validateFile(file);
  if (!globalThis.crypto?.subtle) throw new Error("SHA-256 cần localhost hoặc HTTPS.");
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return "0x" + Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function normalizeHash(value: string): string {
  const clean = value.trim().replace(/^0x/i, "");
  if (!/^[\da-fA-F]{64}$/.test(clean)) throw new Error("SHA-256 phải có đúng 64 ký tự hex.");
  return "0x" + clean.toLowerCase();
}
