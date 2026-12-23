import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import { WalletProvider, useWallet } from "./components/WalletConnect";
import VerifyPage from "./pages/VerifyPage";
import IssuePage from "./pages/IssuePage";
import AdminPage from "./pages/AdminPage";
import { configReady, CHAIN_ID, NETWORK_NAME } from "./config/web3";

function Layout() {
  const { error } = useWallet();
  return <div className="app-shell"><Navbar /><main className="main-shell">
    {!configReady && <div className="notice warning" role="status"><strong>Chưa kết nối Blockchain.</strong> Cấu hình RPC và địa chỉ DocumentRegistry cho {NETWORK_NAME} để bắt đầu.</div>}
    {error && <div className="notice warning" role="status">{error}</div>}
    <Routes><Route path="/" element={<Navigate to="/verify" replace />} /><Route path="/verify" element={<VerifyPage />} /><Route path="/issue" element={<IssuePage />} /><Route path="/admin" element={<AdminPage />} /><Route path="*" element={<Navigate to="/verify" replace />} /></Routes>
  </main><footer><span>DocVerify · Document Integrity Blockchain</span><span><i className="dot" /> {NETWORK_NAME} · {CHAIN_ID}</span></footer></div>;
}

export default function App() { return <BrowserRouter><WalletProvider><Layout /></WalletProvider></BrowserRouter>; }
