// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title ConfidentialVault — encrypted on-chain secret storage powered by Seismic
/// @notice Each user can store, update, and retrieve encrypted secret entries.
///         All sensitive data (secret values, entry counts, access flags) uses
///         Seismic shielded types (suint256, sbool) so nothing is visible on-chain.
contract ConfidentialVault {
    // -----------------------------------------------------------------------
    //  Shielded state
    // -----------------------------------------------------------------------

    /// @dev Per-user encrypted entry counter
    mapping(address => suint256) private _entryCount;

    /// @dev Per-user, per-index encrypted secret value
    mapping(address => mapping(uint256 => suint256)) private _secrets;

    /// @dev Per-user, per-index "is active" flag (encrypted)
    mapping(address => mapping(uint256 => sbool)) private _active;

    /// @dev Per-user, per-index label (plaintext, not sensitive)
    mapping(address => mapping(uint256 => string)) private _labels;

    /// @dev Global vault-wide encrypted operation counter
    suint256 private _totalOps;

    // -----------------------------------------------------------------------
    //  Events (no shielded data — Seismic rule)
    // -----------------------------------------------------------------------

    event SecretStored(address indexed user, uint256 indexed index);
    event SecretUpdated(address indexed user, uint256 indexed index);
    event SecretDeleted(address indexed user, uint256 indexed index);

    // -----------------------------------------------------------------------
    //  Modifiers
    // -----------------------------------------------------------------------

    modifier validIndex(uint256 _index) {
        require(_index < uint256(2 ** 32), "Index out of range");
        _;
    }

    // -----------------------------------------------------------------------
    //  Write functions (shielded writes)
    // -----------------------------------------------------------------------

    /// @notice Store a new encrypted secret with a human-readable label.
    /// @param _secret The secret value (shielded — encrypted in transit and storage)
    /// @param _label  A plaintext label for the entry (e.g. "gmail", "ssh-key")
    function storeSecret(suint256 _secret, string calldata _label) external {
        uint256 idx = uint256(_entryCount[msg.sender]);
        _secrets[msg.sender][idx] = _secret;
        _active[msg.sender][idx] = sbool(true);
        _labels[msg.sender][idx] = _label;
        _entryCount[msg.sender] += suint256(1);
        _totalOps += suint256(1);

        emit SecretStored(msg.sender, idx);
    }

    /// @notice Update an existing encrypted secret.
    /// @param _index     The entry index to update
    /// @param _newSecret The new secret value (shielded)
    function updateSecret(uint256 _index, suint256 _newSecret) external validIndex(_index) {
        require(bool(_active[msg.sender][_index]), "Entry not active");
        _secrets[msg.sender][_index] = _newSecret;
        _totalOps += suint256(1);

        emit SecretUpdated(msg.sender, _index);
    }

    /// @notice Soft-delete an entry by marking it inactive.
    /// @param _index The entry index to delete
    function deleteSecret(uint256 _index) external validIndex(_index) {
        require(bool(_active[msg.sender][_index]), "Entry not active");
        _active[msg.sender][_index] = sbool(false);
        _totalOps += suint256(1);

        emit SecretDeleted(msg.sender, _index);
    }

    // -----------------------------------------------------------------------
    //  Read functions — cast suint256 → uint256 for external return
    // -----------------------------------------------------------------------

    /// @notice Retrieve your secret value. Decrypted only for the tx signer.
    /// @param _index The entry index
    /// @return The secret value as uint256
    function getSecret(uint256 _index) external view validIndex(_index) returns (uint256) {
        require(bool(_active[msg.sender][_index]), "Entry not active");
        return uint256(_secrets[msg.sender][_index]);
    }

    /// @notice Get the plaintext label of an entry.
    /// @param _index The entry index
    /// @return The label string
    function getLabel(uint256 _index) external view validIndex(_index) returns (string memory) {
        return _labels[msg.sender][_index];
    }

    /// @notice Get your entry count.
    /// @return Count as uint256
    function getEntryCount() external view returns (uint256) {
        return uint256(_entryCount[msg.sender]);
    }

    /// @notice Get global operation count.
    /// @return Total ops as uint256
    function getTotalOps() external view returns (uint256) {
        return uint256(_totalOps);
    }
}
