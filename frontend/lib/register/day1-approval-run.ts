import { normalizeEmail, planDay1Approval, type Day1ApprovalCandidate } from "./day1-approval";
import type { HackathonApproved } from "./day1-hackathon";
import type { Day1Repository } from "./day1-repository";

/** Plans the approval run and, only when apply is true, writes it in one transaction. */
export async function runDay1Approval({
  registrations,
  hackathon,
  apply = false,
  repository,
  now = new Date(),
}: {
  registrations: Day1ApprovalCandidate[];
  hackathon: HackathonApproved[];
  apply?: boolean;
  repository?: Pick<Day1Repository, "applyApproval">;
  now?: Date;
}) {
  const plan = planDay1Approval(registrations, hackathon.map((p) => p.email));
  const registered = new Set(registrations.map((r) => normalizeEmail(r.email)));
  const newHackathon = hackathon
    .filter((p) => !registered.has(normalizeEmail(p.email)))
    .map((p) => ({ ...p, email: normalizeEmail(p.email) }));

  if (apply) {
    if (!repository) throw new Error("Repository required to apply the approval run.");
    await repository.applyApproval(plan, newHackathon, now);
  }

  return { plan, newHackathon, applied: apply };
}
