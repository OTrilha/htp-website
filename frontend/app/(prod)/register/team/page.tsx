import type { Metadata } from "next";

import { HackathonForm } from "@/components/register/hackathon-form";
import { RegisterHeading, RegisterShell } from "@/components/register/shell";
import { getCopy } from "@/lib/i18n/server";
import { getHackathonClosing, isHackathonClosed } from "@/lib/register/hackathon-closing";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getCopy();
  return {
    title: t.apply.hackathon.metaTitle,
    description: t.apply.hackathon.metaDescription,
    alternates: { canonical: "/register/team" },
  };
}

export const dynamic = "force-dynamic";

export default async function HackathonRegisterPage() {
  const { t } = await getCopy();
  const c = t.apply.hackathon;
  const closing = getHackathonClosing();
  const closed = isHackathonClosed(new Date(), closing.toISOString());

  return (
    <RegisterShell back="/register">
      <RegisterHeading eyebrow={c.eyebrow} light={c.headingLine1} strong={c.headingLine2} />
      <HackathonForm closesAt={closing.toISOString()} initiallyClosed={closed} />
    </RegisterShell>
  );
}
