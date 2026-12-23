import { useState } from "react";
import { CHAIN_ID, FILE_ACCEPT, NETWORK_NAME } from "../config/web3";
import { useWallet } from "../components/WalletConnect";
import QRCodeDisplay from "../components/QRCodeDisplay";
import { errorMessage, getDocument, getRoles, registerDocument } from "../services/contractService";
import { sha256File, validateFile } from "../services/hashService";
import { uploadPublicSample } from "../services/ipfsService";

export default function IssuePage() {
  const wallet = useWallet();
  const [file, setFile] = useState<File | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [hash, setHash] = useState("");
  const [cid, setCid] = useState("");
  const [uploadedBy, setUploadedBy] = useState("");
  const [tx, setTx] = useState("");
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const canIssue = Boolean(wallet.account && wallet.chain === CHAIN_ID && wallet.roles.issuer);

  function choose(next?: File) {
    if (!next) return;
    setError(""); setFile(null); setHash(""); setCid(""); setUploadedBy(""); setTx(""); setStage(""); setAccepted(false);
    try { validateFile(next); setFile(next); } catch (err) { setError(errorMessage(err)); }
  }

  async function issue() {
    if (!file || !accepted || !canIssue || busy) return;
    const account = wallet.account;
    setBusy(true); setError(""); setTx("");
    try {
      setStage("Đang tính SHA-256 và kiểm tra hồ sơ…");
      const digest = await sha256File(file); setHash(digest);
      if (!(await getRoles(account)).issuer) throw new Error("Ví không còn quyền Issuer.");
      if ((await getDocument(digest)).status !== 0) throw new Error("Tài liệu đã được đăng ký hoặc thu hồi. Không thể ghi đè.");
      let uploadCid = cid && hash === digest && uploadedBy === account ? cid : "";
      if (!uploadCid) {
        setCid(""); setStage("Xác nhận chữ ký ví và upload tài liệu mẫu lên Pinata…");
        uploadCid = await uploadPublicSample(file, digest, account); setCid(uploadCid); setUploadedBy(account);
      }
      setStage("Chờ ký giao dịch phát hành trong MetaMask…");
      const txHash = await registerDocument(account, digest, uploadCid); setTx(txHash); setStage("Phát hành thành công.");
    } catch (err) { setError(errorMessage(err)); setStage(""); }
    finally { setBusy(false); }
  }

  return <><section className="page-heading"><div><div className="eyebrow"><span className="dot" /> PHÁT HÀNH TÀI LIỆU</div><h1>Đăng ký tài liệu mới</h1><p>Tạo hồ sơ SHA-256 và lưu nội dung tài liệu mẫu qua IPFS.</p></div><span className="badge soft">Issuer</span></section>
    <div className="workspace-grid"><section className="card"><h2>Tài liệu phát hành</h2>
      {!canIssue && <div className="notice warning">{!wallet.account ? "Kết nối ví MetaMask để phát hành." : wallet.chain !== CHAIN_ID ? `Chuyển ví sang ${NETWORK_NAME}.` : "Tài khoản chưa có quyền Issuer. Yêu cầu Admin cấp quyền."}</div>}
      <label className="field">Chọn file (tối đa 10 MB)<input type="file" accept={FILE_ACCEPT} disabled={busy} onChange={e => choose(e.target.files?.[0])} /></label>
      {file && <div className="file-summary"><strong>{file.name}</strong><span>{(file.size / 1024).toFixed(1)} KB</span></div>}
      <div className="notice warning"><strong>IPFS công khai</strong><p>Chỉ phát hành tài liệu mẫu không chứa thông tin cá nhân hoặc bí mật. File công khai có thể được lưu lại bởi người khác, ngay cả khi thu hồi hồ sơ.</p></div>
      <label className="check-row"><input type="checkbox" disabled={busy} checked={accepted} onChange={e => setAccepted(e.target.checked)} /><span>Tôi xác nhận tài liệu này chỉ là dữ liệu mẫu được phép công khai.</span></label>
      {stage && <div className="notice info" role="status">{stage}</div>}{error && <div className="notice error" role="alert">{error}{cid && !tx && <p>File đã có CID; hồ sơ chưa được xác nhận. Có thể thử ký lại với cùng file và tài khoản.</p>}</div>}
      <button className="button primary full" disabled={!canIssue || !file || !accepted || busy || !!tx} onClick={issue}>{busy ? "Đang xử lý…" : cid && !tx ? "Thử phát hành lại" : tx ? "Đã phát hành" : "Phát hành tài liệu"}</button>
    </section><aside className="card result-panel"><h2>Tiến trình phát hành</h2><ol className="steps"><li className={hash ? "done" : ""}>Tính SHA-256</li><li className={cid ? "done" : ""}>Nhận CID từ IPFS</li><li className={tx ? "done" : ""}>Xác nhận giao dịch Blockchain</li></ol>
      {!hash ? <div className="empty-state"><span className="empty-icon">↥</span><p>Thông tin tài liệu sẽ xuất hiện sau khi bắt đầu phát hành.</p></div> : <dl className="detail-list"><div><dt>SHA-256</dt><dd className="mono">{hash}</dd></div><div><dt>IPFS CID</dt><dd className="mono">{cid || "Chưa upload"}</dd></div><div><dt>Transaction Hash</dt><dd className="mono">{tx || "Chưa xác nhận"}</dd></div></dl>}
      {tx && <><div className="result-banner success" role="status"><strong>Đã phát hành thành công</strong><p>Giao dịch đã được xác nhận trên {NETWORK_NAME}.</p></div><QRCodeDisplay hash={hash} /></>}
    </aside></div></>;
}
