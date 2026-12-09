import "temporal-polyfill/global";
import { z } from "zod";

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value: string) {
  try {
    Temporal.PlainDate.from(value);
    return true;
  } catch {
    return false;
  }
}

const clockTime = z.string().regex(timePattern);
const calendarDate = z.string().regex(datePattern).refine(validDate);

export type AvailabilityRuleInput = { weekday: number; startTime: string; endTime: string };
export type AvailabilityExceptionInput = {
  date: string; kind: "blocked" | "extra"; startTime: string | null; endTime: string | null;
};

export const calendarQuery = z.object({ date: calendarDate }).strict();
export const dayHours = z.array(z.object({ startTime: clockTime, endTime: clockTime }).strict())
  .max(48).superRefine((rows, ctx) => {
    const ordered = [...rows].sort((a, b) => a.startTime.localeCompare(b.startTime));
    for (const [i, row] of ordered.entries()) {
      if (row.endTime <= row.startTime || (i > 0 && row.startTime < ordered[i - 1]!.endTime)) {
        ctx.addIssue({ code: "custom", message: "Enter non-overlapping hours with the end after the start." });
      }
    }
  });
export const callTypeHours = z.object({ normal: dayHours, urgent: dayHours, subscription: dayHours }).strict();
export const datedHoursSchema = calendarQuery.extend({ hours: callTypeHours });
export type DatedHours = z.infer<typeof datedHoursSchema>;
export type CallTypeHours = z.infer<typeof callTypeHours>;

export const slotParamsSchema = z.object({ id: z.string().uuid() }).strict();
export const slotQuerySchema = z
  .object({ type: z.enum(["normal", "urgent", "subscription"]) })
  .strict();

export type CallType = z.infer<typeof slotQuerySchema>["type"];
