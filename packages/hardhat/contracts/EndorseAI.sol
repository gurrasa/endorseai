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
}
