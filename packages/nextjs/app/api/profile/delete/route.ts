import {
  deleteImageVersion,
  deleteProfile,
  errorResponse,
  listImageVersions,
  readOffer,
  readOfferIdsByAthlete,
  verifySignedRequest,
} from "~~/services/endorseai/server";
import { STATUS, nowInSeconds } from "~~/utils/endorseai";

export async function POST(request: Request) {
  try {
    const { address, timestamp, signature } = await request.json();
    const athlete = await verifySignedRequest("delete-profile", address, timestamp, signature);

    const profileDeleted = await deleteProfile(athlete);

    const now = BigInt(nowInSeconds());
    const offers = await Promise.all((await readOfferIdsByAthlete(athlete)).map(id => readOffer(id)));
    const inUse = new Set(
      offers
        .filter(offer => offer.status === STATUS.Accepted && offer.licenceEnd > now)
        .map(offer => offer.imagesHash.toLowerCase()),
    );

    const versions = await listImageVersions(athlete);
    const removed = versions.filter(version => !inUse.has(version.toLowerCase()));
    await Promise.all(removed.map(version => deleteImageVersion(athlete, version)));

    return Response.json({
      profileDeleted,
      imageVersionsDeleted: removed.length,
      imageVersionsKept: versions.length - removed.length,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
