// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import { EndorseAI } from "../EndorseAI.sol";

contract ReentrantReceiver {
    enum Attack {
        None,
        Withdraw,
        Claim
    }

    EndorseAI public immutable endorseAI;
    uint256 public offerId;
    Attack public attack;
    bool public reentryAttempted;
    bool public reentrySucceeded;

    constructor(EndorseAI _endorseAI) {
        endorseAI = _endorseAI;
    }

    function register(bytes32 profileHash, bytes32 imagesHash) external {
        endorseAI.registerAthlete(profileHash);
        endorseAI.setImagesHash(imagesHash);
    }

    function createOffer(
        address athlete,
        bytes32 termsHash,
        uint256 expiresAt,
        uint256 licenceStart,
        uint256 licenceEnd
    ) external payable {
        offerId = endorseAI.createOffer{ value: msg.value }(athlete, termsHash, expiresAt, licenceStart, licenceEnd);
    }

    function accept(uint256 id) external {
        offerId = id;
        endorseAI.acceptOffer(id);
    }

    function withdrawOffer() external {
        attack = Attack.Withdraw;
        endorseAI.withdrawOffer(offerId);
    }

    function claim() external {
        attack = Attack.Claim;
        endorseAI.claim(offerId);
    }

    receive() external payable {
        if (attack == Attack.None || reentryAttempted) return;
        reentryAttempted = true;

        if (attack == Attack.Withdraw) {
            try endorseAI.withdrawOffer(offerId) {
                reentrySucceeded = true;
            } catch {}
        } else {
            try endorseAI.claim(offerId) {
                reentrySucceeded = true;
            } catch {}
        }
    }
}
