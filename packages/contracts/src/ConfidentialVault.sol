// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title ConfidentialVault v2 — encrypted on-chain secret storage
/// @notice Labels and entry count are readable by anyone with the address.
///         Secret values require a Seismic signed read (only owner can decrypt).
contract ConfidentialVault {

    mapping(address => uint256) private _entryCount;
    mapping(address => mapping(uint256 => suint256)) private _secrets;
    mapping(address => mapping(uint256 => bool)) private _active;
    mapping(address => mapping(uint256 => string)) private _labels;

    event SecretStored(address indexed user, uint256 indexed index);
    event SecretUpdated(address indexed user, uint256 indexed index);
    event SecretDeleted(address indexed user, uint256 indexed index);

    // ── Write functions ──────────────────────────────────────────────────

    function storeSecret(suint256 _secret, string calldata _label) external {
        uint256 idx = _entryCount[msg.sender];
        _secrets[msg.sender][idx] = _secret;
        _active[msg.sender][idx] = true;
        _labels[msg.sender][idx] = _label;
        _entryCount[msg.sender] += 1;
        emit SecretStored(msg.sender, idx);
    }

    function updateSecret(uint256 _index, suint256 _newSecret) external {
        require(_active[msg.sender][_index], "Entry not active");
        _secrets[msg.sender][_index] = _newSecret;
        emit SecretUpdated(msg.sender, _index);
    }

    function deleteSecret(uint256 _index) external {
        require(_active[msg.sender][_index], "Entry not active");
        _active[msg.sender][_index] = false;
        emit SecretDeleted(msg.sender, _index);
    }

    // ── Public reads (no signature needed) ──────────────────────────────

    /// @notice Get entry count for any address — no signature needed
    function getEntryCount(address user) external view returns (uint256) {
        return _entryCount[user];
    }

    /// @notice Get label for any address — no signature needed
    function getLabel(address user, uint256 _index) external view returns (string memory) {
        return _labels[user][_index];
    }

    /// @notice Check if entry is active — no signature needed
    function isActive(address user, uint256 _index) external view returns (bool) {
        return _active[user][_index];
    }

    // ── Shielded read (only owner can decrypt) ───────────────────────────

    /// @notice Get encrypted secret — requires Seismic signed read
    function getSecret(uint256 _index) external view returns (uint256) {
        require(_active[msg.sender][_index], "Entry not active");
        return uint256(_secrets[msg.sender][_index]);
    }
}
