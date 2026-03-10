// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

import {Test, console} from "forge-std/Test.sol";
import {ConfidentialVault} from "../src/ConfidentialVault.sol";

contract ConfidentialVaultTest is Test {
    ConfidentialVault public vault;
    address alice = address(0x1);
    address bob = address(0x2);

    function setUp() public {
        vault = new ConfidentialVault();
    }

    function test_StoreAndRetrieveSecret() public {
        vm.startPrank(alice);

        vault.storeSecret(suint256(42), "my-password");

        uint256 secret = vault.getSecret(0);
        assertEq(secret, 42);

        string memory label = vault.getLabel(0);
        assertEq(label, "my-password");

        vm.stopPrank();
    }

    function test_EntryCountIncrements() public {
        vm.startPrank(alice);

        vault.storeSecret(suint256(100), "secret-1");
        vault.storeSecret(suint256(200), "secret-2");
        vault.storeSecret(suint256(300), "secret-3");

        uint256 count = vault.getEntryCount();
        assertEq(count, 3);

        vm.stopPrank();
    }

    function test_UpdateSecret() public {
        vm.startPrank(alice);

        vault.storeSecret(suint256(111), "old-value");
        vault.updateSecret(0, suint256(999));

        uint256 updated = vault.getSecret(0);
        assertEq(updated, 999);

        vm.stopPrank();
    }

    function test_DeleteSecret() public {
        vm.startPrank(alice);

        vault.storeSecret(suint256(555), "to-delete");
        vault.deleteSecret(0);

        vm.expectRevert("Entry not active");
        vault.getSecret(0);

        vm.stopPrank();
    }

    function test_IsolationBetweenUsers() public {
        vm.prank(alice);
        vault.storeSecret(suint256(42), "alice-secret");

        vm.prank(bob);
        vault.storeSecret(suint256(99), "bob-secret");

        vm.prank(alice);
        assertEq(vault.getSecret(0), 42);

        vm.prank(bob);
        assertEq(vault.getSecret(0), 99);
    }

    function test_TotalOpsCounter() public {
        vm.prank(alice);
        vault.storeSecret(suint256(1), "a");

        vm.prank(bob);
        vault.storeSecret(suint256(2), "b");

        vm.prank(alice);
        vault.updateSecret(0, suint256(10));

        uint256 ops = vault.getTotalOps();
        assertEq(ops, 3);
    }
}
