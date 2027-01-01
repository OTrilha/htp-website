import { day1Schema, HONEYPOT_FIELD } from "@/lib/register/day1-schema";
import { registerDay1 } from "@/lib/register/day1-service";

/**
 * POST /api/register/day1 — open day registration (replaces Luma).
 * 201 { ok: true }               registered, status pending
 * 200 { ok: true, duplicate }    email already registered ("você já está inscrito")
 * 400 { error, issues }          validation failed, issues are codes per field
 * 500 { error }                  storage failed
 */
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
    return Response.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    console.error("[day1] Registration failed:", error);
    return Response.json({ error: "server" }, { status: 500 });
  }
}
