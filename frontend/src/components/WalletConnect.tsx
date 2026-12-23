import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getAddress } from "ethers";
import { CHAIN_ID, NETWORK_NAME, RPC_URL } from "../config/web3";
import { errorMessage, getRoles, type Roles } from "../services/contractService";

type WalletState = {
  account: string; chain: number | null; roles: Roles; busy: boolean; error: string;
  connect: () => Promise<void>; switchNetwork: () => Promise<void>; refresh: () => Promise<void>;
};
const emptyRoles = { admin: false, issuer: false };
const WalletContext = createContext<WalletState | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState("");
  const [chain, setChain] = useState<number | null>(null);
  const [roles, setRoles] = useState<Roles>(emptyRoles);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const revision = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++revision.current;
    if (!window.ethereum) { setAccount(""); setRoles(emptyRoles); return; }
    const [accounts, chainHex] = await Promise.all([
      window.ethereum.request({ method: "eth_accounts" }), window.ethereum.request({ method: "eth_chainId" }),
    ]);
    const address = Array.isArray(accounts) && accounts[0] ? getAddress(String(accounts[0])) : "";
    const currentChain = Number(chainHex);
    if (revision.current !== current) return;
    setAccount(address); setChain(currentChain); setRoles(emptyRoles);
    if (address && currentChain === CHAIN_ID) {
      try { const updated = await getRoles(address); if (revision.current === current) { setRoles(updated); setError(""); } }
      catch (err) { if (revision.current === current) setError(errorMessage(err)); }
    }
  }, []);

  useEffect(() => {
    const wallet = window.ethereum;
    if (!wallet) return;
    const listener = () => { void refresh().catch(err => setError(errorMessage(err))); };
    listener();
    wallet.on?.("accountsChanged", listener); wallet.on?.("chainChanged", listener); wallet.on?.("disconnect", listener);
    return () => { revision.current++; wallet.removeListener?.("accountsChanged", listener); wallet.removeListener?.("chainChanged", listener); wallet.removeListener?.("disconnect", listener); };
  }, [refresh]);

  async function connect() {
    setError(""); setBusy(true);
    try {
      if (!window.ethereum) throw new Error("Chưa tìm thấy MetaMask. Hãy cài tiện ích ví để phát hành hoặc quản trị.");
      await window.ethereum.request({ method: "eth_requestAccounts" }); await refresh();
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  async function switchNetwork() {
    setError(""); setBusy(true);
    try {
      if (!window.ethereum || !RPC_URL) throw new Error("Chưa có ví hoặc cấu hình RPC.");
      const chainId = `0x${CHAIN_ID.toString(16)}`;
      try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] }); }
      catch (err) {
        if ((err as { code?: number }).code !== 4902) throw err;
        await window.ethereum.request({ method: "wallet_addEthereumChain", params: [{ chainId, chainName: NETWORK_NAME, rpcUrls: [RPC_URL], nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 } }] });
      }
      await refresh();
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  return <WalletContext.Provider value={{ account, chain, roles, busy, error, connect, switchNetwork, refresh }}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) throw new Error("WalletProvider missing");
  return context;
}

export default function WalletConnect() {
  const wallet = useWallet();
  if (!wallet.account) return <button className="button primary" disabled={wallet.busy} onClick={wallet.connect}>{wallet.busy ? "Đang kết nối…" : "Kết nối ví"}</button>;
  if (wallet.chain !== CHAIN_ID) return <button className="button warning" disabled={wallet.busy} onClick={wallet.switchNetwork}>Đổi mạng {NETWORK_NAME}</button>;
  return <button className="wallet-chip" onClick={() => void wallet.refresh()} title="Làm mới quyền ví"><span className="dot" />{wallet.account.slice(0, 6)}…{wallet.account.slice(-4)}</button>;
}
