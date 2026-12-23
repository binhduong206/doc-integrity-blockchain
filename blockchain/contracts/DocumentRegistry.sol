// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title DocumentRegistry
/// @notice Registers SHA-256 document digests and records their integrity status.
/// @dev Only authorized issuers can register documents. Revocation does not
/// delete the original metadata. A matching digest alone is not proof of authorship.
contract DocumentRegistry is AccessControl {
    /// @notice Role required to register a document.
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    /// @notice Lifecycle states; the default mapping value is NotRegistered.
    enum DocumentStatus {
        NotRegistered,
        Active,
        Revoked
    }

    /// @notice Metadata associated with a document digest.
    /// @dev The SHA-256 digest is the mapping key; it is not stored twice.
    struct Document {
        string ipfsCid;
        address issuer;
        uint256 issuedAt;
        DocumentStatus status;
    }

    mapping(bytes32 => Document) private documents;

    /// @notice The initial administrator cannot be the zero address.
    error InvalidAdmin();
    /// @notice The supplied digest cannot be zero.
    error InvalidDocumentHash();
    /// @notice An IPFS CID is required.
    error EmptyIpfsCid();
    /// @notice The digest already identifies a registered document.
    /// @param documentHash Digest that is already registered.
    error DocumentAlreadyRegistered(bytes32 documentHash);
    /// @notice No document has been registered for the digest.
    /// @param documentHash Digest that was not found.
    error DocumentNotFound(bytes32 documentHash);
    /// @notice The document has already been revoked.
    /// @param documentHash Digest of the revoked document.
    error DocumentAlreadyRevoked(bytes32 documentHash);
    /// @notice The caller is not authorized to revoke this document.
    /// @param caller Address that attempted the revocation.
    /// @param documentHash Digest of the targeted document.
    error UnauthorizedRevocation(address caller, bytes32 documentHash);

    /// @notice Emitted when an issuer registers a document.
    /// @param documentHash SHA-256 digest of the document bytes.
    /// @param issuer Address that registered the document.
    /// @param ipfsCid IPFS content identifier supplied by the issuer.
    /// @param issuedAt Block timestamp at registration.
    event DocumentRegistered(
        bytes32 indexed documentHash,
        address indexed issuer,
        string ipfsCid,
        uint256 issuedAt
    );

    /// @notice Emitted when a document is revoked.
    /// @param documentHash SHA-256 digest of the document.
    /// @param revokedBy Address that revoked the document.
    /// @param revokedAt Block timestamp at revocation.
    event DocumentRevoked(
        bytes32 indexed documentHash,
        address indexed revokedBy,
        uint256 revokedAt
    );

    /// @notice Initializes the administrator who can grant and revoke issuer roles.
    /// @param admin Address receiving DEFAULT_ADMIN_ROLE.
    constructor(address admin) {
        if (admin == address(0)) revert InvalidAdmin();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    /// @notice Registers a new document using a digest computed off-chain.
    /// @dev The CID is a reference provided by the issuer, not independently
    /// verified by the contract. Existing digests, including revoked ones, cannot be overwritten.
    /// @param documentHash SHA-256 digest of the complete original file bytes.
    /// @param ipfsCid Nonempty IPFS content identifier for the document.
    function registerDocument(bytes32 documentHash, string calldata ipfsCid)
        external
        onlyRole(ISSUER_ROLE)
    {
        if (documentHash == bytes32(0)) revert InvalidDocumentHash();
        if (bytes(ipfsCid).length == 0) revert EmptyIpfsCid();
        if (documents[documentHash].status != DocumentStatus.NotRegistered) {
            revert DocumentAlreadyRegistered(documentHash);
        }

        documents[documentHash] = Document({
            ipfsCid: ipfsCid,
            issuer: msg.sender,
            issuedAt: block.timestamp,
            status: DocumentStatus.Active
        });

        emit DocumentRegistered(documentHash, msg.sender, ipfsCid, block.timestamp);
    }

    /// @notice Revokes a document while preserving its original metadata.
    /// @dev An admin can revoke any document. An issuer must still hold ISSUER_ROLE
    /// and must have issued that specific document. Revocation is irreversible.
    /// @param documentHash SHA-256 digest of the document to revoke.
    function revokeDocument(bytes32 documentHash) external {
        Document storage document = documents[documentHash];
        if (document.status == DocumentStatus.NotRegistered) {
            revert DocumentNotFound(documentHash);
        }

        bool isAdmin = hasRole(DEFAULT_ADMIN_ROLE, msg.sender);
        bool isOriginalIssuer = hasRole(ISSUER_ROLE, msg.sender)
            && document.issuer == msg.sender;
        if (!isAdmin && !isOriginalIssuer) {
            revert UnauthorizedRevocation(msg.sender, documentHash);
        }
        if (document.status == DocumentStatus.Revoked) {
            revert DocumentAlreadyRevoked(documentHash);
        }

        document.status = DocumentStatus.Revoked;
        emit DocumentRevoked(documentHash, msg.sender, block.timestamp);
    }

    /// @notice Returns whether a digest identifies a currently active document.
    /// @param documentHash SHA-256 digest computed from the file being checked.
    /// @return valid True only when the matching document is registered and active.
    function verifyDocument(bytes32 documentHash) external view returns (bool valid) {
        return documents[documentHash].status == DocumentStatus.Active;
    }

    /// @notice Returns document metadata, including its lifecycle status.
    /// @dev An unknown digest returns default metadata with NotRegistered status.
    /// @param documentHash SHA-256 digest used as the lookup key.
    /// @return document Stored document metadata.
    function getDocument(bytes32 documentHash) external view returns (Document memory document) {
        return documents[documentHash];
    }
}
