import { z } from "zod";

export const reviewBookingParamsSchema = z.object({
  bookingId: z.string().uuid(),
}).strict();

export const reviewSchema = z.object({
  isPublic: z.boolean().optional(),
  rating: z.number().int().min(1).max(5),
  feedback: z.string().trim().min(1).max(1000),
}).strict();
