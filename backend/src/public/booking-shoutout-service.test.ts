import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const bookingQuery = {
    all: vi.fn(),
    limit: vi.fn(),
    orderBy: vi.fn(),
    where: vi.fn(),
  };
  const astrologerQuery = {
    all: vi.fn(),
    where: vi.fn(),
  };
  bookingQuery.where.mockImplementation(() => bookingQuery);
  bookingQuery.orderBy.mockImplementation(() => bookingQuery);
  bookingQuery.limit.mockImplementation(() => bookingQuery);
  astrologerQuery.where.mockImplementation(() => astrologerQuery);

  return {
    astrologerQuery,
    astrologerSelect: vi.fn(() => astrologerQuery),
    bookingQuery,
    bookingSelect: vi.fn(() => bookingQuery),
  };
});

vi.mock("../prisma/db", () => ({
  db: {
    orm: {
      public: {
        Astrologer: { select: mocks.astrologerSelect },
        Booking: { select: mocks.bookingSelect },
      },
    },
  },
}));

import { DatabaseBookingShoutoutService } from "./booking-shoutout-service";

describe("DatabaseBookingShoutoutService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bookingQuery.where.mockImplementation(() => mocks.bookingQuery);
    mocks.bookingQuery.orderBy.mockImplementation(() => mocks.bookingQuery);
    mocks.bookingQuery.limit.mockImplementation(() => mocks.bookingQuery);
    mocks.astrologerQuery.where.mockImplementation(() => mocks.astrologerQuery);
  });

  it("uses only genuine bookings and returns no customer or booking details", async () => {
    mocks.bookingQuery.all.mockResolvedValue([
      { astrologerId: "anika", callType: "normal" },
      { astrologerId: "dev", callType: "urgent" },
    ]);
    mocks.astrologerQuery.all.mockResolvedValue([
      { id: "anika", displayName: "Anika Rao" },
      { id: "dev", displayName: "Dev Mehta" },
    ]);
    const statusIn = vi.fn(() => "genuine-bookings");
    const createdAtDesc = vi.fn(() => "newest-first");

    const result = await new DatabaseBookingShoutoutService().listRecent();

    expect(mocks.bookingSelect).toHaveBeenCalledWith("astrologerId", "callType");
    const statusFilter = mocks.bookingQuery.where.mock.calls[0]?.[0];
    expect(statusFilter({ status: { in: statusIn } })).toBe("genuine-bookings");
    expect(statusIn).toHaveBeenCalledWith(["confirmed", "completed", "missed"]);
    const astrologerIn = vi.fn(() => "eligible-astrologers");
    const astrologerFilter = mocks.bookingQuery.where.mock.calls[1]?.[0];
    expect(astrologerFilter({ astrologerId: { in: astrologerIn } })).toBe("eligible-astrologers");
    expect(astrologerIn).toHaveBeenCalledWith(["anika", "dev"]);
    const order = mocks.bookingQuery.orderBy.mock.calls[0]?.[0];
    expect(order({ createdAt: { desc: createdAtDesc } })).toBe("newest-first");
    expect(mocks.bookingQuery.limit).toHaveBeenCalledWith(3);
    expect(mocks.astrologerQuery.where).toHaveBeenCalledWith({
      isActive: true,
      isListed: true,
    });
    expect(result).toEqual([
      { astrologerName: "Anika Rao", callType: "normal" },
      { astrologerName: "Dev Mehta", callType: "urgent" },
    ]);
    expect(JSON.stringify(result)).not.toContain("astrologerId");
  });

  it("does not query bookings when there are no eligible astrologers", async () => {
    mocks.astrologerQuery.all.mockResolvedValue([]);

    await expect(new DatabaseBookingShoutoutService().listRecent()).resolves.toEqual([]);
    expect(mocks.bookingSelect).not.toHaveBeenCalled();
  });
});
