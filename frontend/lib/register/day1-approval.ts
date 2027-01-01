import type { Day1Status } from "./day1-schema";

/**
 * Day 1 approval rule, decided in the 30/12 meeting with Luigi:
 * - the open day has 250 seats;
 * - everyone approved for the hackathon must be at Day 1, so 100 seats are theirs;
 * - the other 150 go to the first Day 1 registrants who were NOT approved for the hackathon.
 *
 * So: registrations whose email is in the hackathon-approved list are approved
 * (guaranteed seat, outside the 150). Of the rest, the first 150 by created_at
 * are approved and everyone after them goes to the waitlist.
 */

export const DAY1_PUBLIC_SEATS = 150;

export type Day1ApprovalCandidate = {
  id: string;
  email: string;
  status: Day1Status;
  createdAt: Date | string;
  source?: string | null;
};

export type Day1ApprovalPlan = {
  /** Hackathon-approved people, guaranteed a Day 1 seat. */
  hackathonApproved: string[];
  /** First DAY1_PUBLIC_SEATS of the remaining queue. */
  publicApproved: string[];
  waitlist: string[];
  /** Cancelled or declined registrations, left as they are. */
  skipped: string[];
};

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function planDay1Approval(
  registrations: Day1ApprovalCandidate[],
  hackathonApprovedEmails: Iterable<string>,
  publicSeats = DAY1_PUBLIC_SEATS,
): Day1ApprovalPlan {
  const hackathon = new Set([...hackathonApprovedEmails].map(normalizeEmail).filter(Boolean));
  const plan: Day1ApprovalPlan = { hackathonApproved: [], publicApproved: [], waitlist: [], skipped: [] };

  const queue = registrations
    .filter((row) => {
      if (row.status === "cancelled" || row.status === "declined") {
        plan.skipped.push(row.id);
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });

  let publicApproved = 0;
  for (const row of queue) {
    if (hackathon.has(normalizeEmail(row.email)) || row.source === "hackathon") {
      plan.hackathonApproved.push(row.id);
    } else if (publicApproved < publicSeats) {
      plan.publicApproved.push(row.id);
      publicApproved += 1;
    } else {
      plan.waitlist.push(row.id);
    }
  }

  return plan;
}
