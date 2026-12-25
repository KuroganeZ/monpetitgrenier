import { z } from "zod";

export const gameFocusSchema = z.object({
  gameId: z.string().min(1).max(100),
  intent: z.enum(["play", "learn"]),
  active: z.boolean(),
}).strict();
