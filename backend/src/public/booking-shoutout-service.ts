import { db } from "../prisma/db";

export type BookingShoutout = {
  astrologerName: string;
  callType: "normal" | "urgent" | "subscription";
};

export interface BookingShoutoutService {
  listRecent(): Promise<BookingShoutout[]>;
}

export class DatabaseBookingShoutoutService implements BookingShoutoutService {
  async listRecent() {
    const astrologers = await db.orm.public.Astrologer.select("id", "displayName")
      .where({ isActive: true, isListed: true })
      .all();
    if (astrologers.length === 0) return [];

    const names = new Map(astrologers.map((astrologer) => [astrologer.id, astrologer.displayName]));
    const bookings = await db.orm.public.Booking.select("astrologerId", "callType")
      .where((booking) => booking.status.in(["confirmed", "completed", "missed"]))
      .where((booking) => booking.astrologerId.in([...names.keys()]))
      .orderBy((booking) => booking.createdAt.desc())
      .limit(3)
      .all();

    return bookings.flatMap((booking) => {
      const astrologerName = names.get(booking.astrologerId);
      return astrologerName ? [{ astrologerName, callType: booking.callType }] : [];
    });
  }
}

export const bookingShoutoutService = new DatabaseBookingShoutoutService();
