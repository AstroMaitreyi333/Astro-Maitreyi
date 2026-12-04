import { isUniqueConstraintError } from "../src/prisma/unique-constraint";
import { receiveApplication, prepareApplicationPhoto } from "../src/user/application-photo";
import { MediaUploadError } from "../src/media/media-service";
import { db } from "../src/prisma/db";
import { Router, type Response } from "express";
import { requireUser } from "../src/auth/require-user";
import {
  bookingHistoryService,
  type BookingHistoryService,
} from "../src/booking-history/booking-history-service";
import { bookingHistoryParamsSchema } from "../src/booking-history/booking-history-schemas";
import {
  clearSessionCookieOptions,
  sessionConfigs,
  sessionManager,
  type SessionManager,
} from "../src/auth/session";
import { emptyObjectSchema, parseOrRespond } from "../src/http/validation";
import { logRouteError } from "../src/http/route-error-log";
import { applicationFieldsSchema, astrologerApplicationSchema, userDetailsSchema } from "../src/user/user-schemas";
import {
  UserNotFoundError,
  UserPhoneRemovalBlockedError,
  userService,
  type UserService,
} from "../src/user/user-service";
import { reviewBookingParamsSchema, reviewSchema } from "../src/review/review-schemas";
import {
  ReviewNotAllowedError,
  ReviewNotFoundError,
  reviewService,
  type ReviewService,
} from "../src/review/review-service";

type Dependencies = {
  bookings: BookingHistoryService;
  sessions: SessionManager;
  users: UserService;
  reviews?: ReviewService;
};

function respondWithUserError(error: unknown, response: Response) {
  if (error instanceof UserNotFoundError) {
    response.status(404).json({ error: error.message });
    return;
  }
  if (error instanceof UserPhoneRemovalBlockedError) {
    response.status(409).json({ error: error.message, field: "phone" });
    return;
  }
  logRouteError("user.route", error);
  response.status(503).json({ error: "The service is unavailable. Please try again." });
}

export function createUserRouter({ bookings, reviews = reviewService, sessions, users }: Dependencies) {
  const router = Router();
  const userGuard = requireUser(sessions, users);

  router.get("/me", userGuard, async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;

    try {
      response.json({ user: await users.getUser(response.locals.userSession.subjectId) });
    } catch (error) {
      respondWithUserError(error, response);
    }
  });

  router.get("/me/astrologer-application", userGuard, async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const application = await db.orm.public.AstrologerApplication.select(
        "name", "phone", "experienceYears", "languages", "specialities", "introduction", "hasPhoto",
      ).first({ id: response.locals.userSession.subjectId });
      response.set("Cache-Control", "no-store").json({ application: application ?? null });
    } catch (error) { respondWithUserError(error, response); }
  });

  router.put("/me/astrologer-application", userGuard, receiveApplication, async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const body = parseOrRespond(request.is("multipart/form-data") ? applicationFieldsSchema : astrologerApplicationSchema, request.body, response);
    if (!body) return;
    try {
      const user = await users.getUser(response.locals.userSession.subjectId);
      const photo = request.file ? await prepareApplicationPhoto(request.file.buffer) : undefined;
      const details = { ...body, email: user.email, ...(photo && { photo, hasPhoto: true }) };
      try {
        await db.orm.public.AstrologerApplication.select("id").create({ id: user.id, name: user.name, ...details });
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const existing = await db.orm.public.AstrologerApplication.select("id").first({ id: user.id });
        if (!existing) {
          response.status(409).json({ error: "An application already exists for this email address." });
          return;
        }
      }
      response.sendStatus(204);
    } catch (error) {
      if (error instanceof MediaUploadError) { response.status(error.status).json({ error: error.message }); return; }
      respondWithUserError(error, response);
    }
  });

  router.put("/me", userGuard, async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const body = parseOrRespond(userDetailsSchema, request.body, response);
    if (!body) return;

    try {
      response.json({
        user: await users.updateUser(response.locals.userSession.subjectId, body),
      });
    } catch (error) {
      respondWithUserError(error, response);
    }
  });

  router.get("/me/bookings", userGuard, async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;

    try {
      response.json(await bookings.listUserBookings(response.locals.userSession.subjectId));
    } catch (error) {
      logRouteError("user.bookings.list", error);
      response.status(503).json({ error: "Bookings are unavailable. Please try again." });
    }
  });

  router.get("/me/bookings/:bookingId", userGuard, async (request, response) => {
    const params = parseOrRespond(bookingHistoryParamsSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;

    try {
      const booking = await bookings.getUserBooking(
        response.locals.userSession.subjectId,
        params.bookingId,
      );
      if (!booking) {
        response.status(404).json({ error: "Booking not found." });
        return;
      }
      response.json({ booking });
    } catch (error) {
      logRouteError("user.bookings.get", error);
      response.status(503).json({ error: "The booking is unavailable. Please try again." });
    }
  });

  router.put("/me/bookings/:bookingId/review", userGuard, async (request, response) => {
    const params = parseOrRespond(reviewBookingParamsSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    const body = parseOrRespond(reviewSchema, request.body, response);
    if (!body) return;

    try {
      response.json({
        review: await reviews.saveUserReview(
          response.locals.userSession.subjectId,
          params.bookingId,
          body,
        ),
      });
    } catch (error) {
      if (error instanceof ReviewNotFoundError) {
        response.status(404).json({ error: error.message });
      } else if (error instanceof ReviewNotAllowedError) {
        response.status(409).json({ error: error.message });
      } else {
        logRouteError("user.reviews.save", error);
        response.status(503).json({ error: "The review could not be saved. Please try again." });
      }
    }
  });

  router.post("/auth/logout", userGuard, async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;

    try {
      await sessions.destroy("user", request.headers.cookie);
      response.clearCookie(
        sessionConfigs.user.cookieName,
        clearSessionCookieOptions("user"),
      );
      response.status(204).end();
    } catch (error) {
      logRouteError("user.logout", error);
      response.status(503).json({ error: "The service is unavailable. Please try again." });
    }
  });

  return router;
}

export default createUserRouter({
  bookings: bookingHistoryService,
  sessions: sessionManager,
  users: userService,
});
