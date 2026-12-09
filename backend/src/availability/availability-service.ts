import "temporal-polyfill/global";
import { AstrologerNotFoundError, AstrologerPasswordStateError } from "../astrologer/astrologer-service";
import { db } from "../prisma/db";
import type { DatedHours } from "./availability-schemas";
import { APP_TIME_ZONE, loadCalendar } from "./slot-service";

export interface AvailabilityService {
  getAvailability(id: string, date: string): Promise<DatedHours>;
  saveAvailability(id: string, input: DatedHours): Promise<DatedHours & { displacedBookingCount: number }>;
}

async function ready(id: string) {
  const account = await db.orm.public.Astrologer.select("calendarStartedAt", "mustChangePassword").first({ id, isActive: true });
  if (!account) throw new AstrologerNotFoundError("Astrologer not found.");
  if (account.mustChangePassword) throw new AstrologerPasswordStateError("Set a new password before continuing.");
  return account;
}

export class DatabaseAvailabilityService implements AvailabilityService {
  async getAvailability(id: string, date: string) {
    const account = await ready(id);
    const day = Temporal.PlainDate.from(date);
    const [normal, urgent, subscription] = await Promise.all(([
      "normal", "urgent", "subscription",
    ] as const).map(async callType => {
      const rows = await loadCalendar(id, day, day, account.calendarStartedAt, callType);
      return rows.map(row => ({ startTime: row.startTime, endTime: row.endTime }));
    }));
    return { date, hours: { normal, urgent, subscription } };
  }

  async saveAvailability(id: string, input: DatedHours) {
    await ready(id);
    const date = Temporal.PlainDate.from(input.date);
    const midnight = date.toZonedDateTime(APP_TIME_ZONE);
    const end = midnight.add({ days: 1 }).toInstant();
    const now = Temporal.Now.instant();
    const hours = Object.fromEntries((Object.keys(input.hours) as Array<keyof typeof input.hours>).map(type => [
      type, [...input.hours[type]].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    ])) as typeof input.hours;
    const windows = Object.fromEntries((Object.keys(hours) as Array<keyof typeof hours>).map(type => [type, hours[type].map(row => ({
      start: date.toZonedDateTime({ timeZone: APP_TIME_ZONE, plainTime: row.startTime }).epochMilliseconds,
      end: date.toZonedDateTime({ timeZone: APP_TIME_ZONE, plainTime: row.endTime }).epochMilliseconds,
    }))])) as Record<keyof typeof hours, Array<{ start: number; end: number }>>;
    const count = await db.transaction(async tx => {
      await tx.orm.public.DatedAvailability.select("id").upsert({
        create: { id: id + "/" + input.date, astrologerId: id, date, hours }, update: { hours },
      });
      const [direct, indirect] = await Promise.all([
        tx.orm.public.Booking.select("startsAt", "endsAt", "callType").where({ astrologerId: id, status: "confirmed" })
          .where(b => b.startsAt.gte(midnight.toInstant())).where(b => b.startsAt.lt(end)).where(b => b.endsAt.gt(now)).all(),
        tx.orm.public.IndirectBooking.select("startsAt", "endsAt", "callType").where({ astrologerId: id })
          .where(b => b.startsAt.gte(midnight.toInstant())).where(b => b.startsAt.lt(end)).where(b => b.endsAt.gt(now)).all(),
      ]);
      return [...direct, ...indirect].filter(b => !windows[b.callType as keyof typeof windows]?.some(w =>
        w.start <= b.startsAt.epochMilliseconds && w.end >= b.endsAt.epochMilliseconds)).length;
    });
    return { date: input.date, hours, displacedBookingCount: count };
  }
}

export const availabilityService = new DatabaseAvailabilityService();
