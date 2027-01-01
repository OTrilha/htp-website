import { after } from "next/server";

import {
  getResendIpLimiter,
  resendClientIp,
  resendDay1Confirmation,
  resendMessage,
} from "@/lib/register/day1-resend";
import { day1ResendSchema } from "@/lib/register/day1-resend-schema";
import { HONEYPOT_FIELD } from "@/lib/register/schema";

/**
 * POST /api/register/day1/resend
 * Responds the same way whether or not the email is registered, or a limit was reached.
 * Available after registration closes, so people can still recover their email.
 */
function genericResponse(locale: "pt" | "en") {
  return Response.json(
    { ok: true, message: resendMessage(locale) },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }

  const data = body as Record<string, unknown>;
  const locale = data.locale === "en" ? "en" : "pt";

  const honeypot = data[HONEYPOT_FIELD];
  if (typeof honeypot === "string" && honeypot.trim()) {
    return genericResponse(locale);
  }

  const parsed = day1ResendSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "validation", issues: { email: parsed.error.issues[0]?.message ?? "invalid" } },
      { status: 400 },
    );
  }

  if (getResendIpLimiter().allow(resendClientIp(request.headers))) {
    // Sending after the response avoids revealing registered emails through response timing.
    after(async () => {
      try {
        await resendDay1Confirmation(parsed.data.email);
      } catch {
        // Never log the email, the IP or the error object, which may contain personal data.
        console.error("[day1] Confirmation resend failed.");
      }
    });
  }

  return genericResponse(parsed.data.locale);
}
