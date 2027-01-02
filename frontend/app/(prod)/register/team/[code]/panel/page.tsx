import { redirect } from "next/navigation";

/** Legacy leader-panel route: hackathon registration now uses team codes at /register/team. */
export default function LegacyTeamPanelPage() {
  redirect("/register/team");
}
