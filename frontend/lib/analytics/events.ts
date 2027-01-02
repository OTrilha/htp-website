import posthog from "posthog-js";

/**
 * Every custom event the site sends, with the properties each one carries.
 * Keeping the names in one map means a dashboard never breaks on a typo, and
 * TypeScript rejects a capture with the wrong properties.
 */
export type AnalyticsEvents = {
  waitlist_opened: { source: string };
  waitlist_joined: { source: string };
  waitlist_failed: { source: string; reason: WaitlistFailureReason };
  waitlist_invite_copied: { source: string };
  registration_team_created: Record<string, never>;
  registration_step: { step: string };
  registration_submitted: Record<string, never>;
  registration_team_submitted: { size: number };
  registration_failed: { step: "team" | "application" | "submit" | "day1"; reason: WaitlistFailureReason };
  registration_day1_submitted: Record<string, never>;
  registration_day1_duplicate: Record<string, never>;
  // Day 1 funnel. No personal data: only fixed codes.
  day1_form_viewed: Record<string, never>;
  day1_form_started: Record<string, never>;
  day1_submit_attempt: Record<string, never>;
  day1_submit_success: Record<string, never>;
  day1_submit_duplicate: Record<string, never>;
  day1_submit_fallback: Record<string, never>;
  day1_submit_error: { code: string };
  day1_resend_requested: Record<string, never>;
  // Day 2 hackathon funnel. No personal data.
  hackathon_form_viewed: Record<string, never>;
  hackathon_mode_selected: { role: string };
  hackathon_team_lookup: { outcome: string };
  hackathon_submit_attempt: { role: string };
  hackathon_submit_success: { role: string };
  hackathon_submit_duplicate: { role: string };
  hackathon_submit_fallback: { role: string };
  hackathon_submit_error: { code: string; role: string };
  hackathon_resend_requested: Record<string, never>;
  faq_opened: { question: string; position: number };
  section_viewed: { section: string };
  sponsor_clicked: { sponsor: string };
};

export type AnalyticsEventName = keyof AnalyticsEvents;

/**
 * Why a waitlist submit failed, as a fixed category. The API's message text is
 * never sent, so nothing a person typed can reach analytics.
 */
export type WaitlistFailureReason = "validation" | "server" | "network";

export function waitlistFailureReason(status: number | undefined): WaitlistFailureReason {
  if (status === undefined) return "network";
  return status >= 500 ? "server" : "validation";
}

/** posthog.capture is a no-op until init runs, so this is safe without a key. */
export function track<Name extends AnalyticsEventName>(
  name: Name,
  properties: AnalyticsEvents[Name],
) {
  posthog.capture(name, properties);
}

/**
 * Sections, top to bottom, that report a section_viewed event once they reach
 * the viewport. Their order is what turns these events into a scroll-depth
 * funnel. The ids must exist on the page; the section-tracker test checks them.
 */
export const TRACKED_SECTIONS = [
  "evento",
  "quando",
  "patrocinadores",
  "organizacao",
  "programacao",
  "faq",
  "inscricao",
] as const;
