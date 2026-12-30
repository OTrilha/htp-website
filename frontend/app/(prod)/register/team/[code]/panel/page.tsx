import type { Metadata } from "next";
import { Suspense } from "react";

import { LeaderPanel } from "@/components/register/leader-panel";
import { RegisterShell } from "@/components/register/shell";
import { getCopy } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getCopy();
  // The panel link carries the leader's token: never index it.
  return { title: t.apply.panel.metaTitle, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function PanelPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;

  return (
    <RegisterShell back="/register">
      <Suspense>
        <LeaderPanel code={code} />
      </Suspense>
    </RegisterShell>
  );
}
