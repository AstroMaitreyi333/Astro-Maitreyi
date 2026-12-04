import "temporal-polyfill/global";
import { z } from "zod";

function isInstant(value: string) {
  try {
    Temporal.Instant.from(value);
    return true;
  } catch {
    return false;
  }
}

export const createIndirectBookingSchema = z.object({
  astrologerId: z.uuid(),
  callType: z.enum(["normal", "urgent", "subscription"]),
  customerName: z.string().trim().min(2).max(80),
  startsAt: z.string().refine(isInstant),
}).strict();

export const indirectBookingIdSchema = z.object({ id: z.uuid() }).strict();

export type CreateIndirectBookingInput = z.infer<typeof createIndirectBookingSchema>;
