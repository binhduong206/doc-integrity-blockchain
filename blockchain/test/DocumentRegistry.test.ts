import assert from "node:assert/strict";
import type { Contract, ContractTransactionReceipt, Signer } from "ethers";
import { ethers } from "hardhat";

const Status = {
    NotRegistered: 0n,
    Active: 1n,
    Revoked: 2n,
} as const;

describe("DocumentRegistry", function () {
    let registry: Contract;
    let admin: Signer;
    let issuerA: Signer;
    let issuerB: Signer;
    let outsider: Signer;
    let adminAddress: string;
    let issuerAAddress: string;
    let issuerBAddress: string;
    let outsiderAddress: string;
    let adminRole: string;
    let issuerRole: string;

    // Digests use SHA-256 over original file bytes, exactly as the DApp will.
    const hashA = ethers.sha256(ethers.toUtf8Bytes("Original document A"));
    const hashB = ethers.sha256(ethers.toUtf8Bytes("Original document B"));
    const alteredHash = ethers.sha256(ethers.toUtf8Bytes("Altered document A"));
    // These are nonempty test references, not uploaded documents or live CIDs.
    const cidA = "test-cid-document-a";
    const cidB = "test-cid-document-b";

    function connect(signer: Signer): Contract {
        return registry.connect(signer) as Contract;
    }

    /** Assert the ABI-decoded custom error, not merely that a transaction failed. */
    async function expectRevert(
        action: () => Promise<unknown>,
        errorName: string,
        expectedArgs: readonly unknown[] = [],
    ): Promise<void> {
        await assert.rejects(action, (error: unknown) => {
            assert.ok(error && typeof error === "object" && "data" in error,
                `Expected ${errorName} with revert data, received ${String(error)}`);
            const data = error.data;
            assert.equal(typeof data, "string", "Expected ABI-encoded revert data");
            const decoded = registry.interface.parseError(data as string);
            assert.ok(decoded, "Revert data did not match the contract ABI");
            assert.equal(decoded.name, errorName);
            assert.deepEqual(Array.from(decoded.args), Array.from(expectedArgs));
            return true;
        });
    }

    async function register(
        signer: Signer = issuerA,
        hash: string = hashA,
        cid: string = cidA,
    ): Promise<ContractTransactionReceipt> {
        const tx = await connect(signer).registerDocument(hash, cid);
        const receipt = await tx.wait();
        assert.ok(receipt);
        assert.equal(receipt.status, 1);
        return receipt;
    }

    async function revoke(
        signer: Signer = issuerA,
        hash: string = hashA,
    ): Promise<ContractTransactionReceipt> {
        const tx = await connect(signer).revokeDocument(hash);
        const receipt = await tx.wait();
        assert.ok(receipt);
        assert.equal(receipt.status, 1);
        return receipt;
    }

    async function blockTimestamp(receipt: ContractTransactionReceipt): Promise<bigint> {
        const block = await ethers.provider.getBlock(receipt.blockNumber);
        assert.ok(block);
        return BigInt(block.timestamp);
    }

    async function assertEvent(
        receipt: ContractTransactionReceipt,
        name: string,
        args: readonly unknown[],
    ): Promise<void> {
        const address = await registry.getAddress();
        const events = receipt.logs
            .filter((log) => log.address.toLowerCase() === address.toLowerCase())
            .map((log) => registry.interface.parseLog(log))
            .filter((log) => log?.name === name);
        assert.equal(events.length, 1, `Expected exactly one ${name} event`);
        assert.deepEqual(Array.from(events[0]!.args), Array.from(args));
    }

    beforeEach(async function () {
        [admin, issuerA, issuerB, outsider] = await ethers.getSigners();
        [adminAddress, issuerAAddress, issuerBAddress, outsiderAddress] = await Promise.all([
            admin.getAddress(), issuerA.getAddress(), issuerB.getAddress(), outsider.getAddress(),
        ]);
        registry = await ethers.deployContract("DocumentRegistry", [adminAddress]);
        await registry.waitForDeployment();
        adminRole = await registry.DEFAULT_ADMIN_ROLE();
        issuerRole = await registry.ISSUER_ROLE();
        await (await registry.grantRole(issuerRole, issuerAAddress)).wait();
        await (await registry.grantRole(issuerRole, issuerBAddress)).wait();
    });

    describe("Deployment and access control", function () {
        it("assigns the admin and keeps issuer and admin roles separate", async function () {
            assert.equal(await registry.hasRole(adminRole, adminAddress), true);
            assert.equal(await registry.hasRole(issuerRole, adminAddress), false);
            assert.equal(await registry.hasRole(issuerRole, issuerAAddress), true);
            assert.equal(await registry.hasRole(adminRole, issuerAAddress), false);
            assert.equal(await registry.hasRole(issuerRole, outsiderAddress), false);
            assert.equal(await registry.getRoleAdmin(issuerRole), adminRole);
        });

        it("rejects deployment with the zero address as admin", async function () {
            await expectRevert(
                () => ethers.deployContract("DocumentRegistry", [ethers.ZeroAddress]),
                "InvalidAdmin",
            );
        });

        it("allows the admin to grant the issuer role and emits RoleGranted", async function () {
            const receipt = await (await registry.grantRole(issuerRole, outsiderAddress)).wait();
            assert.ok(receipt);
            await assertEvent(receipt, "RoleGranted", [issuerRole, outsiderAddress, adminAddress]);
            assert.equal(await registry.hasRole(issuerRole, outsiderAddress), true);
            await register(outsider);
        });

        it("allows the admin to revoke an issuer role and emits RoleRevoked", async function () {
            const receipt = await (await registry.revokeRole(issuerRole, issuerAAddress)).wait();
            assert.ok(receipt);
            await assertEvent(receipt, "RoleRevoked", [issuerRole, issuerAAddress, adminAddress]);
            assert.equal(await registry.hasRole(issuerRole, issuerAAddress), false);
        });

        it("prevents an issuer from granting the issuer role", async function () {
            await expectRevert(
                () => connect(issuerA).grantRole(issuerRole, outsiderAddress),
                "AccessControlUnauthorizedAccount", [issuerAAddress, adminRole],
            );
            assert.equal(await registry.hasRole(issuerRole, outsiderAddress), false);
        });

        it("prevents an outsider from revoking an issuer role", async function () {
            await expectRevert(
                () => connect(outsider).revokeRole(issuerRole, issuerAAddress),
                "AccessControlUnauthorizedAccount", [outsiderAddress, adminRole],
            );
            assert.equal(await registry.hasRole(issuerRole, issuerAAddress), true);
        });

        it("prevents an issuer from granting itself admin privileges", async function () {
            await expectRevert(
                () => connect(issuerA).grantRole(adminRole, issuerAAddress),
                "AccessControlUnauthorizedAccount", [issuerAAddress, adminRole],
            );
            assert.equal(await registry.hasRole(adminRole, issuerAAddress), false);
        });
    });

    describe("Document registration", function () {
        it("stores the exact CID, issuer, block timestamp and active status", async function () {
            const receipt = await register();
            const document = await registry.getDocument(hashA);
            assert.equal(document.ipfsCid, cidA);
            assert.equal(document.issuer, issuerAAddress);
            assert.equal(document.issuedAt, await blockTimestamp(receipt));
            assert.equal(document.status, Status.Active);
        });

        it("emits DocumentRegistered with the expected metadata", async function () {
            const receipt = await register();
            await assertEvent(receipt, "DocumentRegistered", [
                hashA, issuerAAddress, cidA, await blockTimestamp(receipt),
            ]);
        });

        it("supports different documents issued by different authorized issuers", async function () {
            await register();
            await register(issuerB, hashB, cidB);
            assert.equal((await registry.getDocument(hashA)).issuer, issuerAAddress);
            assert.equal((await registry.getDocument(hashB)).issuer, issuerBAddress);
            assert.equal((await registry.getDocument(hashB)).ipfsCid, cidB);
        });

        it("rejects registration by an outsider", async function () {
            await expectRevert(
                () => connect(outsider).registerDocument(hashA, cidA),
                "AccessControlUnauthorizedAccount", [outsiderAddress, issuerRole],
            );
            assert.equal((await registry.getDocument(hashA)).status, Status.NotRegistered);
        });

        it("rejects registration by an admin without the issuer role", async function () {
            await expectRevert(
                () => connect(admin).registerDocument(hashA, cidA),
                "AccessControlUnauthorizedAccount", [adminAddress, issuerRole],
            );
        });

        it("allows the admin to register after explicitly receiving the issuer role", async function () {
            await (await registry.grantRole(issuerRole, adminAddress)).wait();
            await register(admin);
            assert.equal((await registry.getDocument(hashA)).issuer, adminAddress);
        });

        it("rejects a zero SHA-256 digest", async function () {
            await expectRevert(
                () => connect(issuerA).registerDocument(ethers.ZeroHash, cidA),
                "InvalidDocumentHash",
            );
        });

        it("rejects an empty IPFS CID", async function () {
            await expectRevert(
                () => connect(issuerA).registerDocument(hashA, ""),
                "EmptyIpfsCid",
            );
        });

        it("rejects duplicate registration even by the original issuer", async function () {
            await register();
            await expectRevert(
                () => connect(issuerA).registerDocument(hashA, cidA),
                "DocumentAlreadyRegistered", [hashA],
            );
        });

        it("prevents another issuer from overwriting existing metadata", async function () {
            await register();
            const original = await registry.getDocument(hashA);
            await expectRevert(
                () => connect(issuerB).registerDocument(hashA, cidB),
                "DocumentAlreadyRegistered", [hashA],
            );
            assert.deepEqual(Array.from(await registry.getDocument(hashA)), Array.from(original));
        });

        it("prevents registration after the issuer role has been revoked", async function () {
            await (await registry.revokeRole(issuerRole, issuerAAddress)).wait();
            await expectRevert(
                () => connect(issuerA).registerDocument(hashA, cidA),
                "AccessControlUnauthorizedAccount", [issuerAAddress, issuerRole],
            );
        });
    });

    describe("Public verification", function () {
        it("returns true for the original active digest without a role", async function () {
            await register();
            assert.equal(await connect(outsider).verifyDocument(hashA), true);
        });

        it("returns false when file content has changed", async function () {
            await register();
            assert.notEqual(alteredHash, hashA);
            assert.equal(await connect(outsider).verifyDocument(alteredHash), false);
        });

        it("returns false and default metadata for an unknown digest", async function () {
            assert.equal(await connect(outsider).verifyDocument(hashA), false);
            const document = await connect(outsider).getDocument(hashA);
            assert.equal(document.status, Status.NotRegistered);
            assert.equal(document.ipfsCid, "");
            assert.equal(document.issuer, ethers.ZeroAddress);
            assert.equal(document.issuedAt, 0n);
        });

        it("allows a public caller to retrieve registered document metadata", async function () {
            await register();
            const document = await connect(outsider).getDocument(hashA);
            assert.equal(document.ipfsCid, cidA);
            assert.equal(document.issuer, issuerAAddress);
        });

        it("returns false for a revoked document, distinct from NotRegistered", async function () {
            await register();
            await revoke();
            assert.equal(await connect(outsider).verifyDocument(hashA), false);
            assert.equal((await registry.getDocument(hashA)).status, Status.Revoked);
            assert.equal((await registry.getDocument(hashB)).status, Status.NotRegistered);
        });
    });

    describe("Document revocation", function () {
        it("allows an issuer to revoke its own document without deleting metadata", async function () {
            await register();
            const before = await registry.getDocument(hashA);
            const receipt = await revoke();
            const after = await registry.getDocument(hashA);
            assert.equal(after.status, Status.Revoked);
            assert.equal(after.ipfsCid, before.ipfsCid);
            assert.equal(after.issuer, before.issuer);
            assert.equal(after.issuedAt, before.issuedAt);
            await assertEvent(receipt, "DocumentRevoked", [
                hashA, issuerAAddress, await blockTimestamp(receipt),
            ]);
        });

        it("allows an admin to revoke any issuer's document without an issuer role", async function () {
            await register();
            await register(issuerB, hashB, cidB);
            const receipt = await revoke(admin);
            await revoke(admin, hashB);
            assert.equal((await registry.getDocument(hashA)).status, Status.Revoked);
            assert.equal((await registry.getDocument(hashB)).status, Status.Revoked);
            await assertEvent(receipt, "DocumentRevoked", [
                hashA, adminAddress, await blockTimestamp(receipt),
            ]);
        });

        it("prevents issuer A from revoking issuer B's document", async function () {
            await register(issuerB, hashB, cidB);
            await expectRevert(
                () => connect(issuerA).revokeDocument(hashB),
                "UnauthorizedRevocation", [issuerAAddress, hashB],
            );
            assert.equal(await registry.verifyDocument(hashB), true);
            assert.equal((await registry.getDocument(hashB)).issuer, issuerBAddress);
        });

        it("prevents an outsider from revoking a registered document", async function () {
            await register();
            await expectRevert(
                () => connect(outsider).revokeDocument(hashA),
                "UnauthorizedRevocation", [outsiderAddress, hashA],
            );
            assert.equal(await registry.verifyDocument(hashA), true);
        });

        it("prevents a former issuer from revoking its previously issued document", async function () {
            await register();
            await (await registry.revokeRole(issuerRole, issuerAAddress)).wait();
            await expectRevert(
                () => connect(issuerA).revokeDocument(hashA),
                "UnauthorizedRevocation", [issuerAAddress, hashA],
            );
            assert.equal(await registry.verifyDocument(hashA), true);
            await revoke(admin);
            assert.equal(await registry.verifyDocument(hashA), false);
        });

        it("rejects revocation of an unregistered document", async function () {
            await expectRevert(
                () => connect(admin).revokeDocument(hashA),
                "DocumentNotFound", [hashA],
            );
        });

        it("rejects repeated revocation", async function () {
            await register();
            await revoke();
            await expectRevert(
                () => connect(admin).revokeDocument(hashA),
                "DocumentAlreadyRevoked", [hashA],
            );
        });

        it("prevents re-registration of a revoked digest", async function () {
            await register();
            await revoke();
            await expectRevert(
                () => connect(issuerB).registerDocument(hashA, cidB),
                "DocumentAlreadyRegistered", [hashA],
            );
            assert.equal((await registry.getDocument(hashA)).status, Status.Revoked);
            assert.equal((await registry.getDocument(hashA)).issuer, issuerAAddress);
        });

        it("does not revoke unrelated documents", async function () {
            await register();
            await register(issuerB, hashB, cidB);
            await revoke();
            assert.equal(await registry.verifyDocument(hashA), false);
            assert.equal(await registry.verifyDocument(hashB), true);
        });
    });
});
