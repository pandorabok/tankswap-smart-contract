// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

interface ITankBunnies {
    function getBunnyId(uint256 _tokenId) external view returns (uint8);
}
