import { NavLink } from "react-router-dom";
import WalletConnect, { useWallet } from "./WalletConnect";

export default function Navbar() {
  const { account, roles } = useWallet();
  return <header className="navbar">
    <div className="nav-inner">
      <NavLink className="brand" to="/verify"><span className="brand-mark">✓</span><span>Doc<span className="brand-accent">Verify</span></span></NavLink>
      <nav aria-label="Điều hướng chính">
        <NavLink to="/verify">Xác minh</NavLink><NavLink to="/issue">Phát hành</NavLink><NavLink to="/admin">Quản trị</NavLink>
      </nav>
      <div className="nav-actions">{account && <span className="role-label">{roles.admin ? "Admin" : roles.issuer ? "Issuer" : "Người dùng"}</span>}<WalletConnect /></div>
    </div>
  </header>;
}
