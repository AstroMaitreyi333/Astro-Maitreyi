import { randomUUID } from "node:crypto";
import "temporal-polyfill/global";
import {
  APP_TIME_ZONE,
  SlotAstrologerNotFoundError,
  slotService,
  type SlotService,
} from "../availability/slot-service";
import { db } from "../prisma/db";
import { notifyBooking } from "../booking/booking-email";
import type { CreateIndirectBookingInput } from "./indirect-booking-schemas";

export type IndirectBooking = {
  astrologerId: string;
  astrologerName: string;
  callType: "normal" | "urgent" | "subscription";
  createdAt: string;
  customerName: string;
  endsAt: string;
  id: string;
  startsAt: string;
};

type IndirectBookingRow = Omit<IndirectBooking, "astrologerName" | "createdAt" | "endsAt" | "startsAt"> & {
  createdAt: Temporal.Instant;
  endsAt: Temporal.Instant;
  startsAt: Temporal.Instant;
};

export interface IndirectBookingRepository {
  create(input: Omit<IndirectBookingRow, "createdAt">): Promise<IndirectBookingRow>;
  delete(id: string): Promise<boolean>;
  listUpcoming(now: Temporal.Instant): Promise<IndirectBookingRow[]>;
  namesForAstrologers(ids: string[]): Promise<Map<string, string>>;
}

export interface IndirectBookingService {
  create(input: CreateIndirectBookingInput): Promise<IndirectBooking>;
  delete(id: string): Promise<void>;
  listUpcoming(): Promise<IndirectBooking[]>;
}

export class IndirectBookingNotFoundError extends Error {}
export class IndirectBookingSlotUnavailableError extends Error {}

export class DatabaseIndirectBookingRepository implements IndirectBookingRepository {
  async create(input: Omit<IndirectBookingRow, "createdAt">) {
    return db.transaction(async tx => {
      const [account] = await tx.query(tx.sql.public.Astrologer.update({ isActive: true })
        .where((a, f) => f.and(f.eq(a.id, input.astrologerId), f.eq(a.isActive, true), f.eq(a.deleted, false)))
        .returning("id").build());
      if (!account) throw new IndirectBookingSlotUnavailableError("This astrologer is no longer available.");
      return tx.orm.public.IndirectBooking.select(
        "id", "astrologerId", "callType", "customerName", "startsAt", "endsAt", "createdAt",
      ).create(input) as Promise<IndirectBookingRow>;
    });
  }

  async delete(id: string) {
    const existing = await db.orm.public.IndirectBooking.select("id").first({ id });
    if (!existing) return false;
    await db.orm.public.IndirectBooking.where({ id }).delete();
    return true;
  }

  async listUpcoming(now: Temporal.Instant) {
    const rows = await db.orm.public.IndirectBooking.select(
      "id", "astrologerId", "callType", "customerName", "startsAt", "endsAt", "createdAt",
    )
      .where((booking) => booking.endsAt.gt(now))
      .orderBy((booking) => booking.startsAt.asc())
      .limit(100)
      .all();
    return rows as IndirectBookingRow[];
  }

  async namesForAstrologers(ids: string[]) {
    if (ids.length === 0) return new Map();
    const astrologers = await db.orm.public.Astrologer.select("id", "displayName")
      .where((astrologer) => astrologer.id.in(ids))
      .all();
    return new Map(astrologers.map((astrologer) => [astrologer.id, astrologer.displayName]));
  }
}

function toIndirectBooking(row: IndirectBookingRow, astrologerName: string): IndirectBooking {
  return {
    ...row,
    astrologerName,
    startsAt: row.startsAt.toString(),
    endsAt: row.endsAt.toString(),
    createdAt: row.createdAt.toString(),
  };
}

export class DefaultIndirectBookingService implements IndirectBookingService {
  constructor(
    private readonly repository: IndirectBookingRepository,
    private readonly slots: SlotService,
    private readonly now: () => Temporal.Instant = () => Temporal.Now.instant(),
  ) {}

  async create(input: CreateIndirectBookingInput) {
    const now = this.now();
    const today = now.toZonedDateTimeISO(APP_TIME_ZONE).toPlainDate();
    let result;
    try {
      result = await this.slots.getAvailableSlots({
        astrologerId: input.astrologerId,
        callType: input.callType,
        startDate: today.toString(),
        endDate: today.add({ days: 13 }).toString(),
        now,
      });
    } catch (error) {
      if (error instanceof SlotAstrologerNotFoundError) {
        throw new IndirectBookingNotFoundError("Astrologer not found.");
      }
      throw error;
    }

    const requestedStart = Temporal.Instant.from(input.startsAt);
    const slot = result.days.flatMap((day) => day.slots).find((candidate) => (
      candidate.available
      && Temporal.Instant.compare(Temporal.Instant.from(candidate.startsAt), requestedStart) === 0
    ));
    if (!slot) {
      throw new IndirectBookingSlotUnavailableError(
        "This time is no longer available. Choose another time.",
      );
    }

    const row = await this.repository.create({
      id: randomUUID(),
      astrologerId: input.astrologerId,
      callType: input.callType,
      customerName: input.customerName,
      startsAt: requestedStart,
      endsAt: Temporal.Instant.from(slot.endsAt),
    });
    const names = await this.repository.namesForAstrologers([input.astrologerId]);
    const astrologerName = names.get(input.astrologerId);
    if (!astrologerName) throw new IndirectBookingNotFoundError("Astrologer not found.");
    await notifyBooking({ id: row.id, astrologerId: row.astrologerId, callType: row.callType,
      startsAt: row.startsAt, endsAt: row.endsAt, customerName: row.customerName });
    return toIndirectBooking(row, astrologerName);
  }

  async delete(id: string) {
    if (!await this.repository.delete(id)) {
      throw new IndirectBookingNotFoundError("Indirect booking not found.");
    }
  }

  async listUpcoming() {
    const rows = await this.repository.listUpcoming(this.now());
    const names = await this.repository.namesForAstrologers([
      ...new Set(rows.map((booking) => booking.astrologerId)),
    ]);
    return rows.flatMap((row) => {
      const astrologerName = names.get(row.astrologerId);
      return astrologerName ? [toIndirectBooking(row, astrologerName)] : [];
    });
  }
}

export const indirectBookingRepository = new DatabaseIndirectBookingRepository();
export const indirectBookingService = new DefaultIndirectBookingService(
  indirectBookingRepository,
  slotService,
);
