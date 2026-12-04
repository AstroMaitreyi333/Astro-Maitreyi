import "temporal-polyfill/global";
import { expect, it, vi } from "vitest";
import { DatabaseReviewService } from "./review-service";

const booking = vi.hoisted(() => ({ first: vi.fn() }));
const reviews = vi.hoisted(() => ({ create: vi.fn(), first: vi.fn() }));
vi.mock("../prisma/db", () => ({
  db: { orm: { public: { Booking: { select: () => booking }, Review: { select: () => reviews } } } },
}));

it("returns the original private review when a second submission hits the booking constraint", async () => {
  const time = Temporal.Instant.from("2020-01-01T00:00:00Z");
  booking.first.mockResolvedValue({ callMode: "phone", endsAt: time, status: "completed" });
  reviews.create.mockRejectedValue({ cause: { sqlState: "23505" } });
  reviews.first.mockResolvedValue({ bookingId: "b", userId: "u", rating: 4, feedback: "Original.",
    isPublic: false, createdAt: time, updatedAt: time });

  const review = await new DatabaseReviewService().saveUserReview("u", "b", { rating: 5, feedback: "Second." });

  expect(reviews.first).toHaveBeenCalledWith({ userId: "u", bookingId: "b" });
  expect(review).toMatchObject({ rating: 4, feedback: "Original." });
});
