import { z } from "zod";

import { HONEYPOT_FIELD } from "@/lib/register/schema";

export const day1ResendSchema = z.object({
  email: z
    .string({ error: "required" })
    .trim()
    .min(1, { error: "required" })
    .max(254, { error: "too_long" })
    .pipe(z.email({ error: "invalid_email" }))
    .transform((value) => value.toLowerCase()),
  locale: z.enum(["pt", "en"]).default("pt"),
  [HONEYPOT_FIELD]: z.string().max(500).optional(),
});
