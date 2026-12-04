import type { RequestHandler } from "express";
import multer from "multer";
import { MAX_UPLOAD_BYTES, MediaUploadError, readUploadedImage } from "../media/media-service";
import { mediaUploadRateLimiter } from "../media/media-upload-rate-limit";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: MAX_UPLOAD_BYTES, fields: 6, fieldSize: 8_192, parts: 8 },
}).single("photo");

export const receiveApplication: RequestHandler = (request, response, next) => {
  if (!request.is("multipart/form-data")) { next(); return; }
  const key = mediaUploadRateLimiter.key(response.locals.userSession.subjectId, request.ip ?? "unknown");
  const rate = mediaUploadRateLimiter.consume(key);
  if (!rate.allowed) {
    response.set("Retry-After", String(rate.retryAfterSeconds)).status(429).json({ error: "Please try again later." });
    return;
  }
  upload(request, response, (error) => {
    if (!error) { next(); return; }
    const tooLarge = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE";
    response.status(tooLarge ? 413 : 400).json({ error: tooLarge ? "Choose a photo no larger than 5 MB." : "The application could not be read." });
  });
};

export async function prepareApplicationPhoto(input: Buffer) {
  try {
    const image = await readUploadedImage(input, 40_000_000);
    return await image.resize(512, 512, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
  } catch (error) {
    if (error instanceof MediaUploadError) throw error;
    throw new MediaUploadError("Choose a readable JPG, PNG or WebP photo.");
  }
}
