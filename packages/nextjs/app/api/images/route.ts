import {
  ApiError,
  errorResponse,
  readAthlete,
  saveImageVersion,
  verifySignedRequest,
} from "~~/services/endorseai/server";
import { hashImageBytes } from "~~/utils/endorseai";

const MAX_FILES = 10;
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const athlete = await verifySignedRequest(
      "upload-images",
      form.get("address"),
      form.get("timestamp"),
      form.get("signature"),
    );

    if (!(await readAthlete(athlete)).registered) throw new ApiError("Register on chain first", 403);

    const uploads = form.getAll("images").filter((value): value is File => value instanceof File);
    if (uploads.length === 0 || uploads.length > MAX_FILES) {
      throw new ApiError(`Upload between 1 and ${MAX_FILES} images`, 400);
    }
    if (uploads.some(file => !file.type.startsWith("image/") || file.size > MAX_FILE_SIZE)) {
      throw new ApiError("Only images up to 5 MB are allowed", 400);
    }

    const files = await Promise.all(
      uploads.map(async file => ({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })),
    );
    const imagesHash = hashImageBytes(files.map(file => file.bytes));
    await saveImageVersion(athlete, imagesHash, files);

    return Response.json({ imagesHash });
  } catch (error) {
    return errorResponse(error);
  }
}
