import { panchangDate } from "../src/owner/panchang";
import { Router } from "express";
import { logRouteError } from "../src/http/route-error-log";
import { emptyObjectSchema, parseOrRespond } from "../src/http/validation";
import { db } from "../src/prisma/db";
import {
  bookingShoutoutService,
  type BookingShoutoutService,
} from "../src/public/booking-shoutout-service";

export function createPublicRouter({
  shoutouts,
}: {
  shoutouts: BookingShoutoutService;
}) {
  const router = Router();

  router.get("/health/db", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      await db.orm.public.Settings.select("id").first();
      response.json({ ok: true });
    } catch (error) {
      logRouteError("public.health.database", error);
      response.status(503).json({ ok: false });
    }
  });

  router.get("/settings/public", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const settings = await db.orm.public.Settings.select(
        "normalPricePaise",
        "urgentPricePaise",
        "subscriptionPricePaise",
        "subscriptionCallsPerPack",
        "normalDurationMin",
        "urgentDurationMin",
        "subscriptionDurationMin",
      ).first({ id: 1 });

      if (!settings) {
        logRouteError("public.settings", new Error("Settings row is missing."));
        response.status(503).json({ error: "Settings are unavailable." });
        return;
      }

      response.json(settings);
    } catch (error) {
      logRouteError("public.settings", error);
      response.status(503).json({ error: "Settings are unavailable." });
    }
  });

  router.get("/reviews", (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    // Older clients still request this feed. Customer feedback stays private.
    response.set("Cache-Control", "no-store").json({ reviews: [] });
  });

  router.get("/panchang/:date", async (request, response) => {
    const params = parseOrRespond(panchangDate, request.params, response);
    if (!params || !parseOrRespond(emptyObjectSchema, request.query, response) ||
        !parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const entry = await db.orm.public.PanchangEntry.select("fields").first({ date: Temporal.PlainDate.from(params.date) });
      response.set("Cache-Control", "no-store").json({ entry: entry ?? null });
    } catch (error) {
      logRouteError("public.panchang", error);
      response.status(503).json({ error: "The Panchang could not be loaded." });
    }
  });

  router.get("/site-notices/offer/image", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response) || !parseOrRespond(emptyObjectSchema, request.query, response) ||
        !parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const row = await db.orm.public.SiteNotice.select("image").first({ id: "offer", enabled: true });
      response.set("Cache-Control", "no-store");
      if (!row?.image) { response.sendStatus(404); return; }
      response.type("image/webp").send(Buffer.from(row.image));
    } catch (error) {
      logRouteError("public.notice.image", error);
      response.sendStatus(503);
    }
  });

  router.get("/site-notices", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      const notices = await db.orm.public.SiteNotice.select("id", "title", "message", "revision", "hasImage")
        .where({ id: "offer", enabled: true }).all();
      response.set("Cache-Control", "no-store").json({ notices });
    } catch (error) {
      logRouteError("public.site-notices", error);
      response.status(503).json({ error: "Announcements are unavailable." });
    }
  });

  router.get("/booking-shoutouts", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      response.json({ shoutouts: await shoutouts.listRecent() });
    } catch (error) {
      logRouteError("public.booking-shoutouts", error);
      response.status(503).json({ error: "Recent bookings are unavailable. Please try again." });
    }
  });

  return router;
}

export default createPublicRouter({ shoutouts: bookingShoutoutService });
