import { redirect } from "next/navigation";

/** Legacy invite-link route: hackathon registration now uses team codes at /register/team. */
export default function LegacyTeamInvitePage() {
  redirect("/register/team");
}
