import type { Metadata } from "next";
import { Day1Form } from "@/components/register/day1-form";
import { RegisterHeading, RegisterShell } from "@/components/register/shell";
import { getCopy } from "@/lib/i18n/server";
import { getDay1Closing, isDay1Closed } from "@/lib/register/day1-closing";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getCopy();
  return {
    title: t.apply.day1.metaTitle,
    description: t.apply.day1.metaDescription,
    alternates: { canonical: "/register/open-day" },
  };
}

// Evaluate the closing time on every request.
export const dynamic = "force-dynamic";

export default async function Day1Page() {
  const { t } = await getCopy();
  const c = t.apply.day1;
  const closing = getDay1Closing();
  const closed = isDay1Closed(new Date(), closing);

  return (
    <RegisterShell back="/register">
      <RegisterHeading eyebrow={c.eyebrow} light={c.headingLine1} strong={c.headingLine2} />

      <Day1Form closesAt={closing.toISOString()} initiallyClosed={closed} />
    </RegisterShell>
  );
}
