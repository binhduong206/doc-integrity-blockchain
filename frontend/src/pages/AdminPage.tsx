import { useState } from "react";
import { CHAIN_ID, NETWORK_NAME } from "../config/web3";
import { useWallet } from "../components/WalletConnect";
import { changeIssuerRole, errorMessage, getDocument, getRoles, revokeDocument, type DocumentInfo } from "../services/contractService";
import { normalizeHash } from "../services/hashService";
import { DocumentDetails } from "./VerifyPage";

export default function AdminPage() {
  const wallet = useWallet();
  const [address, setAddress] = useState("");
  const [hash, setHash] = useState("");
  const [lookup, setLookup] = useState<{ hash: string; info: DocumentInfo } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const connected = Boolean(wallet.account && wallet.chain === CHAIN_ID);
  const canAdmin = connected && wallet.roles.admin;
  const canRevoke = connected && !!lookup && lookup.info.status === 1 && (wallet.roles.admin || (wallet.roles.issuer && lookup.info.issuer.toLowerCase() === wallet.account.toLowerCase()));

  async function updateRole(grant: boolean) {
    if (!canAdmin) return;
    setBusy(true); setMessage(""); setError("");
    try { const tx = await changeIssuerRole(wallet.account, address.trim(), grant); setMessage(`${grant ? "Đã cấp" : "Đã thu hồi"} quyền Issuer. TX: ${tx}`); await wallet.refresh(); }
    catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  async function find() {
    setBusy(true); setError(""); setMessage(""); setLookup(null); setConfirmRevoke(false);
    try { const digest = normalizeHash(hash); setLookup({ hash: digest, info: await getDocument(digest) }); }
    catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  async function revoke() {
    if (!lookup || !canRevoke || !confirmRevoke) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const roles = await getRoles(wallet.account);
      if (!roles.admin && !(roles.issuer && lookup.info.issuer.toLowerCase() === wallet.account.toLowerCase())) throw new Error("Ví không có quyền thu hồi tài liệu này.");
      const tx = await revokeDocument(wallet.account, lookup.hash); setMessage(`Đã thu hồi tài liệu. TX: ${tx}`);
      setLookup({ hash: lookup.hash, info: await getDocument(lookup.hash) }); setConfirmRevoke(false);
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  return <><section className="page-heading"><div><div className="eyebrow"><span className="dot" /> QUẢN TRỊ HỆ THỐNG</div><h1>Quản lý quyền và tài liệu</h1><p>Phân quyền Issuer và thu hồi hồ sơ trên Smart Contract.</p></div></section>
    {error && <div className="notice error" role="alert">{error}</div>}{message && <div className="notice success mono" role="status">{message}</div>}
    <div className="workspace-grid"><section className="card"><h2>Quản lý quyền Issuer</h2><p className="muted">Chỉ Admin được cấp hoặc thu hồi vai trò Issuer.</p>
      {!canAdmin && <div className="notice warning">{connected ? "Ví hiện tại không có DEFAULT_ADMIN_ROLE." : `Kết nối ví và chọn đúng mạng ${NETWORK_NAME}.`}</div>}
      <label className="field">Địa chỉ ví<input className="mono" placeholder="0x…" value={address} disabled={busy || !canAdmin} onChange={e => setAddress(e.target.value)} /></label>
      <div className="actions"><button className="button primary" disabled={busy || !canAdmin || !address.trim()} onClick={() => updateRole(true)}>Cấp quyền Issuer</button><button className="button danger" disabled={busy || !canAdmin || !address.trim()} onClick={() => updateRole(false)}>Thu hồi quyền</button></div>
    </section><section className="card"><h2>Tra cứu và thu hồi tài liệu</h2><p className="muted">Admin có quyền thu hồi mọi hồ sơ. Issuer chỉ được thu hồi tài liệu của mình.</p>
      <label className="field">Mã SHA-256<input className="mono" placeholder="0x…" disabled={busy} value={hash} onChange={e => { setHash(e.target.value); setLookup(null); setConfirmRevoke(false); }} /></label>
      <button className="button secondary full" disabled={busy || !hash.trim()} onClick={find}>Tra cứu hồ sơ</button>
      {lookup && <><div className={`result-banner ${lookup.info.status === 1 ? "success" : lookup.info.status === 2 ? "error" : "warning"}`}><strong>{lookup.info.status === 1 ? "Đang hiệu lực" : lookup.info.status === 2 ? "Đã thu hồi" : "Chưa đăng ký"}</strong></div><DocumentDetails info={lookup.info} hash={lookup.hash} />
      {canRevoke && <><label className="check-row"><input type="checkbox" checked={confirmRevoke} onChange={e => setConfirmRevoke(e.target.checked)} disabled={busy} /><span>Tôi xác nhận thu hồi vĩnh viễn trạng thái hiệu lực của hồ sơ này.</span></label><button className="button danger full" disabled={busy || !confirmRevoke} onClick={revoke}>Thu hồi tài liệu</button></>}</>}
    </section></div></>;
}
