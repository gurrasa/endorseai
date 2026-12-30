"use client";

import { useState } from "react";
import { zeroHash } from "viem";
import { useAccount } from "wagmi";
import { AgreementHistory } from "~~/components/endorseai/AgreementHistory";
import { OfferCard } from "~~/components/endorseai/OfferCard";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { hashImages, hashProfile, randomSalt } from "~~/utils/endorseai";
import { notification } from "~~/utils/scaffold-eth";

const ProfileForm = ({ registered }: { registered: boolean }) => {
  const [name, setName] = useState("");
  const [sport, setSport] = useState("");
  const [savedSalt, setSavedSalt] = useState<string>();
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "EndorseAI" });

  const submit = async () => {
    const salt = randomSalt();
    const profileHash = hashProfile(salt, JSON.stringify({ name, sport }));
    try {
      await writeContractAsync({
        functionName: registered ? "updateProfileHash" : "registerAthlete",
        args: [profileHash],
      });
      setSavedSalt(salt);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body gap-3">
        <h2 className="card-title">{registered ? "Update profile" : "Register as athlete"}</h2>
        <p className="text-sm opacity-70">
          Only a salted hash of your profile is stored on chain. Your name and sport never leave this page.
        </p>
        <input
          className="input input-bordered"
          placeholder="Name"
          value={name}
          onChange={e => setName(e.target.value)}
        />
        <input
          className="input input-bordered"
          placeholder="Sport"
          value={sport}
          onChange={e => setSport(e.target.value)}
        />
        <button className="btn btn-primary" disabled={isMining || !name || !sport} onClick={submit}>
          {registered ? "Update profile hash" : "Register"}
        </button>
        {savedSalt && (
          <div className="alert alert-info text-xs break-all">
            Save your salt, it is needed to prove the profile later: {savedSalt}
          </div>
        )}
      </div>
    </div>
  );
};

const ImagesForm = () => {
  const [files, setFiles] = useState<File[]>([]);
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "EndorseAI" });

  const submit = async () => {
    const imagesHash = await hashImages(files);
    try {
      await writeContractAsync({ functionName: "setImagesHash", args: [imagesHash] });
      notification.success(`Images hash published for ${files.length} image(s)`);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body gap-3">
        <h2 className="card-title">Images</h2>
        <p className="text-sm opacity-70">
          The images are hashed in the browser. Only the hash is published, and every new offer stores a snapshot of it.
        </p>
        <input
          type="file"
          accept="image/*"
          multiple
          className="file-input file-input-bordered"
          onChange={e => setFiles(Array.from(e.target.files ?? []))}
        />
        <button className="btn btn-primary" disabled={isMining || files.length === 0} onClick={submit}>
          Publish images hash
        </button>
      </div>
    </div>
  );
};

export const AthleteDashboard = () => {
  const { address } = useAccount();
  const { data: athlete } = useScaffoldReadContract({
    contractName: "EndorseAI",
    functionName: "athletes",
    args: [address],
  });
  const { data: offerIds } = useScaffoldReadContract({
    contractName: "EndorseAI",
    functionName: "getOffersByAthlete",
    args: [address],
  });

  if (!address) {
    return <div className="text-center mt-10 text-lg">Connect your wallet to continue.</div>;
  }

  const [profileHash, imagesHash, registered] = athlete ?? [zeroHash, zeroHash, false];

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full px-4 py-8">
      <h1 className="text-3xl font-bold">Athlete</h1>

      {registered && (
        <div className="card bg-base-100 shadow">
          <div className="card-body text-sm break-all gap-1">
            <div>
              <span className="opacity-70">Profile hash:</span> {profileHash}
            </div>
            <div>
              <span className="opacity-70">Images hash:</span>{" "}
              {imagesHash === zeroHash ? "No images published yet" : imagesHash}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ProfileForm registered={registered} />
        {registered && <ImagesForm />}
      </div>

      <h2 className="text-2xl font-bold">My offers</h2>
      {!offerIds || offerIds.length === 0 ? (
        <p className="opacity-70">No offers yet.</p>
      ) : (
        [...offerIds].reverse().map(id => <OfferCard key={id.toString()} id={id} role="athlete" />)
      )}

      <AgreementHistory offerIds={offerIds} />
    </div>
  );
};
