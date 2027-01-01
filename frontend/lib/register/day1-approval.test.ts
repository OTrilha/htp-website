import { describe, expect, it } from "vitest";

import { DAY1_PUBLIC_SEATS, planDay1Approval, type Day1ApprovalCandidate } from "@/lib/register/day1-approval";

function reg(n: number, status: Day1ApprovalCandidate["status"] = "pending", email = `p${n}@email.com`): Day1ApprovalCandidate {
  return { id: `id-${String(n).padStart(4, "0")}`, email, status, createdAt: new Date(Date.UTC(2027, 0, 8, 12, n)) };
}

describe("planDay1Approval", () => {
  it("approves the first 150 by created_at and waitlists the rest", () => {
    const rows = Array.from({ length: 200 }, (_, i) => reg(i)).reverse();
    const plan = planDay1Approval(rows, []);

    expect(DAY1_PUBLIC_SEATS).toBe(150);
    expect(plan.publicApproved).toHaveLength(150);
    expect(plan.publicApproved[0]).toBe("id-0000");
    expect(plan.publicApproved[149]).toBe("id-0149");
    expect(plan.waitlist).toHaveLength(50);
    expect(plan.waitlist[0]).toBe("id-0150");
  });

  it("gives hackathon-approved people a guaranteed seat outside the 150", () => {
    const rows = Array.from({ length: 200 }, (_, i) => reg(i));
    // Two hackathon-approved people registered late, at positions 180 and 190.
    const plan = planDay1Approval(rows, [" P180@email.com ", "p190@email.com"]);

    expect(plan.hackathonApproved).toEqual(["id-0180", "id-0190"]);
    expect(plan.publicApproved).toHaveLength(150);
    expect(plan.publicApproved[149]).toBe("id-0149");
    expect(plan.waitlist).toHaveLength(48);
    expect(plan.waitlist).not.toContain("id-0180");
  });

  it("lets later public registrants in when hackathon-approved people were early in the queue", () => {
    const rows = Array.from({ length: 160 }, (_, i) => reg(i));
    // The first 5 registrants were approved for the hackathon, so they do not use public seats.
    const plan = planDay1Approval(rows, [0, 1, 2, 3, 4].map((n) => "p" + n + "@email.com"));

    expect(plan.hackathonApproved).toHaveLength(5);
    expect(plan.publicApproved).toHaveLength(150);
    expect(plan.publicApproved).toContain("id-0154");
    expect(plan.waitlist).toEqual(["id-0155", "id-0156", "id-0157", "id-0158", "id-0159"]);
  });

  it("leaves cancelled and declined registrations untouched", () => {
    const rows = [reg(0, "cancelled"), reg(1, "declined"), reg(2), reg(3)];
    const plan = planDay1Approval(rows, [], 1);

    expect(plan.skipped).toEqual(["id-0000", "id-0001"]);
    expect(plan.publicApproved).toEqual(["id-0002"]);
    expect(plan.waitlist).toEqual(["id-0003"]);
  });

  it("is stable when two registrations share a timestamp", () => {
    const at = new Date("2027-01-08T12:00:00Z");
    const rows: Day1ApprovalCandidate[] = [
      { id: "b", email: "b@email.com", status: "pending", createdAt: at },
      { id: "a", email: "a@email.com", status: "pending", createdAt: at },
    ];
    expect(planDay1Approval(rows, [], 1).publicApproved).toEqual(["a"]);
  });
});
