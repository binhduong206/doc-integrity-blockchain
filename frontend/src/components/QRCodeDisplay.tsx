import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { verificationUrl } from "../config/web3";

export default function QRCodeDisplay({ hash }: { hash: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [message, setMessage] = useState("");
  let url: string;
  try { url = verificationUrl(hash); } catch { return <p className="notice error">Địa chỉ ứng dụng để tạo QR không hợp lệ.</p>; }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setMessage("Đã sao chép đường dẫn."); }
    catch { setMessage("Không sao chép được. Bạn có thể chọn và sao chép địa chỉ bên dưới."); }
  }
  function download() {
    if (!canvas.current) return;
    const a = document.createElement("a"); a.href = canvas.current.toDataURL("image/png"); a.download = `docverify-${hash.slice(2, 14)}.png`; a.click();
  }
  return <section className="qr-card"><div className="qr-image"><QRCodeCanvas ref={canvas} value={url} size={148} marginSize={4} level="M" /></div>
    <div className="qr-content"><h3>Mã QR xác minh</h3><p>Chia sẻ hồ sơ trên Blockchain. Người nhận cần chọn file gốc để đối chiếu nội dung.</p>
      <a className="mono break-link" href={url}>{url}</a><div className="actions"><button className="button secondary" onClick={copy}>Sao chép link</button><button className="button secondary" onClick={download}>Tải QR PNG</button></div>
      {message && <p role="status" className="muted">{message}</p>}
    </div></section>;
}
