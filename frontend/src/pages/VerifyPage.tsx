import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FILE_ACCEPT, checkVerificationTarget } from "../config/web3";
import { normalizeHash, sha256File, validateFile } from "../services/hashService";
import { errorMessage, formatDate, getDocument, type DocumentInfo } from "../services/contractService";
import QRCodeDisplay from "../components/QRCodeDisplay";

export function DocumentDetails({ info, hash }: { info: DocumentInfo; hash: string }) {
  return <dl className="detail-list"><div><dt>SHA-256</dt><dd className="mono">{hash}</dd></div>
    {info.status !== 0 && <><div><dt>Người phát hành</dt><dd className="mono">{info.issuer}</dd></div><div><dt>Ngày phát hành</dt><dd>{formatDate(info.issuedAt)}</dd></div><div><dt>IPFS CID</dt><dd className="mono">{info.ipfsCid}</dd></div></>}
  </dl>;
}

type Result = { hash: string; info: DocumentInfo; fromFile: boolean };

export default function VerifyPage() {
  const [params, setParams] = useSearchParams();
  const qrHash = params.get("hash") || "";
  const qrChain = params.get("chainId");
  const qrContract = params.get("contract");
  const [file, setFile] = useState<File | null>(null);
  const [hashInput, setHashInput] = useState(qrHash);
  const [result, setResult] = useState<Result | null>(null);
  const [mode, setMode] = useState<"file" | "hash">(qrHash ? "hash" : "file");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const generation = useRef(0);

  useEffect(() => {
    if (!qrHash) return;
    const seq = ++generation.current;
    setHashInput(qrHash); setMode("hash"); setBusy(true); setError(""); setResult(null);
    void (async () => {
      try { checkVerificationTarget(qrChain, qrContract); const hash = normalizeHash(qrHash); const info = await getDocument(hash); if (generation.current === seq) setResult({ hash, info, fromFile: false }); }
      catch (err) { if (generation.current === seq) setError(errorMessage(err)); }
      finally { if (generation.current === seq) setBusy(false); }
    })();
    return () => { generation.current++; };
  }, [qrHash, qrChain, qrContract]);

  function selectFile(next?: File) {
    if (!next || busy) return;
    setError(""); setResult(null);
    try { validateFile(next); setFile(next); } catch (err) { setFile(null); setError(errorMessage(err)); }
  }

  async function verify() {
    const seq = ++generation.current;
    setBusy(true); setError(""); setResult(null);
    try {
      if (qrHash) checkVerificationTarget(qrChain, qrContract);
      const fromFile = mode === "file";
      if (fromFile && !file) throw new Error("Hãy chọn tài liệu cần xác minh.");
      const hash = fromFile ? await sha256File(file!) : normalizeHash(hashInput);
      if (qrHash && hash !== normalizeHash(qrHash)) throw new Error("Mã SHA-256 không trùng khớp với đường dẫn QR.");
      const info = await getDocument(hash);
      if (generation.current === seq) setResult({ hash, info, fromFile });
    } catch (err) { if (generation.current === seq) setError(errorMessage(err)); }
    finally { if (generation.current === seq) setBusy(false); }
  }

  return <><section className="page-heading"><div><div className="eyebrow"><span className="dot" /> XÁC MINH CÔNG KHAI</div><h1>Xác minh tài liệu</h1><p>Kiểm tra tính toàn vẹn và trạng thái phát hành của tài liệu trên Blockchain.</p></div><span className="badge soft">Không cần ví</span></section>
    <div className="workspace-grid"><section className="card"><div className="card-heading"><h2>Thông tin xác minh</h2><p>Chọn cách tra cứu phù hợp.</p></div>
      <div className="tabs" role="group" aria-label="Cách xác minh"><button disabled={busy} className={mode === "file" ? "active" : ""} onClick={() => { setMode("file"); setResult(null); setError(""); }}>Tải file</button><button disabled={busy} className={mode === "hash" ? "active" : ""} onClick={() => { setMode("hash"); setResult(null); setError(""); }}>Mã SHA-256 / QR</button></div>
      {qrHash && <div className="notice info">Đang đối chiếu theo đường dẫn QR. <button className="text-button" disabled={busy} onClick={() => { setParams({}); setHashInput(""); setResult(null); setError(""); }}>Bỏ ràng buộc QR</button></div>}
      {mode === "file" ? <div className="dropzone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); selectFile(e.dataTransfer.files[0]); }}>
        <span className="file-icon">↥</span><strong>{file ? file.name : "Kéo thả tài liệu vào đây"}</strong><p>{file ? `${(file.size / 1024).toFixed(1)} KB` : "PDF, DOCX, TXT, PNG, JPG, GIF, WebP · Tối đa 10 MB"}</p>
        <input ref={fileInput} type="file" accept={FILE_ACCEPT} hidden onChange={e => selectFile(e.target.files?.[0])} /><button className="button secondary" disabled={busy} onClick={() => fileInput.current?.click()}>{file ? "Chọn file khác" : "Chọn tài liệu"}</button>
      </div> : <label className="field">Mã SHA-256<input className="mono" value={hashInput} disabled={busy} onChange={e => { setHashInput(e.target.value); setResult(null); setError(""); }} placeholder="0x… (64 ký tự hex)" /></label>}
      {error && <div className="notice error" role="alert">{error}</div>}<button className="button primary full" disabled={busy || (mode === "file" ? !file : !hashInput.trim())} onClick={verify}>{busy ? "Đang xác minh…" : "Xác minh tài liệu"}</button>
      <p className="privacy-line">Tệp xác minh được xử lý tại trình duyệt, không tải lên IPFS.</p></section>
      <aside className="card result-panel"><h2>Kết quả xác minh</h2>{!result ? <div className="empty-state"><span className="empty-icon">✓</span><strong>{busy ? "Đang truy vấn Blockchain" : "Chưa có kết quả"}</strong><p>Thông tin đăng ký và trạng thái tài liệu sẽ hiển thị tại đây.</p></div> : <>
        <div className={`result-banner ${result.info.status === 1 ? "success" : result.info.status === 2 ? "error" : "warning"}`}><strong>{result.info.status === 1 ? (result.fromFile ? "Tài liệu trùng khớp và còn hiệu lực" : "Hồ sơ đã đăng ký và còn hiệu lực") : result.info.status === 2 ? "Tài liệu đã bị thu hồi" : "Không tìm thấy tài liệu"}</strong><p>{result.info.status === 1 && !result.fromFile ? "Bạn đang tra cứu mã Hash, chưa xác minh nội dung file." : result.info.status === 0 ? "Mã SHA-256 chưa được đăng ký trên hợp đồng." : result.info.status === 2 ? "Hồ sơ còn được lưu nhưng không còn hiệu lực." : "Mã SHA-256 của file khớp hồ sơ đang hoạt động."}</p></div>
        <DocumentDetails info={result.info} hash={result.hash} />{result.info.status !== 0 && <QRCodeDisplay hash={result.hash} />}</>}
      </aside></div></>;
}
