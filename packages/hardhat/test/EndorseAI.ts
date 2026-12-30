import { expect } from "chai";
import { anyValue } from "@nomicfoundation/hardhat-ethers-chai-matchers/withArgs";
import { network } from "hardhat";
import type { Abi_EndorseAI } from "../generated/abis/EndorseAI.js";
import { loadAndExecuteDeploymentsFromFiles } from "../rocketh/environment.js";

const { provider, networkHelpers, ethers } = await network.create();

const PROFILE_HASH = ethers.keccak256(ethers.toUtf8Bytes("salt-1:profile-v1"));
const NEW_PROFILE_HASH = ethers.keccak256(ethers.toUtf8Bytes("salt-1:profile-v2"));
const IMAGES_HASH = ethers.keccak256(ethers.toUtf8Bytes("images-v1"));
const TERMS_HASH = ethers.keccak256(ethers.toUtf8Bytes("terms-v1"));
const AMOUNT = ethers.parseEther("1");
const DAY = 24 * 60 * 60;

async function deployFixture() {
  const env = await loadAndExecuteDeploymentsFromFiles({ provider });
  const { address, abi } = env.get<Abi_EndorseAI>("EndorseAI");
  const [, athlete, stranger, company] = await ethers.getSigners();
  const asAthlete = await ethers.getContractAt(abi, address, athlete);
  const asStranger = await ethers.getContractAt(abi, address, stranger);
  const asCompany = await ethers.getContractAt(abi, address, company);
  return { asAthlete, asStranger, asCompany, athlete, stranger, company, address };
}

async function registeredFixture() {
  const fixture = await deployFixture();
  await fixture.asAthlete.registerAthlete(PROFILE_HASH);
  return fixture;
}

async function athleteWithImagesFixture() {
  const fixture = await registeredFixture();
  await fixture.asAthlete.setImagesHash(IMAGES_HASH);
  return fixture;
}

async function offerTimes() {
  const now = await networkHelpers.time.latest();
  return { expiresAt: now + 7 * DAY, licenceStart: now + 7 * DAY, licenceEnd: now + 37 * DAY };
}

async function pendingOfferFixture() {
  const fixture = await athleteWithImagesFixture();
  const times = await offerTimes();
  await fixture.asCompany.createOffer(
    fixture.athlete.address,
    TERMS_HASH,
    times.expiresAt,
    times.licenceStart,
    times.licenceEnd,
    { value: AMOUNT },
  );
  return { ...fixture, ...times };
}

async function acceptedOfferFixture() {
  const fixture = await pendingOfferFixture();
  await fixture.asAthlete.acceptOffer(1n);
  return fixture;
}

const LICENCE_LENGTH = 30 * DAY;
const earnedAfter = (seconds: number) => (AMOUNT * BigInt(seconds)) / BigInt(LICENCE_LENGTH);

describe("EndorseAI", function () {
  describe("registerAthlete", function () {
    it("stores the athlete and emits AthleteRegistered", async function () {
      const { asAthlete, athlete } = await networkHelpers.loadFixture(deployFixture);

      await expect(asAthlete.registerAthlete(PROFILE_HASH))
        .to.emit(asAthlete, "AthleteRegistered")
        .withArgs(athlete.address, PROFILE_HASH);

      const stored = await asAthlete.athletes(athlete.address);
      expect(stored.profileHash).to.equal(PROFILE_HASH);
      expect(stored.imagesHash).to.equal(ethers.ZeroHash);
      expect(stored.registered).to.equal(true);
    });

    it("rejects a second registration", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(registeredFixture);

      await expect(asAthlete.registerAthlete(NEW_PROFILE_HASH)).to.be.revertedWith("Already registered");
    });

    it("rejects an empty profile hash", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(deployFixture);

      await expect(asAthlete.registerAthlete(ethers.ZeroHash)).to.be.revertedWith("Empty profile hash");
    });
  });

  describe("updateProfileHash", function () {
    it("updates the hash and emits ProfileUpdated", async function () {
      const { asAthlete, athlete } = await networkHelpers.loadFixture(registeredFixture);

      await expect(asAthlete.updateProfileHash(NEW_PROFILE_HASH))
        .to.emit(asAthlete, "ProfileUpdated")
        .withArgs(athlete.address, NEW_PROFILE_HASH);

      expect((await asAthlete.athletes(athlete.address)).profileHash).to.equal(NEW_PROFILE_HASH);
    });

    it("rejects unregistered wallets", async function () {
      const { asStranger } = await networkHelpers.loadFixture(registeredFixture);

      await expect(asStranger.updateProfileHash(NEW_PROFILE_HASH)).to.be.revertedWith("Not registered");
    });

    it("rejects an empty profile hash", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(registeredFixture);

      await expect(asAthlete.updateProfileHash(ethers.ZeroHash)).to.be.revertedWith("Empty profile hash");
    });
  });

  describe("setImagesHash", function () {
    it("stores the hash and emits ImagesUpdated", async function () {
      const { asAthlete, athlete } = await networkHelpers.loadFixture(registeredFixture);

      await expect(asAthlete.setImagesHash(IMAGES_HASH))
        .to.emit(asAthlete, "ImagesUpdated")
        .withArgs(athlete.address, IMAGES_HASH);

      expect((await asAthlete.athletes(athlete.address)).imagesHash).to.equal(IMAGES_HASH);
    });

    it("rejects unregistered wallets", async function () {
      const { asStranger } = await networkHelpers.loadFixture(registeredFixture);

      await expect(asStranger.setImagesHash(IMAGES_HASH)).to.be.revertedWith("Not registered");
    });

    it("rejects an empty images hash", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(registeredFixture);

      await expect(asAthlete.setImagesHash(ethers.ZeroHash)).to.be.revertedWith("Empty images hash");
    });
  });

  describe("createOffer", function () {
    it("stores a Pending offer, snapshots the images and holds the payment", async function () {
      const { asCompany, athlete, company, address } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();

      await expect(
        asCompany.createOffer(athlete.address, TERMS_HASH, expiresAt, licenceStart, licenceEnd, { value: AMOUNT }),
      )
        .to.emit(asCompany, "OfferCreated")
        .withArgs(1n, company.address, athlete.address, AMOUNT, TERMS_HASH, IMAGES_HASH);

      const offer = await asCompany.offers(1n);
      expect(offer.id).to.equal(1n);
      expect(offer.company).to.equal(company.address);
      expect(offer.athlete).to.equal(athlete.address);
      expect(offer.amount).to.equal(AMOUNT);
      expect(offer.claimed).to.equal(0n);
      expect(offer.termsHash).to.equal(TERMS_HASH);
      expect(offer.imagesHash).to.equal(IMAGES_HASH);
      expect(offer.expiresAt).to.equal(BigInt(expiresAt));
      expect(offer.licenceStart).to.equal(BigInt(licenceStart));
      expect(offer.licenceEnd).to.equal(BigInt(licenceEnd));
      expect(offer.status).to.equal(1n);
      expect(await asCompany.offerCount()).to.equal(1n);
      expect(await ethers.provider.getBalance(address)).to.equal(AMOUNT);
    });

    it("keeps the old images snapshot when the athlete changes images", async function () {
      const { asCompany, asAthlete, athlete } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();
      await asCompany.createOffer(athlete.address, TERMS_HASH, expiresAt, licenceStart, licenceEnd, { value: AMOUNT });

      await asAthlete.setImagesHash(ethers.keccak256(ethers.toUtf8Bytes("images-v2")));

      expect((await asCompany.offers(1n)).imagesHash).to.equal(IMAGES_HASH);
    });

    it("rejects an unregistered athlete", async function () {
      const { asCompany, stranger } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();

      await expect(
        asCompany.createOffer(stranger.address, TERMS_HASH, expiresAt, licenceStart, licenceEnd, { value: AMOUNT }),
      ).to.be.revertedWith("Athlete not registered");
    });

    it("rejects an athlete without images", async function () {
      const { asCompany, athlete } = await networkHelpers.loadFixture(registeredFixture);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();

      await expect(
        asCompany.createOffer(athlete.address, TERMS_HASH, expiresAt, licenceStart, licenceEnd, { value: AMOUNT }),
      ).to.be.revertedWith("Athlete has no images");
    });

    it("rejects an offer from the athlete to themselves", async function () {
      const { asAthlete, athlete } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();

      await expect(
        asAthlete.createOffer(athlete.address, TERMS_HASH, expiresAt, licenceStart, licenceEnd, { value: AMOUNT }),
      ).to.be.revertedWith("Cannot offer to yourself");
    });

    it("rejects an offer without payment", async function () {
      const { asCompany, athlete } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();

      await expect(
        asCompany.createOffer(athlete.address, TERMS_HASH, expiresAt, licenceStart, licenceEnd),
      ).to.be.revertedWith("No payment");
    });

    it("rejects an empty terms hash", async function () {
      const { asCompany, athlete } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();

      await expect(
        asCompany.createOffer(athlete.address, ethers.ZeroHash, expiresAt, licenceStart, licenceEnd, {
          value: AMOUNT,
        }),
      ).to.be.revertedWith("Empty terms hash");
    });

    it("rejects an expiry in the past", async function () {
      const { asCompany, athlete } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const { licenceStart, licenceEnd } = await offerTimes();
      const now = await networkHelpers.time.latest();

      await expect(
        asCompany.createOffer(athlete.address, TERMS_HASH, now, licenceStart, licenceEnd, { value: AMOUNT }),
      ).to.be.revertedWith("Expiry must be in the future");
    });

    it("rejects a licence that starts in the past", async function () {
      const { asCompany, athlete } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const { expiresAt, licenceEnd } = await offerTimes();
      const now = await networkHelpers.time.latest();

      await expect(
        asCompany.createOffer(athlete.address, TERMS_HASH, expiresAt, now - DAY, licenceEnd, { value: AMOUNT }),
      ).to.be.revertedWith("Licence cannot start in the past");
    });

    it("rejects a licence that ends before it starts", async function () {
      const { asCompany, athlete } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const { expiresAt, licenceStart } = await offerTimes();

      await expect(
        asCompany.createOffer(athlete.address, TERMS_HASH, expiresAt, licenceStart, licenceStart, { value: AMOUNT }),
      ).to.be.revertedWith("Licence must end after it starts");
    });
  });

  describe("acceptOffer", function () {
    it("sets the offer to Accepted, keeps the payment in escrow and emits OfferAccepted", async function () {
      const { asAthlete, athlete, address } = await networkHelpers.loadFixture(pendingOfferFixture);

      await expect(asAthlete.acceptOffer(1n)).to.emit(asAthlete, "OfferAccepted").withArgs(1n, athlete.address);

      expect((await asAthlete.offers(1n)).status).to.equal(2n);
      expect(await ethers.provider.getBalance(address)).to.equal(AMOUNT);
    });

    it("rejects anyone but the offer's athlete", async function () {
      const { asStranger, asCompany } = await networkHelpers.loadFixture(pendingOfferFixture);

      await expect(asStranger.acceptOffer(1n)).to.be.revertedWith("Not the athlete");
      await expect(asCompany.acceptOffer(1n)).to.be.revertedWith("Not the athlete");
    });

    it("rejects an offer that does not exist", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(pendingOfferFixture);

      await expect(asAthlete.acceptOffer(99n)).to.be.revertedWith("Not the athlete");
    });

    it("rejects an offer that is not pending", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(pendingOfferFixture);
      await asAthlete.acceptOffer(1n);

      await expect(asAthlete.acceptOffer(1n)).to.be.revertedWith("Offer not pending");
    });

    it("rejects an expired offer", async function () {
      const { asAthlete, expiresAt } = await networkHelpers.loadFixture(pendingOfferFixture);
      await networkHelpers.time.increaseTo(expiresAt);

      await expect(asAthlete.acceptOffer(1n)).to.be.revertedWith("Offer expired");
    });
  });

  describe("rejectOffer", function () {
    it("sets the offer to Rejected, refunds the company and emits OfferRejected", async function () {
      const { asAthlete, athlete, company, address } = await networkHelpers.loadFixture(pendingOfferFixture);

      const tx = asAthlete.rejectOffer(1n);
      await expect(tx).to.emit(asAthlete, "OfferRejected").withArgs(1n, athlete.address, AMOUNT);
      await expect(tx).to.changeEtherBalances(ethers, [company, address], [AMOUNT, -AMOUNT]);

      expect((await asAthlete.offers(1n)).status).to.equal(3n);
    });

    it("can reject an expired offer", async function () {
      const { asAthlete, expiresAt } = await networkHelpers.loadFixture(pendingOfferFixture);
      await networkHelpers.time.increaseTo(expiresAt);

      await expect(asAthlete.rejectOffer(1n)).to.emit(asAthlete, "OfferRejected");
    });

    it("rejects anyone but the offer's athlete", async function () {
      const { asStranger } = await networkHelpers.loadFixture(pendingOfferFixture);

      await expect(asStranger.rejectOffer(1n)).to.be.revertedWith("Not the athlete");
    });

    it("rejects an offer that is not pending", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(pendingOfferFixture);
      await asAthlete.acceptOffer(1n);

      await expect(asAthlete.rejectOffer(1n)).to.be.revertedWith("Offer not pending");
    });

    it("cannot refund twice", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(pendingOfferFixture);
      await asAthlete.rejectOffer(1n);

      await expect(asAthlete.rejectOffer(1n)).to.be.revertedWith("Offer not pending");
    });
  });

  describe("withdrawOffer", function () {
    it("sets the offer to Withdrawn, refunds the company and emits OfferWithdrawn", async function () {
      const { asCompany, company, address } = await networkHelpers.loadFixture(pendingOfferFixture);

      const tx = asCompany.withdrawOffer(1n);
      await expect(tx).to.emit(asCompany, "OfferWithdrawn").withArgs(1n, company.address, AMOUNT);
      await expect(tx).to.changeEtherBalances(ethers, [company, address], [AMOUNT, -AMOUNT]);

      expect((await asCompany.offers(1n)).status).to.equal(4n);
    });

    it("can withdraw an expired offer", async function () {
      const { asCompany, expiresAt } = await networkHelpers.loadFixture(pendingOfferFixture);
      await networkHelpers.time.increaseTo(expiresAt);

      await expect(asCompany.withdrawOffer(1n)).to.emit(asCompany, "OfferWithdrawn");
    });

    it("rejects anyone but the offer's company", async function () {
      const { asAthlete, asStranger } = await networkHelpers.loadFixture(pendingOfferFixture);

      await expect(asAthlete.withdrawOffer(1n)).to.be.revertedWith("Not the company");
      await expect(asStranger.withdrawOffer(1n)).to.be.revertedWith("Not the company");
    });

    it("rejects an accepted offer", async function () {
      const { asAthlete, asCompany } = await networkHelpers.loadFixture(pendingOfferFixture);
      await asAthlete.acceptOffer(1n);

      await expect(asCompany.withdrawOffer(1n)).to.be.revertedWith("Offer not pending");
    });

    it("cannot refund twice", async function () {
      const { asCompany } = await networkHelpers.loadFixture(pendingOfferFixture);
      await asCompany.withdrawOffer(1n);

      await expect(asCompany.withdrawOffer(1n)).to.be.revertedWith("Offer not pending");
    });
  });

  describe("view functions", function () {
    it("getOffer returns the whole offer", async function () {
      const { asStranger, athlete, company } = await networkHelpers.loadFixture(pendingOfferFixture);

      const offer = await asStranger.getOffer(1n);
      expect(offer.company).to.equal(company.address);
      expect(offer.athlete).to.equal(athlete.address);
      expect(offer.amount).to.equal(AMOUNT);
      expect(offer.status).to.equal(1n);
    });

    it("getOffer returns status None for an unknown id", async function () {
      const { asStranger } = await networkHelpers.loadFixture(pendingOfferFixture);

      expect((await asStranger.getOffer(99n)).status).to.equal(0n);
    });

    it("lists offer ids per athlete and per company", async function () {
      const { asCompany, asStranger, athlete, company, stranger } =
        await networkHelpers.loadFixture(pendingOfferFixture);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();
      await asCompany.createOffer(athlete.address, TERMS_HASH, expiresAt, licenceStart, licenceEnd, { value: AMOUNT });

      expect(await asStranger.getOffersByAthlete(athlete.address)).to.deep.equal([1n, 2n]);
      expect(await asStranger.getOffersByCompany(company.address)).to.deep.equal([1n, 2n]);
      expect(await asStranger.getOffersByAthlete(stranger.address)).to.deep.equal([]);
    });
  });

  describe("earned", function () {
    it("is zero for an offer that is not accepted", async function () {
      const { asStranger } = await networkHelpers.loadFixture(pendingOfferFixture);

      expect(await asStranger.earned(1n)).to.equal(0n);
    });

    it("is zero before the licence starts", async function () {
      const { asStranger } = await networkHelpers.loadFixture(acceptedOfferFixture);

      expect(await asStranger.earned(1n)).to.equal(0n);
    });

    it("grows linearly during the licence", async function () {
      const { asStranger, licenceStart } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await networkHelpers.time.increaseTo(licenceStart + 15 * DAY);

      expect(await asStranger.earned(1n)).to.equal(earnedAfter(15 * DAY));
    });

    it("is the full amount after the licence ends", async function () {
      const { asStranger, licenceEnd } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await networkHelpers.time.increaseTo(licenceEnd + 10 * DAY);

      expect(await asStranger.earned(1n)).to.equal(AMOUNT);
    });
  });

  describe("isLicenceActive", function () {
    it("is false while the offer is pending", async function () {
      const { asStranger, licenceStart } = await networkHelpers.loadFixture(pendingOfferFixture);
      await networkHelpers.time.increaseTo(licenceStart);

      expect(await asStranger.isLicenceActive(1n)).to.equal(false);
    });

    it("is true only between licence start and end", async function () {
      const { asStranger, licenceStart, licenceEnd } = await networkHelpers.loadFixture(acceptedOfferFixture);
      expect(await asStranger.isLicenceActive(1n)).to.equal(false);

      await networkHelpers.time.increaseTo(licenceStart);
      expect(await asStranger.isLicenceActive(1n)).to.equal(true);

      await networkHelpers.time.increaseTo(licenceEnd);
      expect(await asStranger.isLicenceActive(1n)).to.equal(false);
    });

    it("is false after the licence is revoked", async function () {
      const { asAthlete, asStranger, licenceStart } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await networkHelpers.time.increaseTo(licenceStart + DAY);
      await asAthlete.revokeLicence(1n);

      expect(await asStranger.isLicenceActive(1n)).to.equal(false);
    });
  });

  describe("claim", function () {
    it("pays out half the amount at 50 % of the licence and emits Claimed", async function () {
      const { asAthlete, athlete, address, licenceStart } = await networkHelpers.loadFixture(acceptedOfferFixture);
      const expected = earnedAfter(15 * DAY);
      expect(expected).to.equal(AMOUNT / 2n);
      await networkHelpers.time.setNextBlockTimestamp(licenceStart + 15 * DAY);

      const tx = asAthlete.claim(1n);
      await expect(tx).to.emit(asAthlete, "Claimed").withArgs(1n, athlete.address, expected);
      await expect(tx).to.changeEtherBalances(ethers, [athlete, address], [expected, -expected]);

      expect((await asAthlete.offers(1n)).claimed).to.equal(expected);
    });

    it("pays only the new part on a second claim, and the full amount in total", async function () {
      const { asAthlete, address, licenceStart, licenceEnd } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await networkHelpers.time.setNextBlockTimestamp(licenceStart + 15 * DAY);
      await asAthlete.claim(1n);
      await networkHelpers.time.increaseTo(licenceEnd + DAY);

      await expect(asAthlete.claim(1n))
        .to.emit(asAthlete, "Claimed")
        .withArgs(1n, anyValue, AMOUNT - earnedAfter(15 * DAY));

      expect((await asAthlete.offers(1n)).claimed).to.equal(AMOUNT);
      expect(await ethers.provider.getBalance(address)).to.equal(0n);
    });

    it("rejects a claim when nothing new has been earned", async function () {
      const { asAthlete, licenceEnd } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await expect(asAthlete.claim(1n)).to.be.revertedWith("Nothing to claim");

      await networkHelpers.time.increaseTo(licenceEnd);
      await asAthlete.claim(1n);
      await expect(asAthlete.claim(1n)).to.be.revertedWith("Nothing to claim");
    });

    it("rejects anyone but the offer's athlete", async function () {
      const { asCompany, licenceStart } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await networkHelpers.time.increaseTo(licenceStart + DAY);

      await expect(asCompany.claim(1n)).to.be.revertedWith("Not the athlete");
    });

    it("rejects an offer that was never accepted", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(pendingOfferFixture);

      await expect(asAthlete.claim(1n)).to.be.revertedWith("Offer not accepted");
    });
  });

  describe("revokeLicence", function () {
    it("revoked halfway: pays the athlete half and credits the other half to the company", async function () {
      const { asAthlete, athlete, company, address, licenceStart } =
        await networkHelpers.loadFixture(acceptedOfferFixture);
      const payout = earnedAfter(15 * DAY);
      expect(payout).to.equal(AMOUNT / 2n);
      const refund = AMOUNT - payout;
      await networkHelpers.time.setNextBlockTimestamp(licenceStart + 15 * DAY);

      const tx = asAthlete.revokeLicence(1n);
      await expect(tx).to.emit(asAthlete, "LicenceRevoked").withArgs(1n, athlete.address, payout, refund);
      await expect(tx).to.changeEtherBalances(ethers, [athlete, address], [payout, -payout]);

      const offer = await asAthlete.offers(1n);
      expect(offer.status).to.equal(5n);
      expect(offer.revokedAt).to.equal(BigInt(licenceStart + 15 * DAY));
      expect(offer.claimed).to.equal(payout);
      expect(await asAthlete.refunds(company.address)).to.equal(refund);
    });

    it("subtracts what the athlete already claimed", async function () {
      const { asAthlete, athlete, company, licenceStart } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await networkHelpers.time.setNextBlockTimestamp(licenceStart + 10 * DAY);
      await asAthlete.claim(1n);
      await networkHelpers.time.setNextBlockTimestamp(licenceStart + 20 * DAY);

      await expect(asAthlete.revokeLicence(1n))
        .to.emit(asAthlete, "LicenceRevoked")
        .withArgs(1n, athlete.address, earnedAfter(20 * DAY) - earnedAfter(10 * DAY), AMOUNT - earnedAfter(20 * DAY));

      expect(await asAthlete.refunds(company.address)).to.equal(AMOUNT - earnedAfter(20 * DAY));
    });

    it("refunds everything when revoked before the licence starts", async function () {
      const { asAthlete, athlete, company } = await networkHelpers.loadFixture(acceptedOfferFixture);

      await expect(asAthlete.revokeLicence(1n))
        .to.emit(asAthlete, "LicenceRevoked")
        .withArgs(1n, athlete.address, 0n, AMOUNT);

      expect(await asAthlete.refunds(company.address)).to.equal(AMOUNT);
    });

    it("stops earning at the revoke time", async function () {
      const { asAthlete, licenceStart } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await networkHelpers.time.setNextBlockTimestamp(licenceStart + 10 * DAY);
      await asAthlete.revokeLicence(1n);
      await networkHelpers.time.increaseTo(licenceStart + 25 * DAY);

      expect(await asAthlete.earned(1n)).to.equal(earnedAfter(10 * DAY));
      await expect(asAthlete.claim(1n)).to.be.revertedWith("Nothing to claim");
    });

    it("rejects a licence that has already ended", async function () {
      const { asAthlete, licenceEnd } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await networkHelpers.time.increaseTo(licenceEnd);

      await expect(asAthlete.revokeLicence(1n)).to.be.revertedWith("Licence already ended");
    });

    it("rejects anyone but the offer's athlete", async function () {
      const { asCompany } = await networkHelpers.loadFixture(acceptedOfferFixture);

      await expect(asCompany.revokeLicence(1n)).to.be.revertedWith("Not the athlete");
    });

    it("rejects an offer that is not accepted", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(pendingOfferFixture);

      await expect(asAthlete.revokeLicence(1n)).to.be.revertedWith("Offer not accepted");
    });

    it("cannot be revoked twice", async function () {
      const { asAthlete } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await asAthlete.revokeLicence(1n);

      await expect(asAthlete.revokeLicence(1n)).to.be.revertedWith("Offer not accepted");
    });
  });

  describe("withdrawRefund", function () {
    it("pays the company its refund and emits RefundWithdrawn", async function () {
      const { asAthlete, asCompany, company, address } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await asAthlete.revokeLicence(1n);

      const tx = asCompany.withdrawRefund();
      await expect(tx).to.emit(asCompany, "RefundWithdrawn").withArgs(company.address, AMOUNT);
      await expect(tx).to.changeEtherBalances(ethers, [company, address], [AMOUNT, -AMOUNT]);

      expect(await asCompany.refunds(company.address)).to.equal(0n);
    });

    it("rejects a withdrawal when there is nothing to withdraw", async function () {
      const { asAthlete, asCompany } = await networkHelpers.loadFixture(acceptedOfferFixture);
      await expect(asCompany.withdrawRefund()).to.be.revertedWith("Nothing to withdraw");

      await asAthlete.revokeLicence(1n);
      await asCompany.withdrawRefund();
      await expect(asCompany.withdrawRefund()).to.be.revertedWith("Nothing to withdraw");
    });
  });

  describe("reentrancy", function () {
    async function deployAttacker(endorseAIAddress: string) {
      return ethers.deployContract("ReentrantReceiver", [endorseAIAddress]);
    }

    it("blocks a malicious company from withdrawing the same offer twice", async function () {
      const { athlete, address } = await networkHelpers.loadFixture(athleteWithImagesFixture);
      const attacker = await deployAttacker(address);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();
      await attacker.createOffer(athlete.address, TERMS_HASH, expiresAt, licenceStart, licenceEnd, { value: AMOUNT });

      await expect(attacker.withdrawOffer()).to.changeEtherBalances(ethers, [attacker, address], [AMOUNT, -AMOUNT]);

      expect(await attacker.reentryAttempted()).to.equal(true);
      expect(await attacker.reentrySucceeded()).to.equal(false);
      expect(await ethers.provider.getBalance(address)).to.equal(0n);
    });

    it("blocks a malicious athlete from claiming twice in one transaction", async function () {
      const { asCompany, address } = await networkHelpers.loadFixture(deployFixture);
      const attacker = await deployAttacker(address);
      await attacker.register(PROFILE_HASH, IMAGES_HASH);
      const { expiresAt, licenceStart, licenceEnd } = await offerTimes();
      await asCompany.createOffer(await attacker.getAddress(), TERMS_HASH, expiresAt, licenceStart, licenceEnd, {
        value: AMOUNT,
      });
      await attacker.accept(1n);
      await networkHelpers.time.setNextBlockTimestamp(licenceStart + 15 * DAY);

      await expect(attacker.claim()).to.changeEtherBalances(ethers, [attacker, address], [AMOUNT / 2n, -(AMOUNT / 2n)]);

      expect(await attacker.reentryAttempted()).to.equal(true);
      expect(await attacker.reentrySucceeded()).to.equal(false);
      expect((await asCompany.offers(1n)).claimed).to.equal(AMOUNT / 2n);
    });
  });
});
