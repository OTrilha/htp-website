import { isDay1Closed } from "@/lib/register/day1-closing";
import { day1Schema, HONEYPOT_FIELD } from "@/lib/register/day1-schema";
import { registerDay1 } from "@/lib/register/day1-service";

/**
 * POST /api/register/day1 — open day registration (replaces Luma).
 * 201 { ok: true }               registered, status pending
 * 200 { ok: true, duplicate }    email already registered ("já recebemos sua inscrição")
 * 400 { error, issues }          validation failed, issues are codes per field
 * 410 { error: "closed", message } registration closed
 * 500 { error }                  storage failed
 */
function closedResponse(locale: unknown) {
  const en = locale === "en";
  return Response.json(
    {
      error: "closed",
      message: en
        ? "Registration for Day 1 is closed. Anyone who submitted a registration will receive an email after the hackathon result (around January 21), saying whether their spot is confirmed or whether they are on the waitlist."
        : "As inscrições para o Dia 1 estão encerradas. Quem enviou uma inscrição vai receber um e-mail depois do resultado do hackathon (por volta de 21/01), dizendo se a vaga está confirmada ou se ficou na lista de espera.",
    },
    { status: 410 },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }

  if (typeof body !== "object" || body === null) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }

  try {
    if (isDay1Closed()) return closedResponse((body as Record<string, unknown>).locale);
  } catch (error) {
    console.error("[day1] Closing date configuration failed:", error);
    return Response.json({ error: "server" }, { status: 500 });
  }

  // Bots fill the honeypot; answer as if it worked and store nothing.
  const honeypot = (body as Record<string, unknown>)[HONEYPOT_FIELD];
  if (typeof honeypot === "string" && honeypot.trim()) {
    return Response.json({ ok: true, duplicate: false }, { status: 201 });
  }

  const parsed = day1Schema.safeParse(body);
  if (!parsed.success) {
    const issues: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      issues[key] ??= issue.message;
    }
    return Response.json({ error: "validation", issues }, { status: 400 });
  }

  try {
    const result = await registerDay1(parsed.data, {
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    if (!result.ok) return closedResponse(parsed.data.locale);
    return Response.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    // Database errors can include the submitted row (including CPF); log only a safe code.
    const code =
      typeof error === "object" && error !== null && "code" in error &&
      typeof error.code === "string" && /^[A-Z0-9_]{1,20}$/i.test(error.code)
        ? error.code
        : "unknown";
    console.error("[day1] Registration failed:", code);
    return Response.json({ error: "server" }, { status: 500 });
  }
}
