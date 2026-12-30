import type { Metadata } from "next";

import { RegisterHeading, RegisterShell } from "@/components/register/shell";
import { TrackCards } from "@/components/register/track-cards";
import { getCopy } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getCopy();
  return {
    title: t.apply.metaTitle,
    description: t.apply.metaDescription,
    alternates: { canonical: "/register" },
  };
}

export default async function RegisterPage() {
  const { t } = await getCopy();

  return (
    <RegisterShell wide>
      <RegisterHeading light={t.apply.headingLine1} strong={t.apply.headingLine2} />
      <TrackCards />
    </RegisterShell>
  );
}
