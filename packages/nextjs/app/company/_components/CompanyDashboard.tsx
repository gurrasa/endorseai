"use client";

import { useMemo, useState } from "react";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { Address, EtherInput } from "@scaffold-ui/components";
import { formatEther, parseEther, zeroHash } from "viem";
import { useAccount } from "wagmi";
import { AgreementHistory } from "~~/components/endorseai/AgreementHistory";
import styles from "~~/components/endorseai/Endorse.module.css";
import { OfferCard } from "~~/components/endorseai/OfferCard";
import { Poster } from "~~/components/endorseai/Poster";
import {
  useScaffoldEventHistory,
  useScaffoldReadContract,
  useScaffoldWriteContract,
  useTargetNetwork,
} from "~~/hooks/scaffold-eth";
import { hashTerms, nowInSeconds, saveTermsText, toUnixSeconds } from "~~/utils/endorseai";

const AthleteRow = ({ athlete, selected, onSelect }: { athlete: string; selected: boolean; onSelect: () => void }) => {
  const { targetNetwork } = useTargetNetwork();
  const { data } = useScaffoldReadContract({
    contractName: "EndorseAI",
    functionName: "athletes",
    args: [athlete],
  });
  const hasImages = data !== undefined && data[1] !== zeroHash;

  return (
    <tr className={selected ? "bg-base-300" : ""}>
      <td>
        <Address address={athlete} chain={targetNetwork} size="sm" />
      </td>
      <td>
        {hasImages ? <span className="badge badge-success">Images</span> : <span className="badge">No images</span>}
      </td>
      <td className="text-right">
        <button className="btn btn-sm" disabled={!hasImages} onClick={onSelect}>
          {selected ? "Selected" : "Select"}
        </button>
      </td>
    </tr>
  );
};

const OfferForm = ({ athlete }: { athlete?: string }) => {
  const [intendedUse, setIntendedUse] = useState("");
  const [channels, setChannels] = useState("");
  const [region, setRegion] = useState("");
  const [licenceStart, setLicenceStart] = useState("");
  const [licenceEnd, setLicenceEnd] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [amount, setAmount] = useState("");
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "EndorseAI" });

  const termsText = JSON.stringify({ intendedUse, channels, region, licenceStart, licenceEnd });
  const termsHash = hashTerms(termsText);

  const start = licenceStart ? toUnixSeconds(licenceStart) : 0;
  const end = licenceEnd ? toUnixSeconds(licenceEnd) : 0;
  const expiry = expiresAt ? toUnixSeconds(expiresAt) : 0;
  const now = nowInSeconds();
  const error = !athlete
    ? "Select an athlete in the list."
    : !intendedUse || !channels || !region
      ? "Fill in intended use, channels and region."
      : !start || !end || !expiry
        ? "Set the licence period and the offer expiry."
        : start < now
          ? "The licence cannot start in the past."
          : end <= start
            ? "The licence must end after it starts."
            : expiry <= now
              ? "The offer expiry must be in the future."
              : !amount || Number(amount) <= 0
                ? "Set a compensation above 0."
                : undefined;

  const submit = async () => {
    if (!athlete) return;
    try {
      await writeContractAsync({
        functionName: "createOffer",
        args: [athlete, termsHash, BigInt(expiry), BigInt(start), BigInt(end)],
        value: parseEther(amount),
      });
      saveTermsText(termsHash, termsText);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body gap-3">
        <h2 className="card-title">New offer</h2>
        <input
          className="input input-bordered"
          aria-label="Intended use"
          placeholder="Intended use, e.g. Instagram campaign for running shoes"
          value={intendedUse}
          onChange={e => setIntendedUse(e.target.value)}
        />
        <input
          className="input input-bordered"
          aria-label="Channels"
          placeholder="Channels, e.g. Instagram, website"
          value={channels}
          onChange={e => setChannels(e.target.value)}
        />
        <input
          className="input input-bordered"
          aria-label="Region"
          placeholder="Region, e.g. Nordics"
          value={region}
          onChange={e => setRegion(e.target.value)}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="form-control">
            <span className="label-text">Licence start</span>
            <input
              type="datetime-local"
              className="input input-bordered"
              value={licenceStart}
              onChange={e => setLicenceStart(e.target.value)}
            />
          </label>
          <label className="form-control">
            <span className="label-text">Licence end</span>
            <input
              type="datetime-local"
              className="input input-bordered"
              value={licenceEnd}
              onChange={e => setLicenceEnd(e.target.value)}
            />
          </label>
          <label className="form-control">
            <span className="label-text">Offer expires</span>
            <input
              type="datetime-local"
              className="input input-bordered"
              value={expiresAt}
              onChange={e => setExpiresAt(e.target.value)}
            />
          </label>
        </div>
        <label className="form-control">
          <span className="label-text">Compensation (held in escrow)</span>
          <EtherInput placeholder="Amount in ETH" onValueChange={({ valueInEth }) => setAmount(valueInEth)} />
        </label>

        <div className="text-xs break-all opacity-70">Terms hash: {termsHash}</div>
        {error && <div className="text-sm text-warning">{error}</div>}

        <button className="btn btn-primary" disabled={isMining || !!error} onClick={submit}>
          Send offer
        </button>
      </div>
    </div>
  );
};

export const CompanyDashboard = () => {
  const { address } = useAccount();
  const [selectedAthlete, setSelectedAthlete] = useState<string>();

  const { data: registrations, isLoading } = useScaffoldEventHistory({
    contractName: "EndorseAI",
    eventName: "AthleteRegistered",
    watch: true,
  });
  const { data: offerIds } = useScaffoldReadContract({
    contractName: "EndorseAI",
    functionName: "getOffersByCompany",
    args: [address],
  });
  const { data: refund } = useScaffoldReadContract({
    contractName: "EndorseAI",
    functionName: "refunds",
    args: [address],
  });
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "EndorseAI" });

  const athletes = useMemo(() => {
    const unique = new Set<string>();
    registrations?.forEach(event => {
      if (event.args.athlete) unique.add(event.args.athlete);
    });
    return [...unique].filter(athlete => athlete.toLowerCase() !== address?.toLowerCase());
  }, [registrations, address]);

  const { openConnectModal } = useConnectModal();
  return (
    <>
      <Poster
        variant="company"
        label="Company portal"
        title={["Brand", "deals"]}
        description="License an athlete’s likeness for AI-generated campaigns, with verifiable consent and payment in escrow."
      >
        {address ? (
          <a href="#athletes" className="btn btn-primary">
            Browse athletes ↓
          </a>
        ) : (
          <button className="btn btn-primary" disabled={!openConnectModal} onClick={openConnectModal}>
            Connect wallet ↗
          </button>
        )}
      </Poster>
      {!address ? (
        <ol className={styles.steps}>
          <li>
            <small>01 / Roster</small>
            <h2>Find an athlete</h2>Choose a registered athlete with images available for licensing.
          </li>
          <li>
            <small>02 / Terms</small>
            <h2>Define the AI campaign</h2>Specify how and where you’ll use the athlete’s likeness and for how long.
          </li>
          <li>
            <small>03 / Offer</small>
            <h2>Send your offer</h2>Fund the offer in escrow and follow the athlete’s response.
          </li>
        </ol>
      ) : (
        <div className={styles.content} id="athletes" key={address}>
          <small>01 / Roster</small>
          <div className="card bg-base-100 shadow">
            <div className="card-body">
              <h2 className="card-title">Registered athletes</h2>
              {isLoading ? (
                <p>Loading athletes...</p>
              ) : athletes.length === 0 ? (
                <p className="opacity-70">No athletes registered yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table">
                    <tbody>
                      {athletes.map(athlete => (
                        <AthleteRow
                          key={athlete}
                          athlete={athlete}
                          selected={athlete === selectedAthlete}
                          onSelect={() => setSelectedAthlete(athlete)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <small>02 / Campaign</small>
          <OfferForm athlete={selectedAthlete} />

          {refund !== undefined && refund > 0n && (
            <div className="alert">
              <span>You have {formatEther(refund)} ETH in refunds from revoked licences.</span>
              <button
                className="btn btn-sm btn-primary"
                disabled={isMining}
                onClick={() => writeContractAsync({ functionName: "withdrawRefund" }).catch(console.error)}
              >
                Withdraw
              </button>
            </div>
          )}

          <small>03 / Rights</small>
          <h2 className="text-3xl font-bold">My offers</h2>
          {!offerIds || offerIds.length === 0 ? (
            <p className="opacity-70">No offers yet.</p>
          ) : (
            [...offerIds].reverse().map(id => <OfferCard key={id.toString()} id={id} role="company" />)
          )}

          <AgreementHistory offerIds={offerIds} />
        </div>
      )}
    </>
  );
};
