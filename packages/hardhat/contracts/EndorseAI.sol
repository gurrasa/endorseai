// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract EndorseAI is ReentrancyGuard {
    enum Status {
        None,
        Pending,
        Accepted,
        Rejected,
        Withdrawn,
        Revoked
    }

    struct Athlete {
        bytes32 profileHash;
        bytes32 imagesHash;
        bool registered;
    }

    struct Offer {
        uint256 id;
        address company;
        address athlete;
        uint256 amount;
        uint256 claimed;
        bytes32 termsHash;
        bytes32 imagesHash;
        uint256 createdAt;
        uint256 expiresAt;
        uint256 licenceStart;
        uint256 licenceEnd;
        uint256 revokedAt;
        Status status;
    }

    mapping(address => Athlete) public athletes;
    mapping(uint256 => Offer) public offers;
    uint256 public offerCount;
    mapping(address => uint256[]) private offerIdsByAthlete;
    mapping(address => uint256[]) private offerIdsByCompany;

    event AthleteRegistered(address indexed athlete, bytes32 profileHash);
    event ProfileUpdated(address indexed athlete, bytes32 profileHash);
    event ImagesUpdated(address indexed athlete, bytes32 imagesHash);
    event OfferCreated(
        uint256 indexed id,
        address indexed company,
        address indexed athlete,
        uint256 amount,
        bytes32 termsHash,
        bytes32 imagesHash
    );
    event OfferAccepted(uint256 indexed id, address indexed athlete);
    event OfferRejected(uint256 indexed id, address indexed athlete, uint256 refund);
    event OfferWithdrawn(uint256 indexed id, address indexed company, uint256 refund);

    modifier onlyRegistered() {
        require(athletes[msg.sender].registered, "Not registered");
        _;
    }

    function registerAthlete(bytes32 profileHash) external {
        require(!athletes[msg.sender].registered, "Already registered");
        require(profileHash != bytes32(0), "Empty profile hash");

        athletes[msg.sender].profileHash = profileHash;
        athletes[msg.sender].registered = true;

        emit AthleteRegistered(msg.sender, profileHash);
    }

    function updateProfileHash(bytes32 profileHash) external onlyRegistered {
        require(profileHash != bytes32(0), "Empty profile hash");

        athletes[msg.sender].profileHash = profileHash;

        emit ProfileUpdated(msg.sender, profileHash);
    }

    function setImagesHash(bytes32 imagesHash) external onlyRegistered {
        require(imagesHash != bytes32(0), "Empty images hash");

        athletes[msg.sender].imagesHash = imagesHash;

        emit ImagesUpdated(msg.sender, imagesHash);
    }

    function createOffer(
        address athlete,
        bytes32 termsHash,
        uint256 expiresAt,
        uint256 licenceStart,
        uint256 licenceEnd
    ) external payable returns (uint256) {
        Athlete storage target = athletes[athlete];
        require(target.registered, "Athlete not registered");
        require(target.imagesHash != bytes32(0), "Athlete has no images");
        require(msg.sender != athlete, "Cannot offer to yourself");
        require(msg.value > 0, "No payment");
        require(termsHash != bytes32(0), "Empty terms hash");
        require(expiresAt > block.timestamp, "Expiry must be in the future");
        require(licenceStart >= block.timestamp, "Licence cannot start in the past");
        require(licenceEnd > licenceStart, "Licence must end after it starts");

        offerCount++;
        uint256 id = offerCount;

        offers[id] = Offer({
            id: id,
            company: msg.sender,
            athlete: athlete,
            amount: msg.value,
            claimed: 0,
            termsHash: termsHash,
            imagesHash: target.imagesHash,
            createdAt: block.timestamp,
            expiresAt: expiresAt,
            licenceStart: licenceStart,
            licenceEnd: licenceEnd,
            revokedAt: 0,
            status: Status.Pending
        });
        offerIdsByAthlete[athlete].push(id);
        offerIdsByCompany[msg.sender].push(id);

        emit OfferCreated(id, msg.sender, athlete, msg.value, termsHash, target.imagesHash);
        return id;
    }

    function acceptOffer(uint256 id) external {
        Offer storage offer = offers[id];
        require(msg.sender == offer.athlete, "Not the athlete");
        require(offer.status == Status.Pending, "Offer not pending");
        require(block.timestamp < offer.expiresAt, "Offer expired");

        offer.status = Status.Accepted;

        emit OfferAccepted(id, msg.sender);
    }

    function rejectOffer(uint256 id) external nonReentrant {
        Offer storage offer = offers[id];
        require(msg.sender == offer.athlete, "Not the athlete");
        require(offer.status == Status.Pending, "Offer not pending");

        offer.status = Status.Rejected;
        uint256 refund = offer.amount;

        emit OfferRejected(id, msg.sender, refund);

        (bool success, ) = offer.company.call{ value: refund }("");
        require(success, "Refund failed");
    }

    function withdrawOffer(uint256 id) external nonReentrant {
        Offer storage offer = offers[id];
        require(msg.sender == offer.company, "Not the company");
        require(offer.status == Status.Pending, "Offer not pending");

        offer.status = Status.Withdrawn;
        uint256 refund = offer.amount;

        emit OfferWithdrawn(id, msg.sender, refund);

        (bool success, ) = offer.company.call{ value: refund }("");
        require(success, "Refund failed");
    }

    function getOffer(uint256 id) external view returns (Offer memory) {
        return offers[id];
    }

    function getOffersByAthlete(address athlete) external view returns (uint256[] memory) {
        return offerIdsByAthlete[athlete];
    }

    function getOffersByCompany(address company) external view returns (uint256[] memory) {
        return offerIdsByCompany[company];
    }
}
