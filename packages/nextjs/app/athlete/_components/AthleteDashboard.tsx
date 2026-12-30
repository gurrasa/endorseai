"use client";

import { useState } from "react";
import { type Hex, zeroHash } from "viem";
import { useAccount } from "wagmi";
import { AgreementHistory } from "~~/components/endorseai/AgreementHistory";
import { OfferCard } from "~~/components/endorseai/OfferCard";
import { notifyError, useSignedRequest } from "~~/hooks/endorseai/useSignedRequest";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { hashImages, hashProfile, profileText, randomSalt } from "~~/utils/endorseai";
import { notification } from "~~/utils/scaffold-eth";

const ProfileForm = ({ registered }: { registered: boolean }) => {
  const [name, setName] = useState("");
  const [sport, setSport] = useState("");
  const [busy, setBusy] = useState(false);
  const { writeContractAsync } = useScaffoldWriteContract({ contractName: "EndorseAI" });
  const { postJson } = useSignedRequest();

  const submit = async () => {
    setBusy(true);
    const salt = randomSalt();
    try {
      await writeContractAsync({
        functionName: registered ? "updateProfileHash" : "registerAthlete",
        args: [hashProfile(salt, profileText(name, sport))],
      });
      await postJson("/api/profile", "save-profile", { name, sport, salt });
      notification.success("Profile saved off chain, only its hash is on chain");
      setName("");
      setSport("");
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body gap-3">
        <h2 className="card-title">{registered ? "Update profile" : "Register as athlete"}</h2>
        <p className="text-sm opacity-70">
          Your profile and its salt are stored off chain on the EndorseAI server. Only the salted hash goes on chain.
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
        <button className="btn btn-primary" disabled={busy || !name || !sport} onClick={submit}>
          {busy ? <span className="loading loading-spinner loading-sm" /> : registered ? "Update profile" : "Register"}
        </button>
      </div>
    </div>
  );
};

const ImagesForm = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const { writeContractAsync } = useScaffoldWriteContract({ contractName: "EndorseAI" });
  const { postForm } = useSignedRequest();

  const submit = async () => {
    setBusy(true);
    try {
      const form = new FormData();
      files.forEach(file => form.append("images", file));
      const { imagesHash } = await postForm<{ imagesHash: Hex }>("/api/images", "upload-images", form);
      if (imagesHash !== (await hashImages(files))) throw new Error("The server hash does not match the local hash");
      await writeContractAsync({ functionName: "setImagesHash", args: [imagesHash] });
      notification.success(`${files.length} image(s) uploaded and hash published`);
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body gap-3">
        <h2 className="card-title">Images</h2>
        <p className="text-sm opacity-70">
          The images are stored privately as a new version. Only their hash is published, and every new offer stores a
          snapshot of it.
        </p>
        <input
          type="file"
          accept="image/*"
          multiple
          className="file-input file-input-bordered"
          onChange={e => setFiles(Array.from(e.target.files ?? []))}
        />
        <button className="btn btn-primary" disabled={busy || files.length === 0} onClick={submit}>
          {busy ? <span className="loading loading-spinner loading-sm" /> : "Upload images"}
        </button>
      </div>
    </div>
  );
};

const DeleteProfile = () => {
  const [busy, setBusy] = useState(false);
  const { postJson } = useSignedRequest();

  const submit = async () => {
    if (!confirm("Delete your profile, your salt and all images that are not used by an active licence?")) return;
    setBusy(true);
    try {
      const result = await postJson<{ imageVersionsDeleted: number; imageVersionsKept: number }>(
        "/api/profile/delete",
        "delete-profile",
      );
      notification.success(
        `Profile deleted. ${result.imageVersionsDeleted} image version(s) deleted, ${result.imageVersionsKept} kept for active licences.`,
      );
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body gap-3">
        <h2 className="card-title">Delete profile</h2>
        <p className="text-sm opacity-70">
          Removes your profile and salt from the server, and every image version that no active licence uses. The hash
          on chain stays, but without the salt it cannot be linked to you.
        </p>
        <button className="btn btn-error btn-outline" disabled={busy} onClick={submit}>
          {busy ? <span className="loading loading-spinner loading-sm" /> : "Delete my profile"}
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

      {registered && <DeleteProfile />}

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
