import { isUniqueConstraintError } from "../prisma/unique-constraint";
import { randomUUID } from "node:crypto";
import "temporal-polyfill/global";
import { db } from "../prisma/db";

export type ReviewInput = { isPublic?: boolean; feedback: string; rating: number };

export type UserReview = ReviewInput & {
  bookingId: string;
  createdAt: string;
  updatedAt: string;
};

export type OwnerReview = UserReview & {
  astrologerName: string;
  callType: "normal" | "urgent" | "subscription";
  startsAt: string;
  userName: string;
};

type ReviewRow = {
  isPublic?: boolean;
  bookingId: string;
  createdAt: Temporal.Instant;
  feedback: string;
  rating: number;
  updatedAt: Temporal.Instant;
  userId: string;
};

export class ReviewNotFoundError extends Error {}
export class ReviewNotAllowedError extends Error {}

export interface ReviewService {
  listOwnerReviews(): Promise<OwnerReview[]>;
  saveUserReview(userId: string, bookingId: string, input: ReviewInput): Promise<UserReview>;
}

function toUserReview(review: ReviewRow): UserReview {
  return {
    bookingId: review.bookingId,
    isPublic: review.isPublic,
    feedback: review.feedback,
    rating: review.rating,
    createdAt: review.createdAt.toString(),
    updatedAt: review.updatedAt.toString(),
  };
}

export class DatabaseReviewService implements ReviewService {
  async saveUserReview(userId: string, bookingId: string, input: ReviewInput) {
    const booking = await db.orm.public.Booking.select(
      "id", "callMode", "endsAt", "status", "userJoinedAt", "astrologerJoinedAt",
    ).first({
      id: bookingId,
      userId,
    });
    if (!booking) throw new ReviewNotFoundError("Booking not found.");
    if (booking.status !== "confirmed" && booking.status !== "completed" && booking.status !== "missed") {
      throw new ReviewNotAllowedError("Only completed calls can be reviewed.");
    }
    if (Temporal.Instant.compare(Temporal.Now.instant(), booking.endsAt) < 0) {
      throw new ReviewNotAllowedError("You can review this call after it ends.");
    }
    if (booking.callMode === "in_app" && (!booking.userJoinedAt || !booking.astrologerJoinedAt)) {
      throw new ReviewNotAllowedError("Only completed calls can be reviewed.");
    }

    const reviews = db.orm.public.Review.select(
      "bookingId", "userId", "rating", "feedback", "isPublic", "createdAt", "updatedAt",
    );
    try {
      return toUserReview(await reviews.create({ id: randomUUID(), bookingId, userId, ...input }));
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
      const existing = await reviews.first({ bookingId, userId });
      if (!existing) throw error;
      return toUserReview(existing);
    }
  }

  async listOwnerReviews() {
    const reviews = await db.orm.public.Review.select(
      "bookingId", "userId", "rating", "feedback", "isPublic", "createdAt", "updatedAt",
    ).orderBy((review) => review.updatedAt.desc()).limit(100).all() as ReviewRow[];
    if (!reviews.length) return [];

    const bookingIds = reviews.map((review) => review.bookingId);
    const bookings = await db.orm.public.Booking.select(
      "id", "astrologerId", "callType", "startsAt",
    ).where((booking) => booking.id.in(bookingIds)).all();
    const userIds = [...new Set(reviews.map((review) => review.userId))];
    const astrologerIds = [...new Set(bookings.map((booking) => booking.astrologerId))];
    const [users, astrologers] = await Promise.all([
      db.orm.public.User.select("id", "name").where((user) => user.id.in(userIds)).all(),
      db.orm.public.Astrologer.select("id", "displayName")
        .where((astrologer) => astrologer.id.in(astrologerIds)).all(),
    ]);
    const bookingMap = new Map(bookings.map((booking) => [booking.id, booking]));
    const userMap = new Map(users.map((user) => [user.id, user.name]));
    const astrologerMap = new Map(astrologers.map((astrologer) => [astrologer.id, astrologer.displayName]));

    return reviews.flatMap((review) => {
      const booking = bookingMap.get(review.bookingId);
      const userName = userMap.get(review.userId);
      const astrologerName = booking ? astrologerMap.get(booking.astrologerId) : undefined;
      return booking && userName && astrologerName ? [{
        ...toUserReview(review),
        astrologerName,
        callType: booking.callType,
        startsAt: booking.startsAt.toString(),
        userName,
      }] : [];
    });
  }
}

export const reviewService = new DatabaseReviewService();
