import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const sepolia = mode === "sepolia";
  const expectedChain = sepolia ? 11155111 : 31337;
  if (Number(env.VITE_CHAIN_ID || 31337) !== expectedChain) throw new Error("VITE_CHAIN_ID does not match selected profile");
  const port = Number(env.API_PORT || 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid API_PORT");
  if (sepolia && port === 3001) throw new Error("Sepolia API must use a separate port");
  const proxy = { "/api": { target: `http://127.0.0.1:${port}` } };
  return {
    plugins: [react()], server: { host: "127.0.0.1", proxy }, preview: { host: "127.0.0.1", proxy },
    build: { outDir: sepolia ? "dist-sepolia" : "dist", rollupOptions: { output: { manualChunks: { ethers: ["ethers"] } } } },
  };
});
