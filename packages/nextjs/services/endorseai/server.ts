import { mkdir, readFile, readdir, rm, writeFile } from "fs/promises";
import path from "path";
import { type Address, type Hex, createPublicClient, http, isAddress, isHex, verifyMessage } from "viem";
import { hardhat, sepolia } from "viem/chains";
import deployedContracts from "~~/contracts/deployedContracts";
import scaffoldConfig from "~~/scaffold.config";
import {
  AUTH_MAX_AGE_SECONDS,
  type AuthAction,
  buildAuthMessage,
  hashImageBytes,
  nowInSeconds,
} from "~~/utils/endorseai";
import type { GenericContractsDeclaration } from "~~/utils/scaffold-eth/contract";

const chain = process.env.NEXT_PUBLIC_USE_LOCAL_CHAIN === "true" ? hardhat : sepolia;
const rpcOverrides: Record<number, string | undefined> = scaffoldConfig.rpcOverrides ?? {};
const deployedAddress = (deployedContracts as GenericContractsDeclaration)[chain.id]?.EndorseAI?.address;
if (!deployedAddress) throw new Error(`EndorseAI is not deployed on chain ${chain.id}. Run yarn deploy first.`);

const contract = { address: deployedAddress, abi: deployedContracts[sepolia.id].EndorseAI.abi };

export const publicClient = createPublicClient({
  chain,
  transport: http(rpcOverrides[chain.id]),
});

export const readAthlete = async (athlete: Address) => {
  const [profileHash, imagesHash, registered] = await publicClient.readContract({
    address: contract.address,
    abi: contract.abi,
    functionName: "athletes",
    args: [athlete],
  });
  return { profileHash, imagesHash, registered };
};

export const readOffer = (id: bigint) =>
  publicClient.readContract({ address: contract.address, abi: contract.abi, functionName: "getOffer", args: [id] });

export const readLicenceActive = (id: bigint) =>
  publicClient.readContract({
    address: contract.address,
    abi: contract.abi,
    functionName: "isLicenceActive",
    args: [id],
  });

export const readOfferIdsByAthlete = (athlete: Address) =>
  publicClient.readContract({
    address: contract.address,
    abi: contract.abi,
    functionName: "getOffersByAthlete",
    args: [athlete],
  });

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export const errorResponse = (error: unknown) => {
  if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
  console.error(error);
  return Response.json({ error: "Internal server error" }, { status: 500 });
};

export const verifySignedRequest = async (
  action: AuthAction,
  address: unknown,
  timestamp: unknown,
  signature: unknown,
) => {
  if (typeof address !== "string" || !isAddress(address)) throw new ApiError("Invalid address", 400);
  if (typeof signature !== "string" || !isHex(signature)) throw new ApiError("Invalid signature", 400);
  const time = Number(timestamp);
  if (!Number.isInteger(time) || Math.abs(nowInSeconds() - time) > AUTH_MAX_AGE_SECONDS) {
    throw new ApiError("Signature expired, please try again", 401);
  }

  const valid = await verifyMessage({
    address,
    message: buildAuthMessage(action, address, time),
    signature: signature as Hex,
  });
  if (!valid) throw new ApiError("Signature does not match the wallet", 401);

  return address as Address;
};

const DATA_DIR = path.join(process.cwd(), ".data");
const PROFILES_FILE = path.join(DATA_DIR, "profiles.json");
const athleteImagesDir = (athlete: Address) => path.join(DATA_DIR, "images", athlete.toLowerCase());
const imageVersionDir = (athlete: Address, imagesHash: Hex) => path.join(athleteImagesDir(athlete), imagesHash);

type StoredProfile = { name: string; sport: string; salt: Hex; updatedAt: string };

const readProfiles = async (): Promise<Record<string, StoredProfile>> => {
  try {
    return JSON.parse(await readFile(PROFILES_FILE, "utf8"));
  } catch {
    return {};
  }
};

const writeProfiles = async (profiles: Record<string, StoredProfile>) => {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(PROFILES_FILE, JSON.stringify(profiles, null, 2));
};

export const saveProfile = async (athlete: Address, profile: Omit<StoredProfile, "updatedAt">) => {
  const profiles = await readProfiles();
  profiles[athlete.toLowerCase()] = { ...profile, updatedAt: new Date().toISOString() };
  await writeProfiles(profiles);
};

export const deleteProfile = async (athlete: Address) => {
  const profiles = await readProfiles();
  const existed = athlete.toLowerCase() in profiles;
  delete profiles[athlete.toLowerCase()];
  await writeProfiles(profiles);
  return existed;
};

export const saveImageVersion = async (
  athlete: Address,
  imagesHash: Hex,
  files: { name: string; bytes: Uint8Array }[],
) => {
  const dir = imageVersionDir(athlete, imagesHash);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await Promise.all(
    files.map((file, index) =>
      writeFile(path.join(dir, `${index}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`), file.bytes),
    ),
  );
};

export const loadImageVersion = async (athlete: Address, imagesHash: Hex) => {
  const dir = imageVersionDir(athlete, imagesHash);
  let names: string[];
  try {
    names = (await readdir(dir)).sort();
  } catch {
    throw new ApiError("The images for this offer are no longer stored", 404);
  }
  const files = await Promise.all(
    names.map(async name => ({ name, bytes: new Uint8Array(await readFile(path.join(dir, name))) })),
  );
  if (hashImageBytes(files.map(file => file.bytes)) !== imagesHash) {
    throw new ApiError("Stored images do not match the hash in the offer", 409);
  }
  return files;
};

export const listImageVersions = async (athlete: Address) => {
  try {
    return (await readdir(athleteImagesDir(athlete))) as Hex[];
  } catch {
    return [];
  }
};

export const deleteImageVersion = (athlete: Address, imagesHash: Hex) =>
  rm(imageVersionDir(athlete, imagesHash), { recursive: true, force: true });
