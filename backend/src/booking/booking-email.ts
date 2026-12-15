import "temporal-polyfill/global";
import { db } from "../prisma/db";

type BookingNotice = {
  id: string;
  astrologerId: string;
  callType: "normal" | "urgent" | "subscription";
  startsAt: Temporal.Instant;
  endsAt: Temporal.Instant;
  customerName?: string;
  userId?: string;
};

export async function notifyBooking(notice: BookingNotice) {
  if (process.env.NODE_ENV === "test") return;
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!key || !from) {
    console.error("Booking email is not configured (RESEND_API_KEY and RESEND_FROM_EMAIL).");
    return;
  }
  try {
    const [owner, astrologer, user] = await Promise.all([
      db.orm.public.Owner.select("email").first(),
      db.orm.public.Astrologer.select("email", "displayName").first({ id: notice.astrologerId }),
      notice.userId ? db.orm.public.User.select("name").first({ id: notice.userId }) : null,
    ]);
    if (!owner || !astrologer) throw new Error("Booking email recipient was not found.");
    const starts = notice.startsAt.toZonedDateTimeISO("Asia/Kolkata");
    const ends = notice.endsAt.toZonedDateTimeISO("Asia/Kolkata");
    const date = starts.toPlainDate().toString();
    const time = `${starts.toPlainTime().toString({ smallestUnit: "minute" })}–${ends.toPlainTime().toString({ smallestUnit: "minute" })} IST`;
    const type = notice.callType === "normal" ? "Normal" : notice.callType === "urgent" ? "Urgent" : "Subscription";
    const message = `A ${type} call has been booked.\n\nAstrologer: ${astrologer.displayName}\nCustomer: ${notice.customerName ?? user?.name ?? "Customer"}\nDate: ${date}\nTime: ${time}\nBooking ID: ${notice.id}\n`;
    const results = await Promise.allSettled(([owner.email, astrologer.email] as const).map(async (to, index) => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8_000),
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `booking-${notice.id}-${index === 0 ? "owner" : "astrologer"}`,
        },
        body: JSON.stringify({ from, to: [to], subject: `${type} call booked · ${date}`, text: message }),
      });
      if (!response.ok) throw new Error(`Resend returned HTTP ${response.status} for ${index === 0 ? "owner" : "astrologer"}.`);
    }));
    for (const result of results) {
      if (result.status === "rejected") console.error("Booking email could not be sent:", result.reason);
    }
  } catch (error) {
    console.error("Booking email could not be sent:", error);
  }
}
