// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract LockDrop {
    struct Drop {
        address creator;
        string label;
        uint256 amount;
        uint256 unlockAt;
        address recipient;
        bool claimed;
        uint256 createdAt;
    }

    mapping(uint256 => Drop) public drops;
    mapping(address => uint256[]) public myDrops;
    mapping(address => uint256[]) public myReceived;
    uint256 public totalDrops;

    event Created(uint256 indexed id, address indexed creator, address indexed recipient, uint256 amount, uint256 unlockAt);
    event Claimed(uint256 indexed id, address indexed recipient, uint256 amount);

    function create(string calldata label, address recipient, uint256 unlockAt) external payable returns (uint256 id) {
        require(msg.value > 0, "Need ETH");
        require(unlockAt > block.timestamp, "Must be future");
        id = totalDrops++;
        drops[id] = Drop(msg.sender, label, msg.value, unlockAt, recipient, false, block.timestamp);
        myDrops[msg.sender].push(id);
        myReceived[recipient].push(id);
        emit Created(id, msg.sender, recipient, msg.value, unlockAt);
    }

    function claim(uint256 id) external {
        Drop storage d = drops[id];
        require(msg.sender == d.recipient, "Not recipient");
        require(block.timestamp >= d.unlockAt, "Still locked");
        require(!d.claimed, "Already claimed");
        d.claimed = true;
        payable(d.recipient).transfer(d.amount);
        emit Claimed(id, d.recipient, d.amount);
    }

    function getDrop(uint256 id) external view returns (Drop memory) { return drops[id]; }
    function getMyDrops() external view returns (uint256[] memory) { return myDrops[msg.sender]; }
    function getMyReceived() external view returns (uint256[] memory) { return myReceived[msg.sender]; }
}
