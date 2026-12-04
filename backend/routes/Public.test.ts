import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type { BookingShoutoutService } from "../src/public/booking-shoutout-service";
import { createPublicRouter } from "./Public";

vi.mock("../src/prisma/db", () => ({
  db: { orm: { public: {
    SiteNotice: { select: (...fields: string[]) => {
      expect(fields).toEqual(["id", "title", "message", "revision", "hasImage"]);
      return { where: (filter: unknown) => {
        expect(filter).toEqual({ id: "offer", enabled: true });
        return { all: async () => [] };
      } };
    } },
  } } },
}));

function testApp(shoutouts: BookingShoutoutService) {
  const app = express();
  app.use(express.json());
  app.use("/api", createPublicRouter({ shoutouts }));
  return app;
}

describe("public popups", () => {
  it("reads only enabled public fields and prevents caching withdrawn messages", async () => {
    const app = testApp({ listRecent: vi.fn() });
    const result = await request(app).get("/api/site-notices");
    expect(result.status).toBe(200);
    expect(result.headers["cache-control"]).toBe("no-store");
    expect(result.body).toEqual({ notices: [] });
    expect((await request(app).get("/api/site-notices?drafts=true")).status).toBe(400);
  });
});

describe("public reviews", () => {
  it("keeps customer feedback out of the legacy public feed", async () => {
    const result = await request(testApp({ listRecent: vi.fn() })).get("/api/reviews");
    expect(result.status).toBe(200);
    expect(result.body).toEqual({ reviews: [] });
    expect(result.headers["cache-control"]).toBe("no-store");
  });
});

describe("public booking shoutouts", () => {
  it("returns only privacy-safe fields from real bookings", async () => {
    const shoutouts: BookingShoutoutService = {
      listRecent: vi.fn(async (): ReturnType<BookingShoutoutService["listRecent"]> => [{
        astrologerName: "Anika Rao",
        callType: "normal",
      }]),
    };

    const response = await request(testApp(shoutouts)).get("/api/booking-shoutouts");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      shoutouts: [{ astrologerName: "Anika Rao", callType: "normal" }],
    });
    expect(JSON.stringify(response.body)).not.toContain("userId");
    expect(JSON.stringify(response.body)).not.toContain("bookingId");
    expect(JSON.stringify(response.body)).not.toContain("startsAt");
  });

  it("rejects unexpected public input", async () => {
    const shoutouts: BookingShoutoutService = {
      listRecent: vi.fn(async () => []),
    };

    const response = await request(testApp(shoutouts))
      .get("/api/booking-shoutouts?includeUsers=true");

    expect(response.status).toBe(400);
    expect(shoutouts.listRecent).not.toHaveBeenCalled();
  });

  it("returns a generic service error", async () => {
    const shoutouts: BookingShoutoutService = {
      listRecent: vi.fn(async () => {
        throw new Error("private database details");
      }),
    };

    const response = await request(testApp(shoutouts)).get("/api/booking-shoutouts");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      error: "Recent bookings are unavailable. Please try again.",
    });
  });
});
