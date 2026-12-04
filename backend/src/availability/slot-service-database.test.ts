import "temporal-polyfill/global";
import { beforeEach, describe, expect, it, vi } from "vitest";

const databaseMocks = vi.hoisted(() => ({
  astrologerFirst: vi.fn(),
  bookingAll: vi.fn(),
  exceptionAll: vi.fn(),
  datedAll: vi.fn(),
  indirectBookingAll: vi.fn(),
  settingsFirst: vi.fn(),
  weeklyAll: vi.fn(),
}));

vi.mock("../prisma/db", () => {
  function query(terminal: "all" | "first", run: ReturnType<typeof vi.fn>) {
    const builder: Record<string, unknown> = {};
    builder.where = vi.fn(() => builder);
    builder[terminal] = run;
    return builder;
  }

  return {
    db: {
      orm: {
        public: {
          Astrologer: {
            select: vi.fn(() => query("first", databaseMocks.astrologerFirst)),
          },
          DatedAvailability: { select: () => query("all", databaseMocks.datedAll) },
          AvailabilityException: {
            select: vi.fn(() => query("all", databaseMocks.exceptionAll)),
          },
          AvailabilityRule: {
            select: vi.fn(() => query("all", databaseMocks.weeklyAll)),
          },
          Booking: {
            select: vi.fn(() => query("all", databaseMocks.bookingAll)),
          },
          IndirectBooking: {
            select: vi.fn(() => query("all", databaseMocks.indirectBookingAll)),
          },
          Settings: {
            select: vi.fn(() => query("first", databaseMocks.settingsFirst)),
          },
        },
      },
    },
  };
});

import { DatabaseSlotService } from "./slot-service";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(() => {
  for (const mock of Object.values(databaseMocks)) mock.mockReset();
  databaseMocks.datedAll.mockResolvedValue([]);
  databaseMocks.astrologerFirst.mockResolvedValue({ id: "astrologer-1", calendarStartedAt: Temporal.Instant.from("2026-10-01T00:00:00Z") });
});

describe("DatabaseSlotService", () => {
  it("rejects a disabled call type before reading availability", async () => {
    databaseMocks.astrologerFirst.mockResolvedValue({ id: "astrologer-1", acceptsUrgent: false });
    await expect(new DatabaseSlotService().getAvailableSlots({
      astrologerId: "astrologer-1", callType: "urgent", startDate: "2026-11-28", endDate: "2026-11-28",
    })).rejects.toThrow("not accepting this call type");
    expect(databaseMocks.settingsFirst).not.toHaveBeenCalled();
  });

  it("uses a saved date ahead of weekly hours and stops repeating after cutover", async () => {
    const { loadCalendar } = await import("./slot-service");
    const day = Temporal.PlainDate.from("2026-10-15");
    const cutover = Temporal.Instant.from("2026-10-01T00:00:00Z");
    databaseMocks.weeklyAll.mockResolvedValue([{ weekday: 4, startTime: Temporal.PlainTime.from("09:00"), endTime: Temporal.PlainTime.from("10:00") }]);
    databaseMocks.exceptionAll.mockResolvedValue([]);
    expect(await loadCalendar("guide", day, day, cutover)).toEqual([]);
    const previous = day.subtract({ days: 7 });
    databaseMocks.datedAll.mockResolvedValue([{ date: previous, hours: [] }]);
    expect(await loadCalendar("guide", previous, previous, cutover)).toEqual([]);
    databaseMocks.datedAll.mockResolvedValue([{ date: day, hours: [{ startTime: "11:00", endTime: "12:00" }] }]);
    expect(await loadCalendar("guide", day, day.add({ days: 1 }), cutover)).toEqual([
      { date: day.toString(), kind: "extra", startTime: "11:00", endTime: "12:00" },
    ]);
  });

  it("starts settings, weekly, exception, direct and indirect booking reads in parallel", async () => {
    const settings = deferred<{
      normalDurationMin: number;
      subscriptionDurationMin: number;
      urgentDurationMin: number;
    }>();
    const weekly = deferred<Array<{
      endTime: Temporal.PlainTime;
      startTime: Temporal.PlainTime;
      weekday: number;
    }>>();
    const exceptions = deferred<never[]>();
    const bookings = deferred<never[]>();
    const indirectBookings = deferred<Array<{
      endsAt: Temporal.Instant;
      startsAt: Temporal.Instant;
    }>>();
    databaseMocks.settingsFirst.mockReturnValue(settings.promise);
    databaseMocks.weeklyAll.mockReturnValue(weekly.promise);
    databaseMocks.exceptionAll.mockReturnValue(exceptions.promise);
    databaseMocks.bookingAll.mockReturnValue(bookings.promise);
    databaseMocks.indirectBookingAll.mockReturnValue(indirectBookings.promise);

    const pending = new DatabaseSlotService().getAvailableSlots({
      astrologerId: "astrologer-1",
      callType: "urgent",
      startDate: "2026-10-01",
      endDate: "2026-10-01",
      now: Temporal.Instant.from("2026-10-01T00:00:00Z"),
    });

    await vi.waitFor(() => {
      expect(databaseMocks.settingsFirst).toHaveBeenCalledOnce();
      expect(databaseMocks.weeklyAll).toHaveBeenCalledOnce();
      expect(databaseMocks.exceptionAll).toHaveBeenCalledOnce();
      expect(databaseMocks.bookingAll).toHaveBeenCalledOnce();
      expect(databaseMocks.indirectBookingAll).toHaveBeenCalledOnce();
    });

    settings.resolve({
      normalDurationMin: 15,
      urgentDurationMin: 15,
      subscriptionDurationMin: 15,
    });
    weekly.resolve([{
      weekday: 4,
      startTime: Temporal.PlainTime.from("10:00"),
      endTime: Temporal.PlainTime.from("10:15"),
    }]);
    exceptions.resolve([]);
    bookings.resolve([]);
    indirectBookings.resolve([{
      startsAt: Temporal.Instant.from("2026-10-01T04:30:00Z"),
      endsAt: Temporal.Instant.from("2026-10-01T04:45:00Z"),
    }]);

    await expect(pending).resolves.toEqual(expect.objectContaining({
      durationMin: 15,
      days: [{
        date: "2026-10-01",
        slots: [{
          available: false,
          startsAt: "2026-10-01T04:30:00Z",
          endsAt: "2026-10-01T04:45:00Z",
        }],
      }],
    }));
  });
});
