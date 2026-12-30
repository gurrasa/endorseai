import { concat, keccak256, toBytes } from "viem";

export const STATUS_LABELS = ["None", "Pending", "Accepted", "Rejected", "Withdrawn", "Revoked"] as const;

export const STATUS = {
  None: 0,
  Pending: 1,
  Accepted: 2,
  Rejected: 3,
  Withdrawn: 4,
  Revoked: 5,
} as const;

export const toUnixSeconds = (dateTimeLocal: string) => Math.floor(new Date(dateTimeLocal).getTime() / 1000);

export const nowInSeconds = () => Math.floor(Date.now() / 1000);

export const formatTimestamp = (seconds: bigint) =>
  seconds === 0n ? "-" : new Date(Number(seconds) * 1000).toLocaleString("sv-SE");

export const randomSalt = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return keccak256(bytes);
};

export const hashProfile = (salt: string, profileText: string) => keccak256(toBytes(`${salt}:${profileText}`));

export const hashTerms = (termsText: string) => keccak256(toBytes(termsText));

export const hashImages = async (files: File[]) => {
  const fileHashes = await Promise.all(files.map(async file => keccak256(new Uint8Array(await file.arrayBuffer()))));
  return keccak256(concat([...fileHashes].sort()));
};

const termsStorageKey = (termsHash: string) => `endorseai:terms:${termsHash.toLowerCase()}`;

export const saveTermsText = (termsHash: string, termsText: string) =>
  localStorage.setItem(termsStorageKey(termsHash), termsText);

export const loadTermsText = (termsHash: string) => localStorage.getItem(termsStorageKey(termsHash));
