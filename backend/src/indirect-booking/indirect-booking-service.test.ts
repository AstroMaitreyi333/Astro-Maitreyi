import "temporal-polyfill/global";
import { describe, expect, it, vi } from "vitest";
import type { SlotResult, SlotService } from "../availability/slot-service";
import {
  DefaultIndirectBookingService,
  IndirectBookingNotFoundError,
  IndirectBookingSlotUnavailableError,
  type IndirectBookingRepository,
} from "./indirect-booking-service";

const astrologerId = "ee6438fd-fc87-4d4c-a3ec-ebac07a814f0";
const startsAt = "2026-10-09T04:30:00Z";
const endsAt = "2026-10-09T04:45:00Z";
const now = () => Temporal.Instant.from("2026-10-08T04:00:00Z");

function repository(): IndirectBookingRepository {
  return {
    create: vi.fn(async (input) => ({
      ...input,
      createdAt: Temporal.Instant.from("2026-10-08T04:01:00Z"),
    })),
    delete: vi.fn(async () => true),
    listUpcoming: vi.fn(async () => []),
    namesForAstrologers: vi.fn(async () => new Map([[astrologerId, "Anika Rao"]])),
  };
}

function slots(available = true): SlotService {
  return {
    getAvailableSlots: vi.fn(async (): Promise<SlotResult> => ({
      durationMin: 15,
      timeZone: "Asia/Kolkata",
      days: [{
        date: "2026-10-09",
        slots: [{ available, startsAt, endsAt }],
      }],
    })),
  };
}

describe("DefaultIndirectBookingService", () => {
  it("creates an owner booking only from an exact available slot", async () => {
    const repo = repository();
    const slotService = slots();
    const service = new DefaultIndirectBookingService(repo, slotService, now);

    const result = await service.create({
      astrologerId,
      callType: "normal",
      customerName: "Walk-in customer",
      startsAt,
    });

    expect(slotService.getAvailableSlots).toHaveBeenCalledWith({
      astrologerId,
      callType: "normal",
      startDate: "2026-10-08",
      endDate: "2026-10-21",
      now: now(),
    });
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({
      astrologerId,
      callType: "normal",
      customerName: "Walk-in customer",
      startsAt: Temporal.Instant.from(startsAt),
      endsAt: Temporal.Instant.from(endsAt),
    }));
    expect(result).toEqual(expect.objectContaining({
      astrologerName: "Anika Rao",
      customerName: "Walk-in customer",
      startsAt,
      endsAt,
    }));
  });

  it("rejects a slot that is already occupied", async () => {
    const repo = repository();
    const service = new DefaultIndirectBookingService(repo, slots(false), now);

    await expect(service.create({
      astrologerId,
      callType: "urgent",
      customerName: "Phone customer",
      startsAt,
    })).rejects.toBeInstanceOf(IndirectBookingSlotUnavailableError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("reports a missing indirect booking when removal finds no record", async () => {
    const repo = repository();
    repo.delete = vi.fn(async () => false);
    const service = new DefaultIndirectBookingService(repo, slots(), now);

    await expect(service.delete("e7d753f0-a41e-47b6-9317-cabb3b4af668"))
      .rejects.toBeInstanceOf(IndirectBookingNotFoundError);
  });
});
