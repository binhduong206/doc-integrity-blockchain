import { ethers, network } from "hardhat";

async function main(): Promise<void> {
    if (network.name === "localhost" && !process.env.LOCAL_RPC_URL?.trim()) {
        throw new Error("Set LOCAL_RPC_URL in blockchain/.env before deploying to localhost.");
    }

    const [deployer] = await ethers.getSigners();
    if (!deployer) throw new Error("No deployment signer is configured.");

    const adminAddress = await deployer.getAddress();
    const chain = await ethers.provider.getNetwork();
    if (network.name === "sepolia") {
        if (chain.chainId !== 11155111n) throw new Error("Deployment refused: wrong Sepolia chain ID.");
        if (await ethers.provider.getBalance(adminAddress) === 0n) throw new Error("Sepolia deployer has no test ETH.");
    } else if (chain.chainId !== 31337n) {
        throw new Error("Deployment refused: expected Hardhat Local.");
    }
    console.log(`Chain ID: ${chain.chainId}`);
    console.log(`Deployer and initial admin: ${adminAddress}`);

    const registry = await ethers.deployContract("DocumentRegistry", [adminAddress]);
    await registry.waitForDeployment();

    const contractAddress = await registry.getAddress();
    const adminRole = await registry.DEFAULT_ADMIN_ROLE();
    const issuerRole = await registry.ISSUER_ROLE();

    if (!(await registry.hasRole(adminRole, adminAddress))) {
        throw new Error("Deployment verification failed: missing admin role.");
    }
    if ((await ethers.provider.getCode(contractAddress)) === "0x") {
        throw new Error("Deployment verification failed: no contract bytecode.");
    }

    console.log(`DocumentRegistry: ${contractAddress}`);
    console.log(`Deployment transaction: ${registry.deploymentTransaction()?.hash}`);
    console.log(`ISSUER_ROLE: ${issuerRole}`);
    console.log("Deployment verified. Grant ISSUER_ROLE explicitly before registration.");
}

main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
});
