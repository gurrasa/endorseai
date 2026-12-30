"use client";

import { useEffect, useState } from "react";
import { Address } from "@scaffold-ui/components";
import { formatEther } from "viem";
import { notifyError, useSignedRequest } from "~~/hooks/endorseai/useSignedRequest";
import { useScaffoldReadContract, useScaffoldWriteContract, useTargetNetwork } from "~~/hooks/scaffold-eth";
import { STATUS, STATUS_LABELS, formatTimestamp, hashTerms, loadTermsText, nowInSeconds } from "~~/utils/endorseai";

type OfferCardProps = {
  id: bigint;
  role: "athlete" | "company";
};

const STATUS_BADGES = ["", "badge-warning", "badge-success", "badge-error", "badge-ghost", "badge-neutral"];

export const OfferCard = ({ id, role }: OfferCardProps) => {
  const { targetNetwork } = useTargetNetwork();
  const { data: offer } = useScaffoldReadContract({
    contractName: "EndorseAI",
    functionName: "getOffer",
    args: [id],
  });
  const { data: earned } = useScaffoldReadContract({
    contractName: "EndorseAI",
    functionName: "earned",
    args: [id],
  });
  const { data: licenceActive } = useScaffoldReadContract({
    contractName: "EndorseAI",
    functionName: "isLicenceActive",
    args: [id],
  });
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "EndorseAI" });

  const [termsText, setTermsText] = useState<string | null>(null);
  const [pastedTerms, setPastedTerms] = useState("");
  const [images, setImages] = useState<{ name: string; dataUrl: string }[]>([]);
  const [downloading, setDownloading] = useState(false);
  const { postJson } = useSignedRequest();

  const downloadImages = async () => {
    setDownloading(true);
    try {
      const result = await postJson<{ images: { name: string; dataUrl: string }[] }>(
        "/api/images/access",
        `access-images:${id}`,
        { offerId: id.toString() },
      );
      setImages(result.images);
    } catch (e) {
      setImages([]);
      notifyError(e);
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    if (offer) setTermsText(loadTermsText(offer.termsHash));
  }, [offer]);

  if (!offer) {
    return <div className="card bg-base-100 shadow p-6">Loading offer #{id.toString()}...</div>;
  }

  const status = offer.status;
  const now = nowInSeconds();
  const isExpired = BigInt(now) >= offer.expiresAt;
  const claimable = (earned ?? 0n) - offer.claimed;

  const send = async (functionName: "acceptOffer" | "rejectOffer" | "claim" | "revokeLicence" | "withdrawOffer") => {
    try {
      await writeContractAsync({ functionName, args: [id] });
    } catch (e) {
      console.error(e);
    }
  };

  const pastedMatches = pastedTerms.length > 0 && hashTerms(pastedTerms) === offer.termsHash;

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body gap-3">
        <div className="flex items-center justify-between">
          <h3 className="card-title">Offer #{id.toString()}</h3>
          <span className={`badge ${STATUS_BADGES[status]}`}>
            {status === STATUS.Pending && isExpired ? "Expired" : STATUS_LABELS[status]}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <div className="flex items-center gap-2">
            <span className="opacity-70">{role === "athlete" ? "Company:" : "Athlete:"}</span>
            <Address address={role === "athlete" ? offer.company : offer.athlete} chain={targetNetwork} size="sm" />
          </div>
          <div>
            <span className="opacity-70">Amount:</span> {formatEther(offer.amount)} ETH
          </div>
          <div>
            <span className="opacity-70">Licence:</span> {formatTimestamp(offer.licenceStart)} →{" "}
            {formatTimestamp(offer.licenceEnd)}
          </div>
          <div>
            <span className="opacity-70">Offer expires:</span> {formatTimestamp(offer.expiresAt)}
          </div>
          <div>
            <span className="opacity-70">Earned:</span> {formatEther(earned ?? 0n)} ETH
          </div>
          <div>
            <span className="opacity-70">Claimed:</span> {formatEther(offer.claimed)} ETH
          </div>
          <div>
            <span className="opacity-70">Licence active:</span> {licenceActive ? "Yes" : "No"}
          </div>
          {status === STATUS.Revoked && (
            <div>
              <span className="opacity-70">Revoked:</span> {formatTimestamp(offer.revokedAt)}
            </div>
          )}
        </div>

        <div className="text-xs break-all opacity-70">
          <div>Terms hash: {offer.termsHash}</div>
          <div>Images hash (snapshot): {offer.imagesHash}</div>
        </div>

        {termsText ? (
          <div className="bg-base-200 rounded-lg p-3 text-sm">
            <div className="font-semibold mb-1">Terms (matches the terms hash)</div>
            <pre className="whitespace-pre-wrap text-xs">{JSON.stringify(JSON.parse(termsText), null, 2)}</pre>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <textarea
              className="textarea textarea-bordered textarea-sm"
              placeholder="Paste the terms text from the company to check it against the terms hash"
              value={pastedTerms}
              onChange={e => setPastedTerms(e.target.value)}
            />
            {pastedTerms && (
              <span className={`text-sm ${pastedMatches ? "text-success" : "text-error"}`}>
                {pastedMatches ? "The terms match the hash on chain." : "The terms do NOT match the hash on chain."}
              </span>
            )}
          </div>
        )}

        <div className="card-actions justify-end">
          {role === "athlete" && status === STATUS.Pending && (
            <>
              <button
                className="btn btn-success btn-sm"
                disabled={isMining || isExpired}
                onClick={() => send("acceptOffer")}
              >
                Accept
              </button>
              <button className="btn btn-error btn-sm" disabled={isMining} onClick={() => send("rejectOffer")}>
                Reject
              </button>
            </>
          )}
          {role === "athlete" && (status === STATUS.Accepted || status === STATUS.Revoked) && (
            <button
              className="btn btn-primary btn-sm"
              disabled={isMining || claimable <= 0n}
              onClick={() => send("claim")}
            >
              Claim {formatEther(claimable > 0n ? claimable : 0n)} ETH
            </button>
          )}
          {role === "athlete" && status === STATUS.Accepted && BigInt(now) < offer.licenceEnd && (
            <button className="btn btn-warning btn-sm" disabled={isMining} onClick={() => send("revokeLicence")}>
              Revoke licence
            </button>
          )}
          {role === "company" && status === STATUS.Pending && (
            <button className="btn btn-warning btn-sm" disabled={isMining} onClick={() => send("withdrawOffer")}>
              Withdraw offer
            </button>
          )}
          {role === "company" && (status === STATUS.Accepted || status === STATUS.Revoked) && (
            <button className="btn btn-primary btn-sm" disabled={downloading} onClick={downloadImages}>
              {downloading ? <span className="loading loading-spinner loading-sm" /> : "Download images"}
            </button>
          )}
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {images.map(image => (
              <a key={image.name} href={image.dataUrl} download={image.name} className="flex flex-col gap-1 text-xs">
                <img src={image.dataUrl} alt={image.name} className="rounded-lg object-cover aspect-square" />
                <span className="truncate">{image.name}</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
