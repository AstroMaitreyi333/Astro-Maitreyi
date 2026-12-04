import { Router, type RequestHandler, type Response } from "express";
import { db } from "../src/prisma/db";
import { panchangDate, panchangFields } from "../src/owner/panchang";
import { randomUUID } from "node:crypto";
import multer from "multer";
import { z } from "zod";
import { requireOwner } from "../src/auth/require-owner";
import {
  clearSessionCookieOptions,
  sessionConfigs,
  sessionManager,
  type SessionManager,
} from "../src/auth/session";
import { emptyObjectSchema, parseOrRespond, parseOrRespondWithIssue } from "../src/http/validation";
import { logRouteError } from "../src/http/route-error-log";
import {
  activeSchema,
  astrologerIdSchema,
  createAstrologerSchema,
  listedSchema,
  resetPasswordSchema,
  settingsSchema,
  updateAstrologerSchema,
} from "../src/owner/owner-schemas";
import {
  OwnerConflictError,
  OwnerNotFoundError,
  ownerService,
  OwnerStateError,
  type OwnerService,
} from "../src/owner/owner-service";
import { blogService, BlogMediaValidationError, BlogNotFoundError, type BlogService } from "../src/blog/blog-service";
import { blogWriteSchema } from "../src/blog/blog-schemas";
import { getMediaService, readUploadedImage, MAX_UPLOAD_BYTES, MediaUploadError, type MediaService } from "../src/media/media-service";
import { mediaUploadRateLimiter, type MediaUploadRateLimiter } from "../src/media/media-upload-rate-limit";
import { reviewService, type ReviewService } from "../src/review/review-service";
import {
  indirectBookingService,
  IndirectBookingNotFoundError,
  IndirectBookingSlotUnavailableError,
  type IndirectBookingService,
} from "../src/indirect-booking/indirect-booking-service";
import {
  createIndirectBookingSchema,
  indirectBookingIdSchema,
} from "../src/indirect-booking/indirect-booking-schemas";

type OwnerRouterDependencies = {
  owners: OwnerService;
  blogs?: BlogService;
  media?: MediaService;
  indirectBookings?: IndirectBookingService;
  reviews?: ReviewService;
  uploadRateLimiter?: MediaUploadRateLimiter;
  sessions: SessionManager;
};

const ownerBlogParamsSchema = z.object({
  astrologerId: z.uuid(),
  blogId: z.uuid(),
}).strict();
const imageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 6, fieldSize: 8192 } }).single("image");

function receiveImage(request: Parameters<typeof imageUpload>[0], response: Parameters<typeof imageUpload>[1], next: Parameters<typeof imageUpload>[2]) {
  imageUpload(request, response, (error) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      response.status(413).json({ error: "Choose an image smaller than 5 MB." });
      return;
    }
    if (error) {
      response.status(400).json({ error: "The image could not be read." });
      return;
    }
    next();
  });
}

function respondWithOwnerError(error: unknown, response: Response) {
  if (error instanceof OwnerNotFoundError) {
    response.status(404).json({ error: error.message });
    return;
  }

  if (error instanceof OwnerConflictError || error instanceof OwnerStateError) {
    response.status(409).json({ error: error.message });
    return;
  }

  logRouteError("owner.route", error);
  response.status(503).json({ error: "The service is unavailable. Please try again." });
}

export function createOwnerRouter({
  owners,
  blogs = blogService,
  media,
  reviews = reviewService,
  indirectBookings = indirectBookingService,
  uploadRateLimiter = mediaUploadRateLimiter,
  sessions,
}: OwnerRouterDependencies) {
  const router = Router();

  router.use(requireOwner(sessions, owners));

  const limitMediaUpload: RequestHandler = (request, response, next) => {
    const rate = uploadRateLimiter.consume(
      uploadRateLimiter.key(response.locals.ownerSession.subjectId, request.ip ?? request.socket.remoteAddress ?? "unknown"),
    );
    if (!rate.allowed) {
      response.set("Retry-After", String(rate.retryAfterSeconds));
      response.status(429).json({ error: "Please wait before uploading another image." });
      return;
    }
    next();
  };

  router.get("/session", (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    response.json({ authenticated: true });
  });

  router.post("/logout", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;

    try {
      await sessions.destroy("owner", request.headers.cookie);
      response.clearCookie(
        sessionConfigs.owner.cookieName,
        clearSessionCookieOptions("owner"),
      );
      response.status(204).end();
    } catch (error) {
      logRouteError("owner.logout", error);
      response.status(503).json({ error: "The service is unavailable. Please try again." });
    }
  });

  router.get("/astrologers", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;

    try {
      response.json({ astrologers: await owners.listAstrologers() });
    } catch (error) {
      respondWithOwnerError(error, response);
    }
  });

  router.post("/astrologers", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const body = parseOrRespond(createAstrologerSchema, request.body, response);
    if (!body) return;

    try {
      response.status(201).json({ astrologer: await owners.createAstrologer(body) });
    } catch (error) {
      respondWithOwnerError(error, response);
    }
  });

  router.get("/astrologers/:id", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;

    try {
      response.json({ astrologer: await owners.getAstrologer(params.id) });
    } catch (error) {
      respondWithOwnerError(error, response);
    }
  });

  router.delete("/astrologers/:id/photo", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      await (media ?? getMediaService()).removeProfileAsOwner(params.id);
      response.status(204).end();
    } catch (error) {
      if (error instanceof MediaUploadError) response.status(error.status).json({ error: error.message });
      else respondWithOwnerError(error, response);
    }
  });

  router.post("/astrologers/:id/photo", limitMediaUpload, receiveImage, async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    if (!request.file) {
      response.status(400).json({ error: "Choose an image to upload." });
      return;
    }
    try {
      response.status(201).json({ asset: await (media ?? getMediaService()).uploadProfile(params.id, request.file.buffer) });
    } catch (error) {
      if (error instanceof MediaUploadError) response.status(error.status).json({ error: error.message });
      else respondWithOwnerError(error, response);
    }
  });

  router.patch("/astrologers/:id", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    const body = parseOrRespond(updateAstrologerSchema, request.body, response);
    if (!params || !body) return;

    try {
      response.json({ astrologer: await owners.updateAstrologer(params.id, body) });
    } catch (error) {
      respondWithOwnerError(error, response);
    }
  });

  router.patch("/astrologers/:id/listing", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    const body = parseOrRespond(listedSchema, request.body, response);
    if (!params || !body) return;

    try {
      response.json({
        astrologer: await owners.setAstrologerListed(params.id, body.isListed),
      });
    } catch (error) {
      respondWithOwnerError(error, response);
    }
  });

  router.patch("/astrologers/:id/active", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    const body = parseOrRespond(activeSchema, request.body, response);
    if (!params || !body) return;

    try {
      response.json({
        astrologer: await owners.setAstrologerActive(params.id, body.isActive),
      });
    } catch (error) {
      respondWithOwnerError(error, response);
    }
  });

  router.post("/astrologers/:id/reset-password", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    const body = parseOrRespond(resetPasswordSchema, request.body, response);
    if (!params || !body) return;

    try {
      await owners.resetAstrologerPassword(params.id, body.temporaryPassword);
      response.json({ ok: true });
    } catch (error) {
      respondWithOwnerError(error, response);
    }
  });

  router.delete("/astrologers/:id", async (request, response) => {
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    if (!params || !parseOrRespond(emptyObjectSchema, request.query, response) ||
        !parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      await owners.deleteAstrologer(params.id);
      response.sendStatus(204);
    } catch (error) { respondWithOwnerError(error, response); }
  });

  router.delete("/applications/:id", async (request, response) => {
    const params = parseOrRespond(z.object({ id: z.uuid() }).strict(), request.params, response);
    if (!params || !parseOrRespond(emptyObjectSchema, request.query, response) ||
        !parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const [deleted] = await db.transaction(tx => tx.query(tx.sql.public.AstrologerApplication.delete()
        .where((row, f) => f.eq(row.id, params.id)).returning("id").build()));
      if (!deleted) { response.status(404).json({ error: "Application not found." }); return; }
      response.sendStatus(204);
    } catch (error) { respondWithOwnerError(error, response); }
  });

  router.put("/panchang/:date", async (request, response) => {
    const params = parseOrRespond(panchangDate, request.params, response);
    if (!params || !parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const body = parseOrRespond(panchangFields, request.body, response);
    if (!body) return;
    try {
      const date = Temporal.PlainDate.from(params.date);
      await db.orm.public.PanchangEntry.select("date").upsert({ create: { date, ...body }, update: body });
      response.sendStatus(204);
    } catch (error) { respondWithOwnerError(error, response); }
  });

  router.get("/site-notices", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const notices = await db.orm.public.SiteNotice.select("id", "title", "message", "enabled", "revision", "hasImage").where({ id: "offer" }).all();
      response.set("Cache-Control", "no-store").json({ notices });
    } catch (error) { respondWithOwnerError(error, response); }
  });

  const noticeParams = z.object({ id: z.literal("offer") }).strict();
  const flag = z.union([z.boolean(), z.enum(["true", "false"]).transform(value => value === "true")]);
  const noticeBody = z.object({
    title: z.string().trim().max(80), message: z.string().trim().max(600),
    enabled: flag, removeImage: flag.optional(),
  }).strict();

  router.get("/site-notices/offer/image", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response) || !parseOrRespond(emptyObjectSchema, request.query, response) ||
        !parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const row = await db.orm.public.SiteNotice.select("image").first({ id: "offer" });
      response.set("Cache-Control", "private, no-store");
      if (!row?.image) { response.sendStatus(404); return; }
      response.type("image/webp").send(Buffer.from(row.image));
    } catch (error) { respondWithOwnerError(error, response); }
  });

  router.put("/site-notices/:id", limitMediaUpload, receiveImage, async (request, response) => {
    const params = parseOrRespond(noticeParams, request.params, response);
    if (!params || !parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const input = parseOrRespond(noticeBody, request.body, response);
    if (!input) return;
    try {
      const { removeImage, ...text } = input;
      let image: Uint8Array | null = null;
      if (request.file) {
        try {
          const decoded = await readUploadedImage(request.file.buffer, 40_000_000);
          image = await decoded.resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
        } catch (error) {
          if (error instanceof MediaUploadError) throw error;
          throw new MediaUploadError("Choose a readable JPG, PNG or WebP image.");
        }
      } else if (!removeImage) {
        const saved = await db.orm.public.SiteNotice.select("image").first({ id: "offer" });
        image = saved?.image ?? null;
      }
      if (!image && !text.title && !text.message) {
        response.status(400).json({ error: "Add text or an image before saving." }); return;
      }
      const fields = { ...text, image, hasImage: Boolean(image), revision: randomUUID() };
      const notice = await db.orm.public.SiteNotice.select("id", "title", "message", "enabled", "revision", "hasImage")
        .upsert({ create: { id: "offer", ...fields }, update: fields });
      response.json({ notice });
    } catch (error) {
      if (error instanceof MediaUploadError) response.status(error.status).json({ error: error.message });
      else respondWithOwnerError(error, response);
    }
  });

  router.get("/settings", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;

    try {
      response.json({ settings: await owners.getSettings() });
    } catch (error) {
      respondWithOwnerError(error, response);
    }
  });

  router.put("/settings", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const body = parseOrRespond(settingsSchema, request.body, response);
    if (!body) return;

    try {
      response.json({ settings: await owners.updateSettings(body) });
    } catch (error) {
      respondWithOwnerError(error, response);
    }
  });

  router.get("/applications", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const applications = await db.orm.public.AstrologerApplication.select("id", "name", "email", "phone", "experienceYears", "languages", "specialities", "introduction", "hasPhoto")
        .orderBy((row) => row.createdAt.desc()).all();
      response.set("Cache-Control", "no-store").json({ applications });
    } catch (error) { respondWithOwnerError(error, response); }
  });

  router.get("/applications/:id/photo", async (request, response) => {
    const params = parseOrRespond(z.object({ id: z.uuid() }).strict(), request.params, response);
    if (!params || !parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const application = await db.orm.public.AstrologerApplication.select("photo").first({ id: params.id });
      response.set("Cache-Control", "private, no-store");
      if (!application?.photo) { response.sendStatus(404); return; }
      response.type("image/webp").send(Buffer.from(application.photo));
    } catch (error) { respondWithOwnerError(error, response); }
  });

  router.get("/schedule", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    const query = parseOrRespond(z.object({ date: z.iso.date() }).strict(), request.query, response);
    if (!query || !parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const midnight = Temporal.PlainDate.from(query.date).toZonedDateTime("Asia/Kolkata");
      const start = midnight.toInstant();
      const end = midnight.add({ days: 1 }).toInstant();
      const [online, indirect] = await Promise.all([
        db.orm.public.Booking.select("id", "astrologerId", "callType", "startsAt", "status")
          .where((row) => row.startsAt.gte(start)).where((row) => row.startsAt.lt(end)).all(),
        db.orm.public.IndirectBooking.select("id", "astrologerId", "callType", "startsAt")
          .where((row) => row.startsAt.gte(start)).where((row) => row.startsAt.lt(end)).all(),
      ]);
      const bookings = [...online, ...indirect.map((row) => ({ ...row, status: "indirect" }))]
        .sort((a, b) => Temporal.Instant.compare(a.startsAt, b.startsAt));
      const ids = [...new Set(bookings.map(row => row.astrologerId))];
      const former = ids.length ? await db.orm.public.Astrologer.select("id", "displayName")
        .where({ deleted: true }).where(row => row.id.in(ids)).all() : [];
      const formerNames = new Map(former.map(row => [row.id, row.displayName]));
      response.json({ bookings: bookings.map(row => ({ ...row, formerAstrologerName: formerNames.get(row.astrologerId) })) });
    } catch (error) { respondWithOwnerError(error, response); }
  });

  router.get("/indirect-bookings", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      response.json({ bookings: await indirectBookings.listUpcoming() });
    } catch (error) {
      logRouteError("owner.indirect-bookings.list", error);
      response.status(503).json({ error: "Indirect bookings are unavailable. Please try again." });
    }
  });

  router.post("/indirect-bookings", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const body = parseOrRespond(createIndirectBookingSchema, request.body, response);
    if (!body) return;
    try {
      response.status(201).json({ booking: await indirectBookings.create(body) });
    } catch (error) {
      if (error instanceof IndirectBookingNotFoundError) {
        response.status(404).json({ error: error.message });
      } else if (error instanceof IndirectBookingSlotUnavailableError) {
        response.status(409).json({ error: error.message });
      } else {
        logRouteError("owner.indirect-bookings.create", error);
        response.status(503).json({ error: "The indirect booking could not be saved. Please try again." });
      }
    }
  });

  router.delete("/indirect-bookings/:id", async (request, response) => {
    const params = parseOrRespond(indirectBookingIdSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      await indirectBookings.delete(params.id);
      response.status(204).end();
    } catch (error) {
      if (error instanceof IndirectBookingNotFoundError) {
        response.status(404).json({ error: error.message });
      } else {
        logRouteError("owner.indirect-bookings.delete", error);
        response.status(503).json({ error: "The indirect booking could not be removed. Please try again." });
      }
    }
  });

  router.get("/astrologers/:id/blogs", async (request, response) => {
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      await owners.getAstrologer(params.id);
      response.json({ posts: await blogs.listAstrologerPosts(params.id) });
    } catch (error) {
      if (error instanceof OwnerNotFoundError) respondWithOwnerError(error, response);
      else {
        logRouteError("owner.blogs.list", error);
        response.status(503).json({ error: "Blogs are unavailable. Please try again." });
      }
    }
  });

  router.post("/astrologers/:id/blog-images", limitMediaUpload, receiveImage, async (request, response) => {
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    if (!request.file) {
      response.status(400).json({ error: "Choose an image to upload." });
      return;
    }
    try {
      await owners.getAstrologer(params.id);
      response.status(201).json({ asset: await (media ?? getMediaService()).uploadBlogImage(params.id, request.file.buffer) });
    } catch (error) {
      if (error instanceof MediaUploadError) response.status(error.status).json({ error: error.message });
      else respondWithOwnerError(error, response);
    }
  });

  router.post("/astrologers/:id/blogs", async (request, response) => {
    const params = parseOrRespond(astrologerIdSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const body = parseOrRespondWithIssue(blogWriteSchema, request.body, response);
    if (!body) return;
    try {
      await owners.getAstrologer(params.id);
      response.status(201).json({ post: await blogs.saveAstrologerPost(params.id, null, body) });
    } catch (error) {
      if (error instanceof BlogMediaValidationError) response.status(400).json({ error: error.message });
      else if (error instanceof BlogNotFoundError) response.status(404).json({ error: error.message });
      else respondWithOwnerError(error, response);
    }
  });

  router.put("/astrologers/:astrologerId/blogs/:blogId", async (request, response) => {
    const params = parseOrRespond(ownerBlogParamsSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const body = parseOrRespondWithIssue(blogWriteSchema, request.body, response);
    if (!body) return;
    try {
      await owners.getAstrologer(params.astrologerId);
      response.json({ post: await blogs.saveAstrologerPost(params.astrologerId, params.blogId, body) });
    } catch (error) {
      if (error instanceof BlogMediaValidationError) response.status(400).json({ error: error.message });
      else if (error instanceof BlogNotFoundError) response.status(404).json({ error: error.message });
      else respondWithOwnerError(error, response);
    }
  });

  router.delete("/astrologers/:astrologerId/blogs/:blogId", async (request, response) => {
    const params = parseOrRespond(ownerBlogParamsSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      await owners.getAstrologer(params.astrologerId);
      await blogs.deleteAstrologerPost(params.astrologerId, params.blogId);
      response.status(204).end();
    } catch (error) {
      if (error instanceof BlogNotFoundError) response.status(404).json({ error: error.message });
      else respondWithOwnerError(error, response);
    }
  });

  router.get("/reviews", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      response.json({ reviews: await reviews.listOwnerReviews() });
    } catch (error) {
      logRouteError("owner.reviews.list", error);
      response.status(503).json({ error: "Reviews are unavailable. Please try again." });
    }
  });

  return router;
}

export default createOwnerRouter({ owners: ownerService, blogs: blogService, sessions: sessionManager });
