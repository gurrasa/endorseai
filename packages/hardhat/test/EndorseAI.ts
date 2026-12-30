import { expect } from "chai";
import { network } from "hardhat";
import type { Abi_EndorseAI } from "../generated/abis/EndorseAI.js";
import { loadAndExecuteDeploymentsFromFiles } from "../rocketh/environment.js";

const { provider, networkHelpers, ethers } = await network.create();

const PROFILE_HASH = ethers.keccak256(ethers.toUtf8Bytes("salt-1:profile-v1"));
const NEW_PROFILE_HASH = ethers.keccak256(ethers.toUtf8Bytes("salt-1:profile-v2"));
const IMAGES_HASH = ethers.keccak256(ethers.toUtf8Bytes("images-v1"));

async function deployFixture() {
  const env = await loadAndExecuteDeploymentsFromFiles({ provider });
  const { address, abi } = env.get<Abi_EndorseAI>("EndorseAI");
  const [, athlete, stranger] = await ethers.getSigners();
  const asAthlete = await ethers.getContractAt(abi, address, athlete);
  const asStranger = await ethers.getContractAt(abi, address, stranger);
  return { asAthlete, asStranger, athlete };
}

async function registeredFixture() {
  const fixture = await deployFixture();
  await fixture.asAthlete.registerAthlete(PROFILE_HASH);
  return fixture;
}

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
});
