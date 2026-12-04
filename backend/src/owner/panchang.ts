import { z } from "zod";

export const panchangDate = z.object({ date: z.iso.date() }).strict();
export const panchangFields = z.object({
  fields: z.union([z.array(z.object({
    label: z.string().trim().min(1).max(60),
    value: z.string().trim().min(1).max(600),
    align: z.enum(["left", "center", "right"]),
  }).strict()).min(1).max(40), z.tuple([z.object({
    label: z.literal(""),
    value: z.string().trim().min(1).max(24000),
    align: z.enum(["left", "center", "right"]),
  }).strict()])]),
}).strict();
