import {
  ApiError,
  errorResponse,
  loadImageVersion,
  readLicenceActive,
  readOffer,
  verifySignedRequest,
} from "~~/services/endorseai/server";

const MIME_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

export async function POST(request: Request) {
  try {
    const { address, timestamp, signature, offerId } = await request.json();
    if (typeof offerId !== "string" || !/^\d+$/.test(offerId)) throw new ApiError("Invalid offer id", 400);
    const company = await verifySignedRequest(`access-images:${offerId}`, address, timestamp, signature);

    const offer = await readOffer(BigInt(offerId));
    if (offer.company.toLowerCase() !== company.toLowerCase()) {
      throw new ApiError("Only the company of this offer can download the images", 403);
    }
    if (!(await readLicenceActive(BigInt(offerId)))) {
      throw new ApiError("Access denied: the licence is not active", 403);
    }

    const files = await loadImageVersion(offer.athlete, offer.imagesHash);
    const images = files.map(file => {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      const mime = MIME_TYPES[extension] ?? "application/octet-stream";
      return { name: file.name, dataUrl: `data:${mime};base64,${Buffer.from(file.bytes).toString("base64")}` };
    });

    return Response.json({ imagesHash: offer.imagesHash, images });
  } catch (error) {
    return errorResponse(error);
  }
}
