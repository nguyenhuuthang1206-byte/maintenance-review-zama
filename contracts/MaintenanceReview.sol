// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice Private screening of one maintenance quote per ticket, in whole cents.
contract MaintenanceReview is ZamaMultiChainConfig {
    enum Phase { Missing, AwaitingQuote, AwaitingReview, Closed }
    struct Ticket {
        address supplier;
        Phase phase;
        euint32 limit;
        euint32 quote;
        ebool withinBudget;
    }

    address public immutable reviewer;
    uint256 public ticketCount;
    mapping(uint256 => Ticket) private tickets;

    error ReviewerOnly();
    error SupplierOnly();
    error InvalidSupplier();
    error InvalidPhase();

    event TicketOpened(uint256 indexed id, address indexed supplier);
    event QuoteSubmitted(uint256 indexed id);
    event ReviewClosed(uint256 indexed id);

    constructor() {
        reviewer = msg.sender;
    }

    function openTicket(address supplier, externalEuint32 encryptedLimit, bytes calldata proof)
        external returns (uint256 id)
    {
        if (msg.sender != reviewer) revert ReviewerOnly();
        if (supplier == address(0) || supplier == reviewer) revert InvalidSupplier();

        euint32 limit = FHE.fromExternal(encryptedLimit, proof);
        FHE.allowThis(limit);
        FHE.allow(limit, reviewer);
        id = ++ticketCount;
        tickets[id].supplier = supplier;
        tickets[id].phase = Phase.AwaitingQuote;
        tickets[id].limit = limit;
        emit TicketOpened(id, supplier);
    }

    function submitQuote(uint256 id, externalEuint32 encryptedQuote, bytes calldata proof) external {
        Ticket storage ticket = tickets[id];
        if (ticket.phase != Phase.AwaitingQuote) revert InvalidPhase();
        if (msg.sender != ticket.supplier) revert SupplierOnly();

        euint32 quote = FHE.fromExternal(encryptedQuote, proof);
        ebool withinBudget = FHE.le(quote, ticket.limit);
        FHE.allowThis(quote);
        FHE.allow(quote, msg.sender);
        FHE.allow(quote, reviewer);
        FHE.allowThis(withinBudget);
        FHE.allow(withinBudget, reviewer);

        ticket.quote = quote;
        ticket.withinBudget = withinBudget;
        ticket.phase = Phase.AwaitingReview;
        emit QuoteSubmitted(id);
    }

    function closeReview(uint256 id) external {
        if (msg.sender != reviewer) revert ReviewerOnly();
        if (tickets[id].phase != Phase.AwaitingReview) revert InvalidPhase();
        tickets[id].phase = Phase.Closed;
        emit ReviewClosed(id);
    }

    function readTicket(uint256 id) external view returns (
        address supplier, Phase phase, euint32 limit, euint32 quote, ebool withinBudget
    ) {
        Ticket storage ticket = tickets[id];
        return (ticket.supplier, ticket.phase, ticket.limit, ticket.quote, ticket.withinBudget);
    }
}
