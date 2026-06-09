// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Payment links: creator funds a one-time claimable link (optionally guarded by a code). One claim per link.
contract ArcPaylink {
    struct Link { address creator; uint256 amount; bytes32 codeHash; bool hasCode; string label; bool claimed; address claimer; uint256 createdAt; }
    Link[] public links;
    mapping(address => uint256[]) public created;
    event LinkCreated(uint256 indexed id, address creator, uint256 amount);
    event Claimed(uint256 indexed id, address claimer, uint256 amount);
    event Reclaimed(uint256 indexed id);
    function create(string calldata label, bytes32 codeHash, bool hasCode) external payable {
        require(msg.value > 0, "Amount required");
        links.push(Link(msg.sender, msg.value, codeHash, hasCode, label, false, address(0), block.timestamp));
        created[msg.sender].push(links.length-1);
        emit LinkCreated(links.length-1, msg.sender, msg.value);
    }
    function claim(uint256 id, string calldata code) external {
        Link storage l = links[id];
        require(!l.claimed, "Already claimed");
        if (l.hasCode) require(keccak256(abi.encodePacked(code)) == l.codeHash, "Wrong code");
        l.claimed = true; l.claimer = msg.sender;
        (bool ok,) = payable(msg.sender).call{value: l.amount}(""); require(ok,"f");
        emit Claimed(id, msg.sender, l.amount);
    }
    function reclaim(uint256 id) external {
        Link storage l = links[id];
        require(msg.sender == l.creator && !l.claimed, "Cannot reclaim");
        l.claimed = true; l.claimer = l.creator;
        (bool ok,) = payable(l.creator).call{value: l.amount}(""); require(ok,"f");
        emit Reclaimed(id);
    }
    function getLink(uint256 id) external view returns (address creator, uint256 amount, bool hasCode, string memory label, bool claimed, address claimer) {
        Link memory l = links[id]; return (l.creator, l.amount, l.hasCode, l.label, l.claimed, l.claimer);
    }
    function getCreated(address u) external view returns (uint256[] memory) { return created[u]; }
    function totalLinks() external view returns (uint256) { return links.length; }
}