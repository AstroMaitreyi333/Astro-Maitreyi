import express from "express";
import sharp from "sharp";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginRateLimiter } from "../src/auth/login-rate-limit";
import type { ResolvedSession, SessionManager } from "../src/auth/session";
import type { AstrologerProfile, OwnerService, OwnerSettings } from "../src/owner/owner-service";
import { createOwnerRouter } from "./Owner";
import { createOwnerAuthRouter } from "./OwnerAuth";
import type { BlogService } from "../src/blog/blog-service";
import type { MediaService } from "../src/media/media-service";
import type { ReviewService } from "../src/review/review-service";
import type { IndirectBookingService } from "../src/indirect-booking/indirect-booking-service";

const photoFirst = vi.hoisted(() => vi.fn());
const noticeUpsert = vi.hoisted(() => vi.fn());
const panchangUpsert = vi.hoisted(() => vi.fn());
vi.mock("../src/prisma/db", () => ({
  db: { orm: { public: { PanchangEntry: { select: () => ({ upsert: panchangUpsert }) }, AstrologerApplication: { select: () => ({ first: photoFirst }) }, SiteNotice: { select: () => ({ first: async () => null, upsert: noticeUpsert }) } } } },
}));

const astrologerId = "ee6438fd-fc87-4d4c-a3ec-ebac07a814f0";
const ownerSession: ResolvedSession = {
  id: "session-id",
  role: "owner",
  subjectId: "owner",
};

const profile: AstrologerProfile = {
  id: astrologerId,
  displayName: "Anika Rao",
  email: "anika@example.com",
  expertise: [],
  languages: [],
  experienceYears: 0,
  isActive: true,
  isListed: true,
  mustChangePassword: true,
  profileSavedAt: null,
  createdAt: "2026-09-30T09:00:00Z",
};

const settings: OwnerSettings = {
  normalPricePaise: 0,
  urgentPricePaise: 30_000,
  subscriptionPricePaise: 99_900,
  subscriptionCallsPerPack: 4,
  normalDurationMin: 15,
  urgentDurationMin: 15,
  subscriptionDurationMin: 15,
};

function fakeOwners(): OwnerService {
  return {
    deleteAstrologer: vi.fn(),
    createAstrologer: vi.fn(async () => profile),
    getAstrologer: vi.fn(async () => profile),
    getSettings: vi.fn(async () => settings),
    listAstrologers: vi.fn(async () => [profile]),
    ownerExists: vi.fn(async () => true),
    resetAstrologerPassword: vi.fn(async () => undefined),
    setAstrologerActive: vi.fn(async () => profile),
    setAstrologerListed: vi.fn(async () => profile),
    updateAstrologer: vi.fn(async () => profile),
    updateSettings: vi.fn(async () => settings),
    verifyOwner: vi.fn(async () => ({ id: "owner" })),
  };
}

function fakeSessions(resolved: ResolvedSession | null = ownerSession): SessionManager {
  return {
    create: vi.fn(async () => "signed-session"),
    destroy: vi.fn(async () => undefined),
    resolve: vi.fn(async () => resolved),
  };
}

function fakeBlogs(): BlogService {
  return {
    createComment: vi.fn(),
    deleteAstrologerComment: vi.fn(),
    deleteAstrologerPost: vi.fn(),
    deleteOwnerComment: vi.fn(async () => undefined),
    deleteUserComment: vi.fn(),
    getPublishedPost: vi.fn(),
    listAstrologerPosts: vi.fn(),
    listPublishedPosts: vi.fn(),
    listRecentComments: vi.fn(async () => [{
      id: "8b834d55-89c3-47d2-ab28-b8373842fd40",
      blogId: "43f7d52f-98aa-4f2d-bc32-3baa7382080f",
      body: "A comment",
      createdAt: "2026-10-02T08:00:00Z",
      postTitle: "A guide",
      authorFirstName: "Maya",
    }]),
    saveAstrologerPost: vi.fn(),
    toggleLike: vi.fn(),
  };
}

function fakeMedia() {
  return {
    uploadBlogImage: vi.fn(async (_id: string, _input: Buffer) => ({
      id: "1290a8dd-5618-4df7-8b1a-182fb4f48d50",
      url: "https://media.example.com/blog.webp",
      width: 10,
      height: 10,
    })),
    removeProfileAsOwner: vi.fn(async () => undefined),
  };
}

function fakeReviews(): ReviewService {
  return {
    listOwnerReviews: vi.fn(async () => [{
      astrologerName: "Anika Rao",
      bookingId: "8b834d55-89c3-47d2-ab28-b8373842fd40",
      callType: "normal" as const,
      createdAt: "2026-10-08T08:00:00Z",
      feedback: "A thoughtful call.",
      rating: 5,
      startsAt: "2026-10-08T07:30:00Z",
      updatedAt: "2026-10-08T08:00:00Z",
      userName: "Maya",
    }]),
    saveUserReview: vi.fn(),
  };
}

function fakeIndirectBookings(): IndirectBookingService {
  return {
    create: vi.fn(async (input) => ({
      id: "e7d753f0-a41e-47b6-9317-cabb3b4af668",
      ...input,
      astrologerName: "Anika Rao",
      endsAt: "2026-10-09T04:45:00Z",
      createdAt: "2026-10-08T04:00:00Z",
    })),
    delete: vi.fn(async () => undefined),
    listUpcoming: vi.fn(async () => []),
  };
}

function testApp(owners = fakeOwners(), sessions = fakeSessions(), limiter = new LoginRateLimiter(), blogs = fakeBlogs(), media = fakeMedia(), reviews = fakeReviews(), indirectBookings = fakeIndirectBookings()) {
  const app = express();
  app.use(express.json());
  app.use(
    "/api/auth/owner",
    createOwnerAuthRouter({ owners, rateLimiter: limiter, sessions }),
  );
  app.use("/api/owner", createOwnerRouter({ owners, blogs, indirectBookings, media: media as unknown as MediaService, reviews, sessions }));
  return { app, blogs, indirectBookings, media, owners, reviews, sessions };
}

describe("owner authentication", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.SESSION_SECRET = "test-session-secret-with-at-least-32-characters";
  });

  it("returns the same response for an unknown email and a wrong password", async () => {
    const owners = fakeOwners();
    owners.verifyOwner = vi.fn(async () => null);
    const { app } = testApp(owners);

    const unknown = await request(app)
      .post("/api/auth/owner/login")
      .send({ email: "unknown@example.com", password: "wrong-password" });
    const wrong = await request(app)
      .post("/api/auth/owner/login")
      .send({ email: "owner@example.com", password: "wrong-password" });

    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it("blocks the sixth failed attempt for the same email and IP", async () => {
    const owners = fakeOwners();
    owners.verifyOwner = vi.fn(async () => null);
    const { app } = testApp(owners);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await request(app)
        .post("/api/auth/owner/login")
        .send({ email: "owner@example.com", password: "wrong-password" });
      expect(response.status).toBe(401);
    }

    const blocked = await request(app)
      .post("/api/auth/owner/login")
      .send({ email: "owner@example.com", password: "wrong-password" });
    expect(blocked.status).toBe(429);
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("sets an httpOnly, SameSite=Lax owner cookie after login", async () => {
    const { app } = testApp();
    const response = await request(app)
      .post("/api/auth/owner/login")
      .send({ email: "owner@example.com", password: "correct-password" });
    const cookie = response.headers["set-cookie"]?.[0] ?? "";

    expect(response.status).toBe(200);
    expect(cookie).toContain("astrowebapp_owner_session=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/api/owner");
  });
});

describe("owner indirect bookings", () => {
  it("creates, lists and removes owner-recorded indirect bookings", async () => {
    const indirectBookings = fakeIndirectBookings();
    const { app } = testApp(
      fakeOwners(),
      fakeSessions(),
      new LoginRateLimiter(),
      fakeBlogs(),
      fakeMedia(),
      fakeReviews(),
      indirectBookings,
    );
    const input = {
      astrologerId,
      callType: "normal",
      customerName: "Walk-in customer",
      startsAt: "2026-10-09T04:30:00Z",
    };

    const created = await request(app).post("/api/owner/indirect-bookings").send(input);
    const listed = await request(app).get("/api/owner/indirect-bookings");
    const removed = await request(app)
      .delete("/api/owner/indirect-bookings/e7d753f0-a41e-47b6-9317-cabb3b4af668");

    expect(created.status).toBe(201);
    expect(indirectBookings.create).toHaveBeenCalledWith(input);
    expect(listed.status).toBe(200);
    expect(indirectBookings.listUpcoming).toHaveBeenCalledOnce();
    expect(removed.status).toBe(204);
    expect(indirectBookings.delete).toHaveBeenCalledWith("e7d753f0-a41e-47b6-9317-cabb3b4af668");
  });

  it("rejects malformed fields and non-owner sessions", async () => {
    const indirectBookings = fakeIndirectBookings();
    const { app } = testApp(
      fakeOwners(),
      fakeSessions(),
      new LoginRateLimiter(),
      fakeBlogs(),
      fakeMedia(),
      fakeReviews(),
      indirectBookings,
    );
    const malformed = await request(app).post("/api/owner/indirect-bookings").send({
      astrologerId: "not-a-uuid",
      callType: "normal",
      customerName: "A",
      startsAt: "tomorrow",
      pricePaise: 0,
    });
    const signedOut = testApp(
      fakeOwners(),
      fakeSessions(null),
      new LoginRateLimiter(),
      fakeBlogs(),
      fakeMedia(),
      fakeReviews(),
      indirectBookings,
    );
    const denied = await request(signedOut.app).get("/api/owner/indirect-bookings");

    expect(malformed.status).toBe(400);
    expect(denied.status).toBe(401);
    expect(indirectBookings.create).not.toHaveBeenCalled();
    expect(indirectBookings.listUpcoming).not.toHaveBeenCalled();
  });
});

describe("protected owner routes", () => {
  it("saves inline images and reports the actual image validation error for create and update", async () => {
    const { app, blogs } = testApp();
    const body = { type: "doc", content: [{ type: "image", attrs: { src: "https://media.example.com/blog.webp", alt: "", title: "" } }] };
    const post = { title: "Image post", body, coverMediaId: null, status: "draft" };
    const path = `/api/owner/astrologers/${astrologerId}/blogs`;
    expect((await request(app).post(path).send(post)).status).toBe(201);
    expect(blogs.saveAstrologerPost).toHaveBeenCalledWith(astrologerId, null, post);
    const invalid = { ...post, body: { type: "doc", content: [{ type: "image", attrs: { ...body.content[0].attrs, width: null, height: null } }] } };
    const create = await request(app).post(path).send(invalid);
    const update = await request(app).put(path + "/43f7d52f-98aa-4f2d-bc32-3baa7382080f").send(invalid);
    for (const result of [create, update]) {
      expect(result.status).toBe(400);
      expect(result.body.error).toBe("The post contains unsupported image details.");
    }
    expect(blogs.saveAstrologerPost).toHaveBeenCalledOnce();
  });

  it("accepts a multipart blog image for the selected astrologer", async () => {
    const { app, owners, media } = testApp();
    const image = await sharp({ create: { width: 10, height: 10, channels: 3, background: "white" } }).png().toBuffer();
    const result = await request(app).post(`/api/owner/astrologers/${astrologerId}/blog-images`)
      .attach("image", image, "blog.png");
    expect(result.status, JSON.stringify(result.body)).toBe(201);
    expect(owners.getAstrologer).toHaveBeenCalledWith(astrologerId);
    expect(media.uploadBlogImage).toHaveBeenCalledWith(astrologerId, image);
  });

  it("serves application photos only to the owner and never caches them", async () => {
    const path = "/api/owner/applications/" + astrologerId + "/photo";
    expect((await request(testApp(fakeOwners(), fakeSessions(null)).app).get(path)).status).toBe(401);
    const app = testApp().app;
    photoFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ photo: Buffer.from("webp-bytes") });
    expect((await request(app).get(path)).status).toBe(404);
    const result = await request(app).get(path);
    expect(result.status).toBe(200);
    expect(result.type).toBe("image/webp");
    expect(result.headers["cache-control"]).toContain("no-store");
    expect(photoFirst).toHaveBeenCalledWith({ id: astrologerId });
  });

  it("returns 401 without an owner session", async () => {
    const { app } = testApp(fakeOwners(), fakeSessions(null));
    const response = await request(app).get("/api/owner/astrologers");

    expect(response.status).toBe(401);
  });

  it("returns 401 for a session with the wrong role", async () => {
    const wrongRole: ResolvedSession = {
      ...ownerSession,
      role: "astrologer",
    };
    const { app } = testApp(fakeOwners(), fakeSessions(wrongRole));
    const response = await request(app).get("/api/owner/astrologers");

    expect(response.status).toBe(401);
  });

  it("does not let a user session call any owner route that takes an id", async () => {
    const owners = fakeOwners();
    const blogs = fakeBlogs();
    const media = fakeMedia();
    const userSession: ResolvedSession = { id: "user-session", role: "user", subjectId: "user-1" };
    const { app } = testApp(
      owners,
      fakeSessions(userSession),
      new LoginRateLimiter(),
      blogs,
      media,
    );
    const responses = await Promise.all([
      request(app).get(`/api/owner/astrologers/${astrologerId}`),
      request(app).delete(`/api/owner/astrologers/${astrologerId}/photo`),
      request(app).patch(`/api/owner/astrologers/${astrologerId}`).send({}),
      request(app).patch(`/api/owner/astrologers/${astrologerId}/listing`).send({}),
      request(app).patch(`/api/owner/astrologers/${astrologerId}/active`).send({}),
      request(app).post(`/api/owner/astrologers/${astrologerId}/reset-password`).send({}),
      request(app).get("/api/owner/reviews"),
      request(app).delete("/api/owner/astrologers/" + astrologerId),
      request(app).delete("/api/owner/applications/" + astrologerId),
      request(app).put("/api/owner/panchang/2026-12-03").send({ fields: [] }),
      request(app).get("/api/owner/site-notices/offer/image"),
      request(app).get("/api/owner/site-notices"),
      request(app).put("/api/owner/site-notices/offer").send({}),
    ]);

    expect(responses.every((response) => response.status === 401)).toBe(true);
    expect(owners.getAstrologer).not.toHaveBeenCalled();
    expect(owners.updateAstrologer).not.toHaveBeenCalled();
    expect(media.removeProfileAsOwner).not.toHaveBeenCalled();
  });

  it("publishes custom Panchang text for a valid date and rejects invalid content", async () => {
    const { app } = testApp();
    const path = "/api/owner/panchang/2026-12-03";
    const fields = [{ label: "", value: "आज का पंचांग\n\n" + "a".repeat(1000), align: "center" }];
    expect((await request(app).put(path).send({ fields })).status).toBe(204);
    expect(panchangUpsert).toHaveBeenCalledWith({ create: { date: expect.anything(), fields }, update: { fields } });
    panchangUpsert.mockClear();
    for (const value of ["  ", "x".repeat(24001)]) {
      expect((await request(app).put(path).send({ fields: [{ ...fields[0], value }] })).status).toBe(400);
    }
    expect((await request(app).put(path).send({ fields: [{ ...fields[0], align: "bad" }] })).status).toBe(400);
    expect((await request(app).put("/api/owner/panchang/2026-02-30").send({ fields })).status).toBe(400);
    expect(panchangUpsert).not.toHaveBeenCalled();
    expect((await request(app).put(path).send({ fields: [{ label: "Day", value: "Thursday", align: "left" }] })).status).toBe(204);
  });

  it("validates popup slots and publishes or withdraws the selected message", async () => {
    const { app } = testApp();
    const path = "/api/owner/site-notices/";
    const draft = { title: "  Weekend offer ", message: "For new bookings.", enabled: true };
    expect((await request(app).put(path + "unknown").send(draft)).status).toBe(400);
    expect((await request(app).put(path + "offer").send({ ...draft, message: " ", title: "" })).status).toBe(400);
    expect((await request(app).put(path + "offer").send({ ...draft, title: "x".repeat(81) })).status).toBe(400);
    expect((await request(app).put(path + "welcome").send(draft)).status).toBe(400);
    expect(noticeUpsert).not.toHaveBeenCalled();
    noticeUpsert.mockImplementation(async ({ create }) => create);
    const publish = await request(app).put(path + "offer").send(draft);
    const withdraw = await request(app).put(path + "offer").send({ ...draft, enabled: false });
    expect(publish.status).toBe(200);
    expect(publish.body.notice).toMatchObject({ id: "offer", title: "Weekend offer", enabled: true });
    expect(withdraw.body.notice.enabled).toBe(false);
    expect(publish.body.notice.revision).not.toBe(withdraw.body.notice.revision);
  });

  it("publishes an image-only offer as validated WebP and rejects an invalid upload", async () => {
    const { app } = testApp();
    const path = "/api/owner/site-notices/offer";
    const image = await sharp({ create: { width: 20, height: 10, channels: 3, background: "gold" } }).png().toBuffer();
    const fields = { title: "", message: "", enabled: "true" };
    noticeUpsert.mockImplementationOnce(async ({ create }) => ({ ...create, image: undefined }));
    const res = await request(app).put(path).field(fields).attach("image", image, "offer.png");
    expect(res.status).toBe(200);
    expect(res.body.notice.hasImage).toBe(true);
    expect((await sharp(noticeUpsert.mock.lastCall![0].create.image).metadata()).format).toBe("webp");
    expect((await request(app).put(path).field(fields).attach("image", Buffer.from("text"), "bad.png")).status).toBe(400);
  });

  it("dispatches account deletion only for a valid selected id", async () => {
    const { app, owners } = testApp();
    expect((await request(app).delete("/api/owner/astrologers/bad")).status).toBe(400);
    expect((await request(app).delete("/api/owner/astrologers/" + astrologerId)).status).toBe(204);
    expect(owners.deleteAstrologer).toHaveBeenCalledWith(astrologerId);
  });

  it("rejects unexpected data on otherwise empty owner requests", async () => {
    const { app } = testApp();
    const query = await request(app).get("/api/owner/session?unexpected=true");
    const body = await request(app)
      .get("/api/owner/settings")
      .set("Content-Type", "application/json")
      .send({ unexpected: true });

    expect(query.status).toBe(400);
    expect(body.status).toBe(400);
  });

  it("deletes the server session on logout", async () => {
    const sessions = fakeSessions();
    const { app } = testApp(fakeOwners(), sessions);
    const response = await request(app)
      .post("/api/owner/logout")
      .set("Cookie", "astrowebapp_owner_session=signed-session")
      .send({});

    expect(response.status).toBe(204);
    expect(sessions.destroy).toHaveBeenCalledWith("owner", expect.any(String));
  });

  it("validates and creates an astrologer", async () => {
    const { app, owners } = testApp();
    const invalid = await request(app).post("/api/owner/astrologers").send({
      displayName: "Anika Rao",
      email: "anika@example.com",
      temporaryPassword: "short",
    });
    const valid = await request(app).post("/api/owner/astrologers").send({
      displayName: "Anika Rao",
      email: "ANIKA@example.com",
      temporaryPassword: "temporary-password",
    });

    expect(invalid.status).toBe(400);
    expect(valid.status).toBe(201);
    expect(owners.createAstrologer).toHaveBeenCalledWith({
      displayName: "Anika Rao",
      email: "anika@example.com",
      temporaryPassword: "temporary-password",
    });
  });

  it("routes every astrologer account mutation through the protected service", async () => {
    const { app, owners } = testApp();

    expect(
      (await request(app).patch(`/api/owner/astrologers/${astrologerId}`).send({
        displayName: "Anika Sharma",
        email: "anika@example.com",
        expertise: ["Vedic astrology"],
        languages: ["English", "Hindi"],
        experienceYears: 8,
      })).status,
    ).toBe(200);
    expect(
      (await request(app).patch(`/api/owner/astrologers/${astrologerId}/listing`).send({
        isListed: false,
      })).status,
    ).toBe(200);
    expect(
      (await request(app).patch(`/api/owner/astrologers/${astrologerId}/active`).send({
        isActive: false,
      })).status,
    ).toBe(200);
    expect(
      (await request(app).post(`/api/owner/astrologers/${astrologerId}/reset-password`).send({
        temporaryPassword: "another-temporary-password",
      })).status,
    ).toBe(200);

    expect(owners.updateAstrologer).toHaveBeenCalled();
    expect(owners.setAstrologerListed).toHaveBeenCalledWith(astrologerId, false);
    expect(owners.setAstrologerActive).toHaveBeenCalledWith(astrologerId, false);
    expect(owners.resetAstrologerPassword).toHaveBeenCalledWith(
      astrologerId,
      "another-temporary-password",
    );
  });

  it("accepts only supported durations and integer paise", async () => {
    const { app, owners } = testApp();
    const invalid = await request(app)
      .put("/api/owner/settings")
      .send({ ...settings, urgentDurationMin: 20 });
    const valid = await request(app)
      .put("/api/owner/settings")
      .send({ ...settings, urgentPricePaise: 35_000 });

    expect(invalid.status).toBe(400);
    expect(valid.status).toBe(200);
    expect(owners.updateSettings).toHaveBeenCalledWith({
      ...settings,
      urgentPricePaise: 35_000,
    });
  });

  it("lists private reviews only through the owner guard", async () => {
    const { app, reviews } = testApp();
    const response = await request(app).get("/api/owner/reviews");

    expect(response.status).toBe(200);
    expect(response.body.reviews[0]).toMatchObject({ rating: 5, feedback: "A thoughtful call." });
    expect(reviews.listOwnerReviews).toHaveBeenCalledOnce();
  });

  it("lets the owner publish a blog for a selected astrologer", async () => {
    const { app, blogs, owners } = testApp();
    const post = {
      body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "A calm guide." }] }] },
      coverMediaId: null,
      status: "published",
      title: "A calm guide",
    };
    const response = await request(app).post(`/api/owner/astrologers/${astrologerId}/blogs`).send(post);

    expect(response.status).toBe(201);
    expect(owners.getAstrologer).toHaveBeenCalledWith(astrologerId);
    expect(blogs.saveAstrologerPost).toHaveBeenCalledWith(astrologerId, null, post);
  });

  it("does not expose the removed comment moderation routes", async () => {
    const { app } = testApp();
    expect((await request(app).get("/api/owner/comments/recent")).status).toBe(404);
    expect((await request(app).delete("/api/owner/comments/8b834d55-89c3-47d2-ab28-b8373842fd40")).status).toBe(404);
  });

  it("lets only the owner remove an astrologer's profile photo", async () => {
    const media = fakeMedia();
    const allowed = testApp(fakeOwners(), fakeSessions(), new LoginRateLimiter(), fakeBlogs(), media);
    const removed = await request(allowed.app).delete(`/api/owner/astrologers/${astrologerId}/photo`);
    expect(removed.status).toBe(204);
    expect(media.removeProfileAsOwner).toHaveBeenCalledWith(astrologerId);

    const deniedMedia = fakeMedia();
    const denied = testApp(fakeOwners(), fakeSessions(null), new LoginRateLimiter(), fakeBlogs(), deniedMedia);
    expect((await request(denied.app).delete(`/api/owner/astrologers/${astrologerId}/photo`)).status).toBe(401);
    expect(deniedMedia.removeProfileAsOwner).not.toHaveBeenCalled();
  });
});
