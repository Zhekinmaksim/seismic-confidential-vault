// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

import {Script, console} from "forge-std/Script.sol";
import {ConfidentialVault} from "../src/ConfidentialVault.sol";

contract DeployVault is Script {
    ConfidentialVault public vault;

    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVKEY");
        vm.startBroadcast(deployerPrivateKey);

        vault = new ConfidentialVault();

        console.log("ConfidentialVault deployed at:", address(vault));

        vm.stopBroadcast();
    }
}
