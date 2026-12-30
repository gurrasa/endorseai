// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

contract EndorseAI {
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

    event AthleteRegistered(address indexed athlete, bytes32 profileHash);
    event ProfileUpdated(address indexed athlete, bytes32 profileHash);
    event ImagesUpdated(address indexed athlete, bytes32 imagesHash);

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
}
