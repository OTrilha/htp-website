import type { Metadata } from "next";

import { ApplicationForm } from "@/components/register/application-form";
import { RegisterShell } from "@/components/register/shell";
import { getCopy } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getCopy();
  // Invite links are private: keep them out of search results.
  return { title: t.apply.application.metaTitle, robots: { index: false, follow: false } };
}

export default async function ApplicationPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;

  return (
    <RegisterShell back="/register">
      <ApplicationForm code={code} />
    </RegisterShell>
  );
}
