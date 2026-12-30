import { isHex } from "viem";
import { ApiError, errorResponse, readAthlete, saveProfile, verifySignedRequest } from "~~/services/endorseai/server";
import { hashProfile, profileText } from "~~/utils/endorseai";

export async function POST(request: Request) {
  try {
    const { address, timestamp, signature, name, sport, salt } = await request.json();
    const athlete = await verifySignedRequest("save-profile", address, timestamp, signature);

    if (typeof name !== "string" || typeof sport !== "string" || !name || !sport) {
      throw new ApiError("Name and sport are required", 400);
    }
    if (typeof salt !== "string" || !isHex(salt) || salt.length !== 66) throw new ApiError("Invalid salt", 400);

    const onChain = await readAthlete(athlete);
    if (!onChain.registered) throw new ApiError("Register on chain first", 403);
    if (hashProfile(salt, profileText(name, sport)) !== onChain.profileHash) {
      throw new ApiError("Profile does not match the profile hash on chain", 409);
    }

    await saveProfile(athlete, { name, sport, salt });
    return Response.json({ saved: true });
  } catch (error) {
    return errorResponse(error);
  }
}
